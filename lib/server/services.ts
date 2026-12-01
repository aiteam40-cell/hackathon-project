import "server-only";
import { randomUUID } from "node:crypto";
import { getDb, commit } from "./db";
import { ApiError } from "./http";
import { analyze, aiConfigured } from "../ai/claude";
import { classifyRules, inferCategory } from "../ai/rules";
import { findDuplicates } from "../ai/duplicates";
import { haversineM } from "../geo";
import { nearestArea } from "../areas";
import { sourceHash } from "./areaEvents";
import { ACTIVE_STATUSES, CATEGORIES, RESOURCE_TYPES, STATUS_RANK, priorityFromUrgency, urgencyOf } from "../constants";
import type {
  Assignment, AssignmentStatus, Category, DuplicateStatus, Incident, IncidentStatus, Notification, Priority, Resource, SessionUser,
  Settings, Volunteer, VolunteerAssignment,
} from "../types";
import type { ReportInput, VolunteerRegisterInput } from "../schemas";

const id = () => randomUUID();
const nowIso = () => new Date().toISOString();
export type Actor = Pick<SessionUser, "name" | "role" | "id"> | { name: string; role: string; id: string };

export const systemActor: Actor = { name: "Sentinel System", role: "system", id: "system" };

export function timeline(incidentId: string, type: import("../types").TimelineEvent["type"], message: string, actor: string) {
  getDb().timeline.push({ id: id(), incidentId, type, message, actor, createdAt: nowIso() });
}
export function audit(actor: Actor, action: string, entity: string, entityId: string, detail: string) {
  getDb().audit.push({ id: id(), actor: actor.name, role: String(actor.role), action, entity, entityId, detail, createdAt: nowIso() });
}
export function notify(n: Omit<Notification, "id" | "createdAt" | "readBy">) {
  getDb().notifications.push({ ...n, id: id(), createdAt: nowIso(), readBy: [] });
}
export function findIncident(idOrRef: string): Incident {
  const i = getDb().incidents.find((x) => x.id === idOrRef || x.ref === idOrRef);
  if (!i) throw new ApiError(404, "Incident not found");
  return i;
}
const touch = (i: Incident) => { i.updatedAt = nowIso(); };
const label = (s: IncidentStatus) => ({ reported: "new", triaged: "reviewed", dispatched: "assigned", en_route: "en route", in_progress: "on scene", resolved: "resolved", merged: "merged" })[s];

// ───────────────────────── Reporting ─────────────────────────
export function createIncident(input: ReportInput, ip: string) {
  const db = getDb();
  const created = nowIso();
  // Voice-first reports may arrive without a typed category or text (PRD §6.1): infer what we can, never block the report.
  const voice = input.inputMode === "voice";
  const sos = input.inputMode === "sos"; // silent SOS: the reporter could not speak or type safely
  const description = sos ? "Silent SOS — the reporter could not speak or type safely. Location only; treat as urgent and verify carefully."
    : input.description?.trim() || (voice ? "Voice report — audio attached. Automatic transcription was unavailable; listen to the recording." : "");
  if (description.length < 3) throw new ApiError(400, "Please describe what is happening, or record a voice message.");
  const category = (input.category || inferCategory(description) || "other") as Category;
  const area = nearestArea(input.lat, input.lng);
  const locality = input.locality?.trim() || (area ? `Near ${area}` : `Near ${input.lat.toFixed(4)}, ${input.lng.toFixed(4)}`);
  const unscored = voice && !input.description?.trim(); // PRD §7: no text to analyse → save it, mark unscored, flag for a coordinator
  const analysis = classifyRules({ category: category, description, affected: input.affected, reportedSeverity: input.reportedSeverity, locality, anonymous: input.anonymous, hasContact: Boolean(input.reporterContact), hasPhoto: Boolean(input.attachmentIds?.length) });
  if (sos) Object.assign(analysis, { urgency: 8, priority: "P0", confidence: 0, summary: "Silent SOS — location only, reporter could not talk", reasoning: "Silent SOS: the reporter chose to send only their location because they could not speak or type safely. Treated as urgent until a coordinator verifies it.", factors: ["Silent SOS — unscored, treated as urgent"], missing: ["Nature of the emergency is unknown — do not call the reporter if they may be in danger"] });
  else if (unscored) Object.assign(analysis, { urgency: 6, priority: "P1", confidence: 0, summary: "Voice report without transcript — listen to the recording", reasoning: "Unscored: no transcript was available, so the AI could not assess this report. It is placed high in the queue until a coordinator listens to the audio and sets the urgency.", factors: ["Unscored — awaiting coordinator review"] });
  const inc: Incident = {
    id: id(), ref: `RQ-${db.nextRef++}`, category: category, description, locality, address: locality,
    lat: input.lat, lng: input.lng, affected: input.affected, reportedSeverity: input.reportedSeverity as 1 | 2 | 3 | 4, status: "reported",
    priority: analysis.priority, urgency: analysis.urgency, inputMode: sos ? "sos" : voice ? "voice" : "text", aiConfidence: analysis.confidence, aiReasoning: analysis.reasoning, aiFactors: analysis.factors, aiActions: analysis.actions,
    aiSummary: analysis.summary, aiSource: "rules", anonymous: input.anonymous,
    aiMissing: analysis.missing, aiTeams: analysis.teams, aiSuggestedCategory: analysis.suggestedCategory, verification: "unverified", reportLang: input.lang,
    reporterName: input.anonymous ? undefined : input.reporterName || undefined, reporterContact: input.anonymous ? undefined : input.reporterContact || undefined,
    createdAt: created, updatedAt: created, demo: false, sourceHash: sourceHash(ip),
  };
  db.incidents.push(inc);
  for (const aid of input.attachmentIds ?? []) {
    const a = db.attachments.find((x) => x.id === aid && !x.incidentId);
    if (a) a.incidentId = inc.id;
  }
  timeline(inc.id, "reported", `${sos ? "Silent SOS" : voice ? "Voice report" : "Report"} received via public form${inc.anonymous ? " (anonymous)" : ""}${input.lang && input.lang !== "en" ? ` · language: ${input.lang}` : ""}`, "Public reporter");
  timeline(inc.id, "ai", `AI scored urgency ${analysis.urgency}/10 · ${CATEGORIES[inc.category].label} · needs ${analysis.teams.map((t) => RESOURCE_TYPES[t].label.toLowerCase()).join(", ") || "review"} (${Math.round(analysis.confidence * 100)}% confidence)`, "Sentinel Intelligence");

  const actives = db.incidents.filter((o) => o.id !== inc.id && ACTIVE_STATUSES.includes(o.status));
  const dups = findDuplicates(inc, actives, db.settings);
  // PRD §6.3: a confident match is attached to the existing incident automatically; coordinators can split it again.
  const top = dups[0];
  const autoAt = db.settings.autoMergeThreshold ?? 0.7;
  if (top && top.score >= autoAt && !sos) { // a silent SOS is never folded into another incident
    const older = db.incidents.find((x) => x.id === top.otherId)!;
    const pair = { id: id(), incidentId: inc.id, otherId: older.id, score: top.score, distanceM: top.distanceM, timeDiffMin: top.timeDiffMin, matches: top.matches, status: "pending" as const, createdAt: created };
    db.duplicates.push(pair);
    mergePair(pair, inc, older, { name: "Sentinel Intelligence", role: "system", id: "system" }, true);
    notify({ audience: "ops", title: "Duplicate report merged", body: `${inc.ref} attached to ${older.ref} (${Math.round(top.score * 100)}% match) — split it if this is wrong`, level: "info", incidentId: older.id });
    audit({ name: "Public reporter", role: "reporter", id: "public" }, "incident.create", "incident", inc.ref, `Report submitted; auto-merged into ${older.ref}`);
    commit("incident:new", { incidentId: older.id, priority: older.priority });
    return { id: inc.id, ref: inc.ref, priority: older.priority, duplicatesFound: dups.length, mergedInto: older.ref };
  }
  for (const d of dups) {
    db.duplicates.push({ id: id(), incidentId: inc.id, otherId: d.otherId, score: d.score, distanceM: d.distanceM, timeDiffMin: d.timeDiffMin, matches: d.matches, status: "pending", createdAt: created });
    const o = db.incidents.find((x) => x.id === d.otherId)!;
    timeline(inc.id, "duplicate", `Possible duplicate of ${o.ref} (similarity ${Math.round(d.score * 100)}%) — awaiting human review`, "Sentinel Intelligence");
    timeline(o.id, "duplicate", `${inc.ref} may duplicate this incident (similarity ${Math.round(d.score * 100)}%)`, "Sentinel Intelligence");
    notify({ audience: "ops", title: "Possible duplicate detected", body: `${inc.ref} may duplicate ${o.ref} — review required`, level: "warning", incidentId: inc.id });
  }
  notify({
    audience: "ops", title: inc.priority === "P0" ? "Critical incident reported" : "New incident reported",
    body: `${inc.ref} · ${CATEGORIES[inc.category].label} at ${inc.locality} — urgency ${analysis.urgency}/10`, level: inc.priority === "P0" ? "critical" : "info", incidentId: inc.id,
  });
  audit({ name: "Public reporter", role: "reporter", id: "public" }, "incident.create", "incident", inc.ref, `Report submitted from ${ip === "local" ? "local" : "client"}`);
  commit("incident:new", { incidentId: inc.id, priority: inc.priority });

  // Optional Claude upgrade runs after the response path so reporting is never delayed by AI latency.
  if (db.settings.autoAnalyze && db.settings.aiMode === "auto" && aiConfigured()) void upgradeAnalysis(inc.id);
  return { id: inc.id, ref: inc.ref, priority: inc.priority, duplicatesFound: dups.length };
}

const toInput = (i: Incident) => ({ category: i.category, description: i.description, affected: i.affected, reportedSeverity: i.reportedSeverity, locality: i.locality, anonymous: i.anonymous, hasContact: Boolean(i.reporterContact), hasPhoto: getDb().attachments.some((a) => a.incidentId === i.id) });

async function upgradeAnalysis(incidentId: string) {
  const inc = getDb().incidents.find((x) => x.id === incidentId);
  if (!inc) return;
  const a = await analyze(toInput(inc), getDb().settings.aiMode);
  if (a.source !== "claude") return;
  applyAnalysis(inc, a, { name: "Sentinel Intelligence", role: "system", id: "system" });
  commit("incident:ai", { incidentId: inc.id });
}

function applyAnalysis(inc: Incident, a: Awaited<ReturnType<typeof analyze>>, actor: Actor) {
  if (!inc.priorityOverridden) { inc.priority = a.priority; inc.urgency = a.urgency; }
  inc.aiConfidence = a.confidence; inc.aiReasoning = a.reasoning; inc.aiFactors = a.factors; inc.aiActions = a.actions; inc.aiSummary = a.summary; inc.aiSource = a.source;
  inc.aiMissing = a.missing; inc.aiTeams = a.teams; inc.aiSuggestedCategory = a.suggestedCategory;
  touch(inc);
  timeline(inc.id, "ai", `${a.source === "claude" ? "Claude" : "Rule-based"} analysis: urgency ${a.urgency}/10 (${Math.round(a.confidence * 100)}% confidence)${inc.priorityOverridden ? " — coordinator's score kept (manual override)" : ""}`, actor.name);
}

export async function reanalyze(incidentId: string, actor: Actor) {
  const inc = findIncident(incidentId);
  const a = await analyze(toInput(inc), getDb().settings.aiMode);
  applyAnalysis(inc, a, actor);
  audit(actor, "ai.reanalyze", "incident", inc.ref, `Source: ${a.source}`);
  commit("incident:ai", { incidentId: inc.id });
  return { source: a.source };
}

export function trackByRef(ref: string) {
  let inc = getDb().incidents.find((x) => x.ref.toLowerCase() === ref.trim().toLowerCase());
  if (!inc) throw new ApiError(404, "No report found with that reference");
  const asked = inc.ref;
  if (inc.status === "merged" && inc.mergedInto) inc = getDb().incidents.find((x) => x.id === inc!.mergedInto) ?? inc; // show the live incident the report joined
  const events = getDb().timeline.filter((t) => t.incidentId === inc.id && ["reported", "status", "assignment", "resolved", "merge"].includes(t.type)).map((t) => ({
    at: t.createdAt,
    text: t.type === "reported" ? "Report received" : t.type === "assignment" ? "A response resource has been assigned by coordinators" : t.type === "resolved" ? "Marked resolved by coordinators" : t.type === "merge" ? "Linked with another report of the same incident" : t.message.replace(/ by .*/, ""),
  }));
  const helpers = getDb().assignments.filter((a) => a.incidentId === inc!.id && ["assigned", "en_route", "on_scene"].includes(a.status)).length
    + getDb().volunteerAssignments.filter((t) => t.incidentId === inc!.id && ["accepted", "in_progress", "on_scene"].includes(t.status)).length;
  const ae = inc.areaEventId ? (getDb().areaEvents ?? []).find((e) => e.id === inc!.areaEventId && e.status === "confirmed") : undefined;
  const area = ae ? { ref: ae.ref, label: ae.label, areaName: ae.areaName, reports: ae.incidentIds.length } : undefined;
  return { area, ref: asked, incidentRef: inc.ref, merged: asked !== inc.ref, categoryKey: inc.category, category: CATEGORIES[inc.category].label, locality: inc.locality, status: inc.status, helpers, createdAt: inc.createdAt, updatedAt: inc.updatedAt, events };
}

// ───────────────────────── Incident management ─────────────────────────
const NEXT_STATUS: IncidentStatus[] = ["reported", "triaged", "dispatched", "en_route", "in_progress", "resolved"];

/** Moves an incident forward only (never backwards) when responders report progress. */
function advance(inc: Incident, to: IncidentStatus) { if (STATUS_RANK[to] > STATUS_RANK[inc.status] && ACTIVE_STATUSES.includes(inc.status)) inc.status = to; }

export function setStatus(incidentId: string, status: IncidentStatus, actor: Actor) {
  const inc = findIncident(incidentId);
  if (inc.status === "merged") throw new ApiError(409, "Merged incidents cannot be changed; open the primary incident");
  if (!NEXT_STATUS.includes(status)) throw new ApiError(400, "Invalid status");
  if (inc.status === status) return;
  if (status === "resolved") return resolve(incidentId, actor);
  const was = inc.status;
  inc.status = status; inc.resolvedAt = undefined; touch(inc);
  timeline(inc.id, "status", `Status changed ${label(was)} → ${label(status)}`, actor.name);
  audit(actor, "incident.status", "incident", inc.ref, `${was} → ${status}`);
  commit("incident:status", { incidentId: inc.id });
}

export function resolve(incidentId: string, actor: Actor, note?: string) {
  const db = getDb();
  const inc = findIncident(incidentId);
  if (inc.status === "resolved") return;
  const was = inc.status;
  inc.status = "resolved"; inc.resolvedAt = nowIso(); touch(inc);
  for (const a of db.assignments.filter((x) => x.incidentId === inc.id && ["assigned", "en_route", "on_scene"].includes(x.status))) {
    a.status = "completed"; a.updatedAt = nowIso();
    const r = db.resources.find((x) => x.id === a.resourceId);
    if (r) { r.status = "available"; r.assignedIncidentId = undefined; r.lastUpdate = nowIso(); }
  }
  for (const t of db.volunteerAssignments.filter((x) => x.incidentId === inc.id && x.status === "open")) { t.status = "declined"; t.updatedAt = nowIso(); }
  timeline(inc.id, "resolved", `Incident resolved${note ? ` — ${note}` : ""} (was ${label(was)})`, actor.name);
  audit(actor, "incident.resolve", "incident", inc.ref, note ?? "");
  notify({ audience: "ops", title: "Incident resolved", body: `${inc.ref} · ${CATEGORIES[inc.category].label} at ${inc.locality}`, level: "success", incidentId: inc.id });
  commit("incident:resolved", { incidentId: inc.id });
}

export function setPriority(incidentId: string, priority: Priority | undefined, reason: string, actor: Actor, urgency?: number) {
  const inc = findIncident(incidentId);
  if (reason.trim().length < 5) throw new ApiError(400, "A reason of at least 5 characters is required to change the urgency score");
  const u = urgency ?? (priority ? ({ P0: 9, P1: 7, P2: 5, P3: 2 } as const)[priority] : undefined);
  if (!u || u < 1 || u > 10) throw new ApiError(400, "Urgency must be between 1 and 10");
  const was = urgencyOf(inc);
  if (was === u) throw new ApiError(400, `Urgency is already ${u}/10`);
  inc.urgency = u; inc.priority = priorityFromUrgency(u); inc.priorityOverridden = true; touch(inc);
  timeline(inc.id, "priority", `Urgency changed ${was}/10 → ${u}/10 by coordinator (overrides AI). Reason: ${reason.trim()}`, actor.name);
  audit(actor, "incident.priority", "incident", inc.ref, `urgency ${was} → ${u}: ${reason.trim()}`);
  commit("incident:priority", { incidentId: inc.id, priority: inc.priority });
}

export function addNote(incidentId: string, bodyText: string, actor: Actor) {
  const inc = findIncident(incidentId);
  const body = bodyText.trim();
  if (body.length < 2) throw new ApiError(400, "Note is empty");
  getDb().notes.push({ id: id(), incidentId: inc.id, body: body.slice(0, 2000), author: actor.name, createdAt: nowIso() });
  timeline(inc.id, "note", "Internal note added", actor.name);
  audit(actor, "incident.note", "incident", inc.ref, body.slice(0, 80));
  commit("incident:note", { incidentId: inc.id });
}

function mergePair(d: import("../types").DuplicatePair, newer: Incident, older: Incident, actor: Actor, auto: boolean) {
  const db = getDb();
  if (newer.status === "merged" || older.status === "merged") throw new ApiError(409, "One of these incidents is already merged");
  newer.status = "merged"; newer.mergedInto = older.id; touch(newer);
  older.affected = Math.max(older.affected, newer.affected);
  if (urgencyOf(newer) > urgencyOf(older) && !older.priorityOverridden) { older.urgency = urgencyOf(newer); older.priority = priorityFromUrgency(older.urgency); }
  touch(older);
  for (const a of db.assignments.filter((x) => x.incidentId === newer.id && ["assigned", "en_route", "on_scene"].includes(x.status))) {
    a.incidentId = older.id;
    const r = db.resources.find((x) => x.id === a.resourceId); if (r) r.assignedIncidentId = older.id;
  }
  d.movedAttachments = db.attachments.filter((x) => x.incidentId === newer.id).map((x) => x.id);
  for (const at of db.attachments.filter((x) => x.incidentId === newer.id)) at.incidentId = older.id;
  for (const o of db.duplicates.filter((x) => x.id !== d.id && x.status === "pending" && (x.incidentId === newer.id || x.otherId === newer.id))) o.status = "separate";
  const how = auto ? `automatically by AI (${Math.round(d.score * 100)}% match)` : "after human review";
  timeline(newer.id, "merge", `Merged into ${older.ref} ${how}`, actor.name);
  timeline(older.id, "merge", `${newer.ref} merged into this incident ${how}`, actor.name);
  d.status = "merged"; d.auto = auto; d.reviewedBy = actor.name; d.reviewedAt = nowIso();
}

export function reviewDuplicate(dupId: string, action: "merge" | "separate" | "investigate", actor: Actor) {
  const db = getDb();
  const d = db.duplicates.find((x) => x.id === dupId);
  if (!d) throw new ApiError(404, "Duplicate suggestion not found");
  if (d.status === "merged") throw new ApiError(409, "Already merged");
  const newer = findIncident(d.incidentId); const older = findIncident(d.otherId);
  if (action === "merge") mergePair(d, newer, older, actor, false);
  else {
    timeline(newer.id, "duplicate", `Duplicate review with ${older.ref}: ${action === "separate" ? "marked as separate incidents" : "needs further investigation"}`, actor.name);
    d.status = action === "separate" ? "separate" : "investigating"; d.reviewedBy = actor.name; d.reviewedAt = nowIso();
  }
  audit(actor, `duplicate.${action}`, "incident_duplicate", `${newer.ref}/${older.ref}`, `similarity ${Math.round(d.score * 100)}%`);
  commit("duplicate:review", { incidentId: older.id });
}

/** PRD §6.3: undo a merge (automatic or manual) and restore the report as its own incident. */
export function splitIncident(incidentId: string, actor: Actor) {
  const db = getDb();
  const inc = findIncident(incidentId);
  if (inc.status !== "merged" || !inc.mergedInto) throw new ApiError(409, "This report is not merged into another incident");
  const primary = findIncident(inc.mergedInto);
  const d = [...db.duplicates].reverse().find((x) => x.status === "merged" && x.incidentId === inc.id && x.otherId === primary.id);
  for (const aid of d?.movedAttachments ?? []) { const at = db.attachments.find((x) => x.id === aid); if (at) at.incidentId = inc.id; }
  inc.status = "reported"; inc.mergedInto = undefined; touch(inc);
  if (d) { d.status = "separate"; d.reviewedBy = actor.name; d.reviewedAt = nowIso(); }
  timeline(inc.id, "merge", `Split from ${primary.ref} — restored as a separate incident`, actor.name);
  timeline(primary.id, "merge", `${inc.ref} split off into its own incident`, actor.name);
  audit(actor, "incident.split", "incident", `${inc.ref}/${primary.ref}`, d?.auto ? "undo automatic merge" : "undo merge");
  commit("incident:split", { incidentId: inc.id });
}

// ───────────────────────── Dispatch ─────────────────────────
export function assignResource(incidentId: string, resourceId: string, notes: string | undefined, actor: Actor, confirmCritical = false) {
  const db = getDb();
  const inc = findIncident(incidentId);
  // AI never dispatches on its own, and critical incidents need an explicit, recorded human confirmation.
  if (inc.priority === "P0" && !confirmCritical) throw new ApiError(400, "Critical (P0) incident: you must confirm you have reviewed the AI assessment before dispatching");
  if (inc.status === "resolved" || inc.status === "merged") throw new ApiError(409, `Cannot dispatch to a ${inc.status} incident`);
  const r = db.resources.find((x) => x.id === resourceId);
  if (!r) throw new ApiError(404, "Resource not found");
  if (r.status !== "available") throw new ApiError(409, `${r.name} is ${r.status.replace("_", " ")} and cannot be assigned`);
  const a: Assignment = { id: id(), incidentId: inc.id, resourceId: r.id, status: "assigned", assignedBy: actor.name, notes: notes?.slice(0, 500), createdAt: nowIso(), updatedAt: nowIso() };
  db.assignments.push(a);
  r.status = "assigned"; r.assignedIncidentId = inc.id; r.lastUpdate = nowIso();
  if (inc.status === "reported" || inc.status === "triaged") inc.status = "dispatched";
  inc.firstResponseAt ??= a.createdAt;
  touch(inc);
  timeline(inc.id, "assignment", `${r.name} (${RESOURCE_TYPES[r.type].label}) assigned by ${actor.name}`, actor.name);
  notify({ audience: "responder", title: `New assignment: ${r.name}`, body: `${inc.ref} · ${CATEGORIES[inc.category].label} at ${inc.locality} (${inc.priority})`, level: inc.priority === "P0" ? "critical" : "info", incidentId: inc.id });
  audit(actor, "dispatch.assign", "assignment", `${inc.ref}/${r.id}`, `${notes ?? ""}${inc.priority === "P0" ? " [P0 human confirmation recorded]" : ""}${inc.verification === "unverified" ? " [incident unverified at dispatch]" : ""}`.trim());
  commit("dispatch:assign", { incidentId: inc.id });
  return a;
}

const FLOW: Record<AssignmentStatus, AssignmentStatus[]> = { assigned: ["en_route", "cancelled"], en_route: ["on_scene", "cancelled"], on_scene: ["completed", "cancelled"], completed: [], cancelled: [] };

export function setAssignmentStatus(assignmentId: string, status: AssignmentStatus, actor: Actor) {
  const db = getDb();
  const a = db.assignments.find((x) => x.id === assignmentId);
  if (!a) throw new ApiError(404, "Assignment not found");
  if (status === "cancelled" && actor.role === "responder") throw new ApiError(403, "Only dispatchers can cancel an assignment");
  if (!FLOW[a.status].includes(status)) throw new ApiError(409, `Cannot move assignment from ${a.status.replace("_", " ")} to ${status.replace("_", " ")}`);
  const r = db.resources.find((x) => x.id === a.resourceId)!;
  const inc = findIncident(a.incidentId);
  a.status = status; a.updatedAt = nowIso();
  if (status === "completed" || status === "cancelled") { r.status = "available"; r.assignedIncidentId = undefined; }
  else r.status = status;
  r.lastUpdate = nowIso();
  if (status === "on_scene") { advance(inc, "in_progress"); r.lat = inc.lat + 0.0003; r.lng = inc.lng + 0.0003; }
  if (status === "en_route") advance(inc, "en_route");
  touch(inc);
  timeline(inc.id, "resource", `${r.name} is now ${status.replace("_", " ")}`, actor.name);
  if (status === "completed") {
    const still = db.assignments.some((x) => x.incidentId === inc.id && ["assigned", "en_route", "on_scene"].includes(x.status));
    if (!still) notify({ audience: "dispatcher", title: "Responders cleared", body: `All resources on ${inc.ref} have completed — consider resolving`, level: "info", incidentId: inc.id });
  }
  audit(actor, "dispatch.status", "assignment", `${inc.ref}/${r.id}`, status);
  commit("dispatch:status", { incidentId: inc.id });
}

export function setResourceOffline(resourceId: string, offline: boolean, actor: Actor) {
  const r = getDb().resources.find((x) => x.id === resourceId);
  if (!r) throw new ApiError(404, "Resource not found");
  if (r.assignedIncidentId) throw new ApiError(409, "Resource has an active assignment");
  r.status = offline ? "offline" : "available"; r.lastUpdate = nowIso();
  audit(actor, "resource.availability", "resource", r.id, r.status);
  commit("resource:status");
}

/** Demo-only: nudges en-route units toward their incident. Positions are SIMULATED and labelled as such in the UI. */
export function simulateMovement() {
  const db = getDb();
  const dtMin = Math.min(10, (Date.now() - db.lastSim) / 60000);
  db.lastSim = Date.now();
  let moved = false;
  for (const r of db.resources) {
    if (r.status !== "en_route" || !r.assignedIncidentId) continue;
    const inc = db.incidents.find((x) => x.id === r.assignedIncidentId); if (!inc) continue;
    const dist = haversineM(r.lat, r.lng, inc.lat, inc.lng);
    if (dist < 120) continue;
    const step = Math.min(dist, 1000 * dtMin) / dist; // ~1 km/min simulated
    r.lat += (inc.lat - r.lat) * step; r.lng += (inc.lng - r.lng) * step; moved = true;
  }
  return moved;
}
export const anyEnRoute = () => getDb().resources.some((r) => r.status === "en_route");

// ───────────────────────── Volunteers ─────────────────────────
export function registerVolunteer(input: VolunteerRegisterInput) {
  const db = getDb();
  if (db.users.some((u) => u.email.toLowerCase() === input.email.toLowerCase())) throw new ApiError(409, "That email is already registered. Use the demo sign-in or a different email.");
  const vid = `vol-${db.volunteers.length + 1}-${id().slice(0, 4)}`; const uid = `u-${id()}`;
  const v: Volunteer = { id: vid, userId: uid, ...input, lat: 12.9716, lng: 77.5946, verified: false, createdAt: nowIso(), demo: false };
  db.volunteers.push(v);
  db.users.push({ id: uid, name: input.name, email: input.email, role: "volunteer", active: true, volunteerId: vid, demo: false });
  audit({ name: input.name, role: "volunteer", id: uid }, "volunteer.register", "volunteer", vid, "Self-registration (unverified)");
  notify({ audience: "ops", title: "New volunteer registered", body: `${input.name} (${input.serviceArea}) is awaiting verification`, level: "info" });
  commit("volunteer:new");
  return { userId: uid, volunteerId: vid };
}

function ownVolunteer(user: SessionUser): Volunteer {
  const v = getDb().volunteers.find((x) => x.id === user.volunteerId);
  if (!v) throw new ApiError(404, "Volunteer profile not found");
  return v;
}

export function updateVolunteer(user: SessionUser, patch: Partial<Pick<Volunteer, "phone" | "skills" | "certifications" | "serviceArea" | "emergencyContact" | "availability" | "lat" | "lng">>) {
  const v = ownVolunteer(user);
  if (patch.availability === "available" && getDb().volunteerAssignments.some((t) => t.volunteerId === v.id && ["accepted", "in_progress"].includes(t.status))) patch.availability = "on_task";
  Object.assign(v, patch);
  commit("volunteer:update");
}

export function eligibility(v: Volunteer, t: VolunteerAssignment): { ok: boolean; reason?: string } {
  if (v.availability === "unavailable") return { ok: false, reason: "Set yourself available to accept tasks" };
  if (t.risk === "high" && !(v.verified && v.certifications.length)) return { ok: false, reason: "High-risk task: verified, certified personnel only" };
  if (!v.skills.some((s) => s.toLowerCase().startsWith(t.requiredSkill.toLowerCase().split(" ")[0])) && t.risk !== "standard") return { ok: false, reason: `Requires skill: ${t.requiredSkill}` };
  return { ok: true };
}

export function volunteerTaskAction(user: SessionUser, taskId: string, action: "accept" | "decline" | "start" | "arrive" | "complete", note?: string) {
  const db = getDb();
  const v = ownVolunteer(user);
  const t = db.volunteerAssignments.find((x) => x.id === taskId);
  if (!t) throw new ApiError(404, "Task not found");
  const inc = findIncident(t.incidentId);
  const mine = t.volunteerId === v.id;
  if (action === "accept") {
    const open = t.status === "open"; const offeredToMe = t.status === "offered" && mine;
    if (!open && !offeredToMe) throw new ApiError(409, "Task is no longer available");
    const e = eligibility(v, t); if (!e.ok) throw new ApiError(403, e.reason!);
    t.status = "accepted"; t.volunteerId = v.id; v.availability = "on_task";
    advance(inc, "dispatched"); inc.firstResponseAt ??= nowIso(); touch(inc);
    timeline(inc.id, "volunteer", `Volunteer ${v.name.split(" ")[0]} accepted: ${t.title}`, v.name);
    notify({ audience: "ops", title: "Volunteer accepted task", body: `${v.name.split(" ")[0]} → ${inc.ref}: ${t.title}`, level: "success", incidentId: inc.id });
  } else if (action === "decline") {
    if (!(t.status === "offered" && mine)) throw new ApiError(409, "Only assignments offered to you can be declined");
    t.status = "open"; t.volunteerId = undefined;
    timeline(inc.id, "volunteer", `A volunteer declined: ${t.title} (task re-opened)`, v.name);
    notify({ audience: "ops", title: "Volunteer declined assignment", body: `${inc.ref}: ${t.title} — task re-opened`, level: "warning", incidentId: inc.id });
  } else if (action === "start") {
    if (!(mine && t.status === "accepted")) throw new ApiError(409, "Task must be accepted first");
    t.status = "in_progress"; advance(inc, "en_route"); touch(inc);
    timeline(inc.id, "volunteer", `Volunteer ${v.name.split(" ")[0]} is en route: ${t.title}`, v.name);
  } else if (action === "arrive") {
    if (!(mine && ["accepted", "in_progress"].includes(t.status))) throw new ApiError(409, "Mark yourself en route first");
    t.status = "on_scene"; advance(inc, "in_progress"); touch(inc);
    timeline(inc.id, "volunteer", `Volunteer ${v.name.split(" ")[0]} is on scene`, v.name);
    notify({ audience: "ops", title: "Volunteer on scene", body: `${v.name.split(" ")[0]} arrived at ${inc.ref}`, level: "info", incidentId: inc.id });
  } else {
    if (!(mine && ["accepted", "in_progress", "on_scene"].includes(t.status))) throw new ApiError(409, "Task is not in progress");
    t.status = "completed"; t.completedNote = note?.slice(0, 500); v.availability = "available";
    timeline(inc.id, "volunteer", `Volunteer ${v.name.split(" ")[0]} completed: ${t.title}`, v.name);
    notify({ audience: "ops", title: "Volunteer task completed", body: `${inc.ref}: ${t.title}`, level: "success", incidentId: inc.id });
  }
  t.updatedAt = nowIso();
  audit({ name: v.name, role: "volunteer", id: user.id }, `volunteer.task.${action}`, "volunteer_assignment", inc.ref, t.title);
  commit("volunteer:task", { incidentId: inc.id });
}

export function createVolunteerTask(incidentId: string, title: string, requiredSkill: string, risk: "standard" | "high", volunteerId: string | undefined, actor: Actor) {
  const inc = findIncident(incidentId);
  if (inc.status === "resolved" || inc.status === "merged") throw new ApiError(409, "Incident is closed");
  const db = getDb();
  if (volunteerId && !db.volunteers.some((v) => v.id === volunteerId)) throw new ApiError(404, "Volunteer not found");
  if (title.trim().length < 5) throw new ApiError(400, "Task title is too short");
  const t: VolunteerAssignment = { id: id(), incidentId: inc.id, title: title.trim().slice(0, 160), requiredSkill, risk, status: volunteerId ? "offered" : "open", volunteerId, createdAt: nowIso(), updatedAt: nowIso() };
  db.volunteerAssignments.push(t);
  timeline(inc.id, "volunteer", volunteerId ? `Task offered to a volunteer: ${t.title}` : `Volunteer task posted: ${t.title}${risk === "high" ? " (high-risk, restricted)" : ""}`, actor.name);
  const v = volunteerId ? db.volunteers.find((x) => x.id === volunteerId) : undefined;
  if (v?.userId) notify({ audience: "volunteer", userId: v.userId, title: "New task offered", body: `${inc.ref} · ${t.title}`, level: "info", incidentId: inc.id });
  audit(actor, "volunteer.task.create", "volunteer_assignment", inc.ref, `${t.title} [${risk}]`);
  commit("volunteer:task", { incidentId: inc.id });
}

export function verifyVolunteer(volunteerId: string, verified: boolean, actor: Actor) {
  const v = getDb().volunteers.find((x) => x.id === volunteerId);
  if (!v) throw new ApiError(404, "Volunteer not found");
  v.verified = verified;
  audit(actor, "volunteer.verify", "volunteer", v.id, String(verified));
  commit("volunteer:verify");
}

// ───────────────────────── Admin ─────────────────────────
export function updateUser(userId: string, patch: { role?: SessionUser["role"]; active?: boolean }, actor: Actor) {
  const u = getDb().users.find((x) => x.id === userId);
  if (!u) throw new ApiError(404, "User not found");
  if (u.id === actor.id && (patch.active === false || (patch.role && patch.role !== "admin"))) throw new ApiError(409, "You cannot demote or deactivate your own account");
  if (patch.role) u.role = patch.role;
  if (patch.active !== undefined) u.active = patch.active;
  audit(actor, "user.update", "profile", u.email, JSON.stringify(patch));
  commit("user:update");
}

export function updateSettings(patch: Partial<Settings>, actor: Actor) {
  const db = getDb();
  Object.assign(db.settings, patch);
  audit(actor, "settings.update", "settings", "global", JSON.stringify(patch));
  commit("settings:update");
}

export function markNotifications(user: SessionUser, ids: string[] | "all") {
  for (const n of getDb().notifications) {
    if (!visibleTo(n, user)) continue;
    if ((ids === "all" || ids.includes(n.id)) && !n.readBy.includes(user.id)) n.readBy.push(user.id);
  }
  commit("notification:read");
}

export function visibleTo(n: Notification, user: SessionUser): boolean {
  if (n.userId) return n.userId === user.id;
  if (n.audience === "all") return true;
  if (n.audience === "ops") return user.role === "responder" || user.role === "dispatcher" || user.role === "admin";
  if (n.audience === "responder") return user.role === "responder" || user.role === "dispatcher" || user.role === "admin";
  if (n.audience === "dispatcher") return user.role === "dispatcher" || user.role === "admin";
  return n.audience === user.role;
}
export type { Resource };


// ───────────────────────── Verification, escalation, resources ─────────────────────────
export function verifyIncident(incidentId: string, status: "verified" | "disputed" | "unverified", note: string | undefined, actor: Actor) {
  const inc = findIncident(incidentId);
  if (status === "disputed" && (note?.trim().length ?? 0) < 5) throw new ApiError(400, "Explain why the report is disputed (at least 5 characters)");
  inc.verification = status; inc.verifiedBy = status === "unverified" ? undefined : actor.name; inc.verifiedAt = status === "unverified" ? undefined : nowIso(); inc.verificationNote = note?.trim().slice(0, 300) || undefined;
  touch(inc);
  timeline(inc.id, "verification", `Report marked ${status}${note ? `: ${note.trim()}` : ""}`, actor.name);
  audit(actor, "incident.verify", "incident", inc.ref, `${status}${note ? `: ${note.trim()}` : ""}`);
  commit("incident:verify", { incidentId: inc.id });
}

/** Minutes an active incident may sit without any resource assigned before it escalates. */
export const ESCALATION_SLA_MIN: Record<Priority, number> = { P0: 5, P1: 15, P2: 45, P3: 24 * 60 };

/** Flags overdue, unassigned incidents once. Escalation only alerts humans — it never dispatches anything. */
export function runEscalations(): number {
  const db = getDb(); const now = Date.now(); let n = 0;
  for (const inc of db.incidents) {
    if (inc.escalatedAt || !ACTIVE_STATUSES.includes(inc.status)) continue;
    if (db.assignments.some((a) => a.incidentId === inc.id && a.status !== "cancelled")) continue;
    const waited = (now - new Date(inc.createdAt).getTime()) / 60000;
    if (waited < ESCALATION_SLA_MIN[inc.priority]) continue;
    inc.escalatedAt = nowIso(); n++;
    const mins = Math.round(waited);
    timeline(inc.id, "escalation", `ESCALATED: ${inc.priority} incident has had no resource assigned for ${mins} min (SLA ${ESCALATION_SLA_MIN[inc.priority]} min)`, "Sentinel Escalation");
    notify({ audience: "dispatcher", title: "Escalation: unassigned incident", body: `${inc.ref} (${inc.priority}) · no resource assigned for ${mins} min`, level: "critical", incidentId: inc.id });
    audit(systemActor, "incident.escalate", "incident", inc.ref, `${inc.priority} unassigned ${mins} min`);
  }
  // PRD: escalation alerts for unaccepted or delayed assignments (alerts only — nothing is reassigned automatically).
  for (const a of db.assignments) {
    if (a.status !== "assigned" || a.acceptedAt || a.escalatedAt) continue;
    const mins = (now - new Date(a.createdAt).getTime()) / 60000;
    if (mins < ASSIGNMENT_ACCEPT_SLA_MIN) continue;
    a.escalatedAt = nowIso(); n++;
    const inc = db.incidents.find((i) => i.id === a.incidentId); const r = db.resources.find((x) => x.id === a.resourceId);
    if (inc) timeline(inc.id, "escalation", `ESCALATED: ${r?.name ?? a.resourceId} has not accepted the assignment after ${Math.round(mins)} min`, "Sentinel Escalation");
    notify({ audience: "dispatcher", title: "Assignment not accepted", body: `${r?.name ?? a.resourceId} hasn't accepted ${inc?.ref ?? "an incident"} for ${Math.round(mins)} min — consider reassigning`, level: "critical", incidentId: a.incidentId });
  }
  for (const t of db.volunteerAssignments) {
    if (t.status !== "offered" || (t as { escalatedAt?: string }).escalatedAt) continue;
    const mins = (now - new Date(t.updatedAt).getTime()) / 60000;
    if (mins < VOLUNTEER_ACCEPT_SLA_MIN) continue;
    (t as { escalatedAt?: string }).escalatedAt = nowIso(); n++;
    const inc = db.incidents.find((i) => i.id === t.incidentId);
    notify({ audience: "dispatcher", title: "Volunteer hasn't replied", body: `${inc?.ref ?? ""}: "${t.title}" offered ${Math.round(mins)} min ago — ask someone else`, level: "warning", incidentId: t.incidentId });
  }
  if (n) commit("escalation");
  return n;
}
export const ASSIGNMENT_ACCEPT_SLA_MIN = 5;
export const VOLUNTEER_ACCEPT_SLA_MIN = 10;

export function createResource(input: { name: string; type: Resource["type"]; capabilities: string[]; lat: number; lng: number }, actor: Actor) {
  const db = getDb();
  const prefix = { ambulance: "AMB", fire: "FIRE", medical_volunteer: "MED", rescue: "RSC", relief: "REL", police: "SAF" }[input.type];
  const num = db.resources.filter((r) => r.type === input.type).length + 1;
  let rid = `${prefix}-${String(num).padStart(2, "0")}`;
  while (db.resources.some((r) => r.id === rid)) rid = `${prefix}-${String(Number(rid.split("-")[1]) + 1).padStart(2, "0")}`;
  const r: Resource = { id: rid, name: input.name.trim(), type: input.type, status: "available", lat: input.lat, lng: input.lng, capabilities: input.capabilities, lastUpdate: nowIso(), demo: false };
  db.resources.push(r);
  audit(actor, "resource.create", "resource", r.id, `${r.name} (${r.type})`);
  commit("resource:new");
  return r;
}

export function updateResourceCapabilities(resourceId: string, capabilities: string[], actor: Actor) {
  const r = getDb().resources.find((x) => x.id === resourceId);
  if (!r) throw new ApiError(404, "Resource not found");
  r.capabilities = capabilities; r.lastUpdate = nowIso();
  audit(actor, "resource.update", "resource", r.id, capabilities.join(", "));
  commit("resource:update");
}

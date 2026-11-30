import "server-only";
import { randomUUID, createHash } from "node:crypto";
import { getDb, commit } from "./db";
import { ApiError } from "./http";
import { detectAreaClusters, overlap } from "../ai/areaEvents";
import { CATEGORIES, ACTIVE_STATUSES } from "../constants";
import { guideFor } from "../guides";
import type { AreaCluster, AreaEvent, SessionUser } from "../types";

type Actor = Pick<SessionUser, "name" | "role" | "id">;
const now = () => new Date().toISOString();
const db = () => { const d = getDb(); d.areaEvents ??= []; return d; };

/** One-way, salted fingerprint of a reporting connection — lets us count independent reporters without storing addresses. */
export function sourceHash(ip: string) {
  return createHash("sha256").update(`${process.env.RESQ_SESSION_SECRET ?? "resq-demo"}:${ip}`).digest("hex").slice(0, 12);
}

/**
 * Current AI proposals. Clusters matching a dismissed decision stay hidden unless at least two new reports
 * arrive; clusters overlapping a confirmed event are shown only as "N new reports may belong to <event>".
 */
export function currentClusters(): AreaCluster[] {
  const d = db();
  const out: AreaCluster[] = [];
  for (const c of detectAreaClusters(d.incidents)) {
    const confirmed = d.areaEvents.find((e) => e.status === "confirmed" && overlap(e.incidentIds, c.incidentIds) >= 0.5);
    if (confirmed) {
      const fresh = c.incidentIds.filter((x) => !confirmed.incidentIds.includes(x));
      if (fresh.length) out.push({ ...c, extendsEventId: confirmed.id, newIncidentIds: fresh });
      continue;
    }
    const dismissed = d.areaEvents.find((e) => e.status === "dismissed" && overlap(e.incidentIds, c.incidentIds) >= 0.5);
    if (dismissed && c.incidentIds.length < dismissed.incidentIds.length + 2) continue;
    out.push(c);
  }
  return out;
}

function findCluster(key: string) {
  const c = currentClusters().find((x) => x.key === key);
  if (!c) throw new ApiError(409, "This pattern has changed or was already decided — refresh to see the latest evidence");
  return c;
}

function log(incidentIds: string[], message: string, actor: string) {
  const d = db();
  for (const id of incidentIds) d.timeline.push({ id: randomUUID(), incidentId: id, type: "area", message, actor, createdAt: now() });
}

export function confirmAreaEvent(key: string, input: { note?: string; publicAlert: boolean; advisory?: string }, actor: Actor) {
  const d = db(); const c = findCluster(key);
  if (c.extendsEventId) throw new ApiError(409, "These reports extend an existing event — add them to it instead");
  if (input.publicAlert && (input.advisory ?? "").trim().length < 10) throw new ApiError(400, "Write a short public advisory (at least 10 characters) before publishing an alert");
  const e: AreaEvent = {
    id: randomUUID(), ref: `AE-${String(d.areaEvents.length + 1).padStart(2, "0")}`, status: "confirmed", category: c.category, label: c.label, areaName: c.areaName,
    center: c.center, radiusM: c.radiusM, incidentIds: c.incidentIds, confidenceAtDecision: c.confidence, evidenceAtDecision: c.evidence,
    decidedBy: actor.name, decidedAt: now(), note: input.note?.trim() || undefined, publicAlert: input.publicAlert, advisory: input.publicAlert ? input.advisory!.trim().slice(0, 400) : undefined,
  };
  d.areaEvents.push(e);
  for (const i of d.incidents) if (c.incidentIds.includes(i.id)) i.areaEventId = e.id;
  log(c.incidentIds, `Linked to area-wide event ${e.ref} (${c.label} around ${c.areaName}) — confirmed by ${actor.name} after reviewing ${c.incidentIds.length} reports`, actor.name);
  d.audit.push({ id: randomUUID(), actor: actor.name, role: String(actor.role), action: "area.confirm", entity: "area_event", entityId: e.ref, detail: `${c.incidentIds.length} incidents, AI confidence ${Math.round(c.confidence * 100)}%${e.publicAlert ? ", public alert published" : ""}`, createdAt: now() });
  d.notifications.push({ id: randomUUID(), audience: "ops", title: `Area-wide event ${e.ref} confirmed`, body: `${CATEGORIES[e.category].label} around ${e.areaName} · ${c.incidentIds.length} reports`, level: "warning", createdAt: now(), readBy: [] });
  commit("area:confirm");
  return { ref: e.ref };
}

export function dismissAreaPattern(key: string, reason: string, actor: Actor) {
  const d = db(); const c = findCluster(key);
  if (reason.trim().length < 5) throw new ApiError(400, "Give a short reason (at least 5 characters) so the decision can be reviewed later");
  d.areaEvents.push({
    id: randomUUID(), ref: `AE-${String(d.areaEvents.length + 1).padStart(2, "0")}`, status: "dismissed", category: c.category, label: c.label, areaName: c.areaName,
    center: c.center, radiusM: c.radiusM, incidentIds: c.incidentIds, confidenceAtDecision: c.confidence, evidenceAtDecision: c.evidence,
    decidedBy: actor.name, decidedAt: now(), note: reason.trim().slice(0, 300), publicAlert: false,
  });
  d.audit.push({ id: randomUUID(), actor: actor.name, role: String(actor.role), action: "area.dismiss", entity: "area_pattern", entityId: c.key, detail: reason.trim().slice(0, 200), createdAt: now() });
  commit("area:dismiss");
}

export function updateAreaEvent(id: string, action: "add" | "resolve" | "unpublish", actor: Actor, incidentIds?: string[]) {
  const d = db(); const e = d.areaEvents.find((x) => x.id === id && x.status === "confirmed");
  if (!e) throw new ApiError(404, "Active area event not found");
  if (action === "add") {
    const ids = (incidentIds ?? []).filter((x) => !e.incidentIds.includes(x) && d.incidents.some((i) => i.id === x && ACTIVE_STATUSES.includes(i.status)));
    if (!ids.length) throw new ApiError(400, "No new active incidents to add");
    e.incidentIds.push(...ids);
    for (const i of d.incidents) if (ids.includes(i.id)) i.areaEventId = e.id;
    log(ids, `Linked to area-wide event ${e.ref} by ${actor.name}`, actor.name);
  } else if (action === "resolve") {
    e.status = "resolved"; e.resolvedAt = now(); e.publicAlert = false;
    log(e.incidentIds, `Area-wide event ${e.ref} marked over`, actor.name);
  } else { e.publicAlert = false; }
  d.audit.push({ id: randomUUID(), actor: actor.name, role: String(actor.role), action: `area.${action}`, entity: "area_event", entityId: e.ref, detail: incidentIds?.length ? `${incidentIds.length} incidents` : "", createdAt: now() });
  commit("area:update");
}

/** Aggregate, non-identifying figures for the public home page, plus published advisories only. */
export function publicStatus() {
  const d = db();
  const active = d.incidents.filter((i) => ACTIVE_STATUSES.includes(i.status));
  const week = d.incidents.filter((i) => i.firstResponseAt && Date.now() - +new Date(i.createdAt) < 7 * 86400_000);
  const avg = week.length ? week.reduce((s, i) => s + (+new Date(i.firstResponseAt!) - +new Date(i.createdAt)) / 60000, 0) / week.length : null;
  const resolvedToday = d.incidents.filter((i) => i.resolvedAt && Date.now() - +new Date(i.resolvedAt) < 86400_000).length;
  return {
    active: active.length, volunteers: d.volunteers.filter((v) => v.availability === "available").length, avgResponseMin: avg ? Math.round(avg * 10) / 10 : null, resolvedToday,
    alerts: d.areaEvents.filter((e) => e.status === "confirmed" && e.publicAlert).map((e) => ({
      ref: e.ref, category: e.category, label: e.label, areaName: e.areaName, advisory: e.advisory, reports: e.incidentIds.length, since: e.decidedAt, guide: guideFor(e.category)?.slug,
    })),
  };
}

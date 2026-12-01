import { recommendResources, recommendVolunteers } from "../ai/recommend";
import { scanHazards } from "../ai/hazards";
import { similarCases } from "../ai/similar";
import { CATEGORIES, INCIDENT_STATUSES, RESOURCE_TYPES, STATUS_RANK, urgencyOf } from "../constants";
import type { Category, Incident, OpsState } from "../types";

/**
 * AI Command Assistant (rule-based core). Answers operational questions from the live state and suggests next steps.
 * It never assigns, merges or changes anything — every answer links to the screen where a person decides.
 */
export interface OpsAnswer {
  text: string;                                   // short markdown-lite: **bold**, line breaks, "• " bullets
  incidents?: { ref: string; label: string; urgency: number; flag?: string }[];
  actions?: { label: string; href: string }[];
  /** A prepared action the dispatcher can confirm with one click. The assistant never executes it by itself. */
  proposal?: Proposal;
  intent: string;
}
export interface Proposal { kind: "assign" | "resolve" | "urgency" | "note" | "message" | "verify" | "volunteer" | "status"; title: string; detail: string; endpoint: string; body: Record<string, unknown>; confirm: string; danger?: boolean }

const ACTIVE = ["reported", "triaged", "dispatched", "en_route", "in_progress"];
const active = (s: OpsState) => s.incidents.filter((i) => ACTIVE.includes(i.status));
const helping = (s: OpsState, i: Incident) => s.assignments.some((a) => a.incidentId === i.id && ["assigned", "en_route", "on_scene"].includes(a.status))
  || s.volunteerAssignments.some((t) => t.incidentId === i.id && ["offered", "accepted", "in_progress", "on_scene"].includes(t.status));
const mins = (iso: string, now: number) => Math.round((now - +new Date(iso)) / 60000);
const ago = (iso: string, now: number) => { const m = mins(iso, now); return m < 60 ? `${m} min ago` : `${Math.round(m / 60)} h ago`; };
const row = (i: Incident, flag?: string) => ({ ref: i.ref, label: `${CATEGORIES[i.category].label} · ${i.locality}`, urgency: urgencyOf(i), flag });

const CAT_WORDS: [Category, RegExp][] = [["fire", /fire|smoke/i], ["flood", /flood|water/i], ["accident", /accident|crash|road/i], ["medical", /medical|injur|patient|health/i], ["crime", /crime|safety|police|theft/i], ["missing", /missing|lost/i], ["disaster", /storm|tree|collapse|disaster/i]];

export function answerOps(qRaw: string, s: OpsState, nowMs = Date.now(), canAct = false): OpsAnswer {
  const q = qRaw.trim().toLowerCase().replace(/^\//, "");
  const act = active(s);
  const refMatch = qRaw.match(/RQ-?\s?(\d{3,6})/i);
  const target = refMatch ? s.incidents.find((i) => i.ref.toLowerCase() === `rq-${refMatch[1]}`) : undefined;
  // In commands, "the most urgent" / "top incident" means the highest-urgency incident nobody is helping yet.
  const cmdTarget = target ?? (/most urgent|top incident|highest/.test(q) ? [...act].filter((i) => !helping(s, i)).sort((a, b) => urgencyOf(b) - urgencyOf(a))[0] : undefined);

  // ── Commands that change things (dispatchers/admins; one-click confirm) ──
  const cmd = command(q, qRaw, cmdTarget, s, canAct);
  if (cmd) return cmd;

  // ── Incident-specific questions ──
  if (refMatch && !target) return { intent: "unknown_ref", text: `I can't find **RQ-${refMatch[1]}**. Check the reference — or ask "what's most urgent?"` };
  if (target && /recommend|send|who|assign|nearest|responder|unit|volunteer|dispatch/.test(q)) return recommendFor(target, s);
  if (target && /similar|before|last time|past|precedent|handled|case recall/.test(q)) { const cs = similarCases(target, s.incidents, s.assignments, s.resources); return { intent: "similar", text: cs.length ? `**Similar past cases for ${target.ref}:**\n${cs.map((c) => `• **${c.incident.ref}** (${Math.round(c.score * 100)}% match) — closed in ${c.resolveMin ?? "?"} min${c.units.length ? ` with ${c.units.map((u) => RESOURCE_TYPES[u].label).join(" + ")}` : ""}. ${c.why.join(", ")}.${c.notes[0] ? ` Note: "${c.notes[0].slice(0, 90)}"` : ""}`).join("\n")}` : `No closely matching resolved cases for ${target.ref} yet.`, actions: [{ label: `Open ${target.ref}`, href: `/incidents/${target.ref}` }] }; }
  if (target && /hazard|danger|safe|ppe|risk/.test(q)) { const hz = scanHazards(target.description); return { intent: "hazards", text: hz.length ? `**Scene hazards for ${target.ref}:**\n${hz.map((h) => `• **${h.label}** — ${h.advice} PPE: ${h.ppe.join(", ")}`).join("\n")}` : `No specific hazards mentioned in ${target.ref}'s report. Brief the crew to assess on arrival.`, actions: [{ label: `Open ${target.ref}`, href: `/incidents/${target.ref}` }] }; }
  if (target) return summarize(target, s, nowMs);

  // ── Dispatch optimizer ──
  if (/optimi[sz]|plan (all |the )?dispatch|auto.?plan|cover everything|assign (all|everything)/.test(q)) {
    const n = act.filter((i) => !helping(s, i)).length;
    return { intent: "optimizer", text: `The **AI Dispatch Optimizer** can plan a responder for all **${n}** uncovered incidents at once — most urgent first, no unit booked twice. You approve each row (or all).`, actions: [{ label: "Open the Optimizer", href: "/command-center?optimize=1" }] };
  }

  // ── Shift handover ──
  if (/handover|hand over|shift|briefing|report for (the )?next/.test(q)) return { intent: "handover", text: handoverReport(s, nowMs), actions: [{ label: "Open full handover", href: "/command-center?handover=1" }] };

  // ── Priorities / what needs attention ──
  if (/urgent|priorit|attention|first|focus|what (should|do) i|next|critical|p0/.test(q) || q === "" ) {
    const list = [...act].sort((a, b) => Number(helping(s, a)) - Number(helping(s, b)) || urgencyOf(b) - urgencyOf(a)).slice(0, 5);
    const unassigned = act.filter((i) => !helping(s, i));
    const sos = act.filter((i) => i.inputMode === "sos" && !helping(s, i));
    return {
      intent: "priorities",
      text: `**${unassigned.length} of ${act.length}** active incidents have nobody helping yet.${sos.length ? ` **${sos.length} silent SOS** need immediate attention.` : ""} Start with these — highest urgency, unassigned first:`,
      incidents: list.map((i) => row(i, i.inputMode === "sos" ? "Silent SOS" : !helping(s, i) ? (i.escalatedAt ? "Escalated · unassigned" : "Unassigned") : "Help on the way")),
      actions: list[0] ? [{ label: `Open ${list[0].ref}`, href: `/incidents/${list[0].ref}` }] : undefined,
    };
  }

  // ── Escalations / delays ──
  if (/escalat|delay|late|overdue|sla|not accepted|unaccepted|stuck/.test(q)) {
    const esc = act.filter((i) => i.escalatedAt && !helping(s, i));
    const unacc = s.assignments.filter((a) => a.status === "assigned" && !a.acceptedAt && mins(a.createdAt, nowMs) >= 5);
    const lines = unacc.map((a) => { const r = s.resources.find((x) => x.id === a.resourceId); const i = s.incidents.find((x) => x.id === a.incidentId); return `• ${r?.name ?? a.resourceId} hasn't accepted ${i?.ref} (${mins(a.createdAt, nowMs)} min)`; });
    return { intent: "escalations", text: `**${esc.length}** incidents passed their response target with no one assigned.${unacc.length ? `\n**${unacc.length}** assignments are waiting to be accepted:\n${lines.join("\n")}` : "\nNo assignments are waiting for acceptance."}`, incidents: esc.slice(0, 6).map((i) => row(i, "Escalated")) };
  }

  // ── Hotspots / patterns ──
  if (/hotspot|pattern|cluster|area|where|trend|many reports/.test(q)) {
    const since = nowMs - 24 * 3600_000;
    const counts = new Map<string, number>();
    for (const i of s.incidents) if (+new Date(i.createdAt) > since && i.status !== "merged") counts.set(i.locality.replace(/^Near /, ""), (counts.get(i.locality.replace(/^Near /, "")) ?? 0) + 1);
    const top = [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);
    const clusters = s.areaClusters.filter((c) => !c.extendsEventId);
    return {
      intent: "hotspots",
      text: `${clusters.length ? `**AI area pattern:** ${clusters.map((c) => `possible ${c.label} around ${c.areaName} (${c.incidentIds.length} reports, ${Math.round(c.confidence * 100)}% confidence — needs review)`).join("; ")}.\n` : "No area-wide pattern meets the evidence threshold right now.\n"}**Busiest areas, last 24 h:**\n${top.map(([a, n]) => `• ${a} — ${n} report${n > 1 ? "s" : ""}`).join("\n")}`,
      actions: [{ label: "Open heatmap", href: "/map" }],
    };
  }

  // ── Resources / availability / workload ──
  if (/available|availability|resource|unit|ambulance|team|workload|capacity|responders?|volunteers?/.test(q)) {
    const byType = Object.keys(RESOURCE_TYPES).map((t) => { const all = s.resources.filter((r) => r.type === t); return `• ${RESOURCE_TYPES[t as keyof typeof RESOURCE_TYPES].label}: **${all.filter((r) => r.status === "available").length}** free of ${all.length}`; });
    const vols = s.volunteers.filter((v) => v.availability === "available");
    const busy = s.resources.filter((r) => ["assigned", "en_route", "on_scene"].includes(r.status)).length;
    return { intent: "resources", text: `**Units:** ${busy} busy, ${s.resources.filter((r) => r.status === "available").length} available.\n${byType.join("\n")}\n**Volunteers:** ${vols.length} available (${vols.filter((v) => v.verified).length} verified).`, actions: [{ label: "Open teams", href: "/teams" }, { label: "Volunteers", href: "/volunteers" }] };
  }

  // ── Performance ──
  if (/response time|performance|average|how fast|analytics|resolved|stats|kpi/.test(q)) {
    const week = s.incidents.filter((i) => i.firstResponseAt && nowMs - +new Date(i.createdAt) < 7 * 86400_000);
    const avg = week.length ? week.reduce((t, i) => t + (+new Date(i.firstResponseAt!) - +new Date(i.createdAt)) / 60000, 0) / week.length : NaN;
    const today = s.incidents.filter((i) => i.resolvedAt && nowMs - +new Date(i.resolvedAt) < 86400_000).length;
    return { intent: "performance", text: `**Average time to first response (7 days):** ${isFinite(avg) ? `${avg.toFixed(1)} min` : "not enough data"} across ${week.length} incidents.\n**Resolved in the last 24 h:** ${today}.\n**Active now:** ${act.length} (${act.filter((i) => urgencyOf(i) >= 8).length} critical).`, actions: [{ label: "Open analytics", href: "/analytics" }] };
  }

  // ── Search by type / place ──
  const cat = CAT_WORDS.find(([, re]) => re.test(q))?.[0];
  const place = s.incidents.map((i) => i.locality.replace(/^Near /, "")).find((l) => q.includes(l.toLowerCase()));
  if (cat || place || /find|show|list|search/.test(q)) {
    const hits = act.filter((i) => (!cat || i.category === cat) && (!place || i.locality.includes(place))).sort((a, b) => urgencyOf(b) - urgencyOf(a));
    return { intent: "search", text: hits.length ? `Found **${hits.length}** active ${cat ? CATEGORIES[cat].label.toLowerCase() : ""} incident${hits.length > 1 ? "s" : ""}${place ? ` around ${place}` : ""}:` : `No active ${cat ? CATEGORIES[cat].label.toLowerCase() + " " : ""}incidents${place ? ` around ${place}` : ""} right now.`, incidents: hits.slice(0, 6).map((i) => row(i, helping(s, i) ? undefined : "Unassigned")) };
  }

  return {
    intent: "help",
    text: "**Ask me:**\n• What's most urgent? · Any escalations? · Show hotspots\n• Who should I send to RQ-1030? · Summarise RQ-1026\n• How did we handle cases like RQ-1030 before? · Hazards for RQ-1030\n• Available ambulances · Response times · Write the shift handover\n**Or give a command** (you confirm before anything happens):\n• assign best unit to RQ-1030 · assign F-22 to the most urgent\n• set RQ-1027 urgency 9 because caller says unconscious\n• message RQ-1030 Approach from the north gate\n• note RQ-1030 Second caller confirms two injured\n• verify RQ-1030 · ask volunteer RQ-1026 · resolve RQ-1030",
  };
}

function summarize(i: Incident, s: OpsState, nowMs: number): OpsAnswer {
  const asg = s.assignments.filter((a) => a.incidentId === i.id && a.status !== "cancelled").map((a) => `${s.resources.find((r) => r.id === a.resourceId)?.name ?? a.resourceId} (${a.status.replace("_", " ")}${a.status === "assigned" && !a.acceptedAt ? ", not yet accepted" : ""})`);
  const vol = s.volunteerAssignments.filter((t) => t.incidentId === i.id && t.status !== "declined").map((t) => `${s.volunteers.find((v) => v.id === t.volunteerId)?.name.split(" ")[0] ?? "open task"} (${t.status.replace("_", " ")})`);
  const merged = s.incidents.filter((x) => x.mergedInto === i.id).length;
  const lines = [
    `**${i.ref} — ${CATEGORIES[i.category].label}, ${i.locality}** · urgency **${urgencyOf(i)}/10** · ${INCIDENT_STATUSES[i.status].label} · reported ${ago(i.createdAt, nowMs)}`,
    i.aiSummary,
    `**Helping:** ${[...asg, ...vol].join(", ") || "nobody yet"}`,
    merged ? `**Duplicates merged:** ${merged} more report${merged > 1 ? "s" : ""}` : "",
    i.aiMissing.length ? `**Still unknown:** ${i.aiMissing.slice(0, 3).join("; ")}` : "",
    i.verification !== "verified" ? `**Verification:** ${i.verification}` : "",
  ].filter(Boolean);
  return { intent: "summary", text: lines.join("\n"), actions: [{ label: `Open ${i.ref}`, href: `/incidents/${i.ref}` }, ...(STATUS_RANK[i.status] < 5 && !helping(s, i) ? [{ label: "Recommend responders", href: `/incidents/${i.ref}` }] : [])] };
}

function recommendFor(i: Incident, s: OpsState): OpsAnswer {
  const units = recommendResources(i, s.resources, 3);
  const vols = recommendVolunteers(i, s.volunteers, 3);
  const u = units.map((r, n) => `${n + 1}. **${r.resource.name}** — ${r.distanceKm} km, ~${r.etaMin} min · ${r.reasons[0] ?? ""}`);
  const v = vols.map((r, n) => `${n + 1}. **${r.volunteer.name}**${r.volunteer.verified ? " ✓" : ""} — ~${r.distanceKm} km · ${r.matched.join(", ")}`);
  return {
    intent: "recommend",
    text: `**Smart Responder Match for ${i.ref}** (${CATEGORIES[i.category].label}, urgency ${urgencyOf(i)}/10)\n**Units:**\n${u.join("\n") || "No suitable unit is available right now."}\n**Volunteers:**\n${v.join("\n") || "No matching volunteer available."}\nRanked by distance, capability and availability. You make the assignment.`,
    actions: [{ label: `Assign on ${i.ref}`, href: `/incidents/${i.ref}` }],
  };
}

/** Plain-text shift handover: what's open, what's risky, what changed. Generated from live data on demand. */
export function handoverReport(s: OpsState, nowMs = Date.now()): string {
  const act = active(s).sort((a, b) => urgencyOf(b) - urgencyOf(a));
  const since = nowMs - 8 * 3600_000;
  const resolved = s.incidents.filter((i) => i.resolvedAt && +new Date(i.resolvedAt) > since);
  const newOnes = s.incidents.filter((i) => +new Date(i.createdAt) > since && i.status !== "merged");
  const unassigned = act.filter((i) => !helping(s, i));
  const unacc = s.assignments.filter((a) => a.status === "assigned" && !a.acceptedAt);
  const events = s.areaEvents.filter((e) => e.status === "confirmed");
  const time = new Date(nowMs).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });
  return [
    `**Sentinel shift handover — ${time}**`,
    `Last 8 h: **${newOnes.length}** new incidents, **${resolved.length}** resolved. Now active: **${act.length}** (${act.filter((i) => urgencyOf(i) >= 8).length} critical).`,
    unassigned.length ? `**Needs an owner (${unassigned.length}):**\n${unassigned.slice(0, 6).map((i) => `• ${i.ref} — ${CATEGORIES[i.category].label}, ${i.locality}, urgency ${urgencyOf(i)}/10${i.escalatedAt ? ", ESCALATED" : ""}${i.inputMode === "sos" ? ", SILENT SOS" : ""}`).join("\n")}` : "**Every active incident has someone assigned.**",
    unacc.length ? `**Waiting for a unit to accept (${unacc.length}):** ${unacc.map((a) => `${s.resources.find((r) => r.id === a.resourceId)?.name} → ${s.incidents.find((i) => i.id === a.incidentId)?.ref}`).join(", ")}` : "",
    events.length ? `**Area-wide events:** ${events.map((e) => `${e.ref} ${e.label} around ${e.areaName} (${e.incidentIds.length} reports${e.publicAlert ? ", public alert live" : ""})`).join("; ")}` : "",
    `**In progress (${act.filter((i) => helping(s, i)).length}):**\n${act.filter((i) => helping(s, i)).slice(0, 6).map((i) => `• ${i.ref} — ${INCIDENT_STATUSES[i.status].label}, ${i.locality}`).join("\n")}`,
    `Resources: ${s.resources.filter((r) => r.status === "available").length}/${s.resources.length} units free · ${s.volunteers.filter((v) => v.availability === "available").length} volunteers available.`,
  ].filter(Boolean).join("\n\n");
}


/* ───────────────────────── Commands ───────────────────────── */
const ref = (i: Incident) => i.ref;
function findUnit(q: string, s: OpsState) {
  return s.resources.find((r) => q.includes(r.id.toLowerCase()) || q.includes(r.name.toLowerCase()) || q.includes(r.name.split(" ").pop()!.toLowerCase()));
}

/** Parses action commands ("assign …", "resolve …", "set urgency …", "message …", "note …", "verify …", "ask volunteer …"). */
function command(q: string, raw: string, i: Incident | undefined, s: OpsState, canAct: boolean): OpsAnswer | null {
  const verb = q.match(/^(assign|dispatch|send|resolve|close|set|urgency|priority|message|msg|tell|note|verify|confirm|ask|offer|mark|escalate)\b/)?.[1];
  if (!verb) return null;
  if (!canAct) return { intent: "cmd_denied", text: "Commands that change incidents are for dispatchers and admins. I can still answer questions." };
  if (!i) return { intent: "cmd_need_ref", text: `Which incident? Add a reference, e.g. **${verb} RQ-1030** — or say **${verb} the most urgent**.` };
  if (["resolved", "merged"].includes(i.status)) return { intent: "cmd_closed", text: `**${i.ref}** is already ${i.status}.` };
  const afterRef = raw.replace(/^\/?\s*\w+\s*/, "").replace(/RQ-?\s?\d{3,6}/i, "").replace(/^(to|the most urgent|most urgent|top incident)\s*/i, "").trim();

  if (verb === "assign" || verb === "dispatch" || verb === "send") {
    const named = findUnit(q, s);
    const unit = named ?? recommendResources(i, s.resources, 1)[0]?.resource;
    if (!unit) return { intent: "cmd_nounit", text: `No suitable unit is free for **${i.ref}** right now. Try **ask volunteer ${i.ref}**.` };
    if (unit.status !== "available") return { intent: "cmd_busy", text: `**${unit.name}** is ${unit.status.replace("_", " ")}. Say **assign best unit to ${i.ref}** to use the top available one.` };
    const rec = recommendResources(i, s.resources, 3).find((r) => r.resource.id === unit.id);
    return { intent: "cmd_assign", text: `Ready to assign **${unit.name}** to **${ref(i)}** (${CATEGORIES[i.category].label}, ${i.locality}, urgency ${urgencyOf(i)}/10).${rec ? ` ${rec.distanceKm} km away, ~${rec.etaMin} min.` : ""}`,
      proposal: { kind: "assign", title: `Assign ${unit.name}`, detail: `${ref(i)} · ${i.locality}`, endpoint: "/api/dispatch/assign", body: { incidentId: i.id, resourceId: unit.id, notes: "Assigned from the AI Command Bar", confirmCritical: true }, confirm: urgencyOf(i) >= 8 ? "I've reviewed this critical incident — assign" : "Confirm assignment" } };
  }
  if (verb === "resolve" || verb === "close" || (verb === "mark" && /resolv|done|closed/.test(q))) {
    return { intent: "cmd_resolve", text: `Resolve **${ref(i)}**? This releases its units and closes open volunteer tasks.`, proposal: { kind: "resolve", title: `Resolve ${ref(i)}`, detail: i.locality, endpoint: `/api/incidents/${i.id}/resolve`, body: { note: afterRef || "Resolved from the AI Command Bar" }, confirm: "Resolve incident", danger: true } };
  }
  if (verb === "set" || verb === "urgency" || verb === "priority" || verb === "escalate") {
    const n = Number(q.match(/\b(10|[1-9])\b(?!\d)/g)?.filter((x) => !q.includes(`rq-${x}`)).pop() ?? (verb === "escalate" ? Math.min(10, urgencyOf(i) + 2) : NaN));
    if (!n || n < 1 || n > 10) return { intent: "cmd_need_n", text: `What urgency (1–10)? e.g. **set ${ref(i)} urgency 9 because caller says unconscious**.` };
    const reason = raw.match(/because (.+)/i)?.[1] ?? "Updated from the AI Command Bar after dispatcher review";
    return { intent: "cmd_urgency", text: `Change **${ref(i)}** urgency from **${urgencyOf(i)}/10** to **${n}/10**? Your score overrides the AI.`, proposal: { kind: "urgency", title: `Urgency ${urgencyOf(i)} → ${n}`, detail: reason, endpoint: `/api/incidents/${i.id}/priority`, body: { urgency: n, reason }, confirm: "Save urgency" } };
  }
  if (verb === "message" || verb === "msg" || verb === "tell") {
    if (afterRef.length < 2) return { intent: "cmd_need_text", text: `What should I send? e.g. **message ${ref(i)} Approach from the north gate**.` };
    return { intent: "cmd_message", text: `Send this to the team on **${ref(i)}**:\n“${afterRef}”`, proposal: { kind: "message", title: "Send team message", detail: afterRef, endpoint: `/api/incidents/${i.id}/messages`, body: { body: afterRef }, confirm: "Send message" } };
  }
  if (verb === "note") {
    if (afterRef.length < 2) return { intent: "cmd_need_text", text: `What's the note? e.g. **note ${ref(i)} Second caller confirms two injured**.` };
    return { intent: "cmd_note", text: `Add an internal note to **${ref(i)}**:\n“${afterRef}”`, proposal: { kind: "note", title: "Add internal note", detail: afterRef, endpoint: `/api/incidents/${i.id}/notes`, body: { body: afterRef }, confirm: "Add note" } };
  }
  if (verb === "verify" || verb === "confirm") {
    return { intent: "cmd_verify", text: `Mark **${ref(i)}** as **verified** (confirmed genuine)?`, proposal: { kind: "verify", title: `Verify ${ref(i)}`, detail: afterRef || "Confirmed via Command Bar", endpoint: `/api/incidents/${i.id}/verify`, body: { status: "verified", note: afterRef || "Confirmed from the AI Command Bar" }, confirm: "Mark verified" } };
  }
  if (verb === "ask" || verb === "offer") {
    const v = recommendVolunteers(i, s.volunteers, 1)[0];
    if (!v) return { intent: "cmd_novol", text: `No suitable volunteer is available for **${ref(i)}** (or volunteers aren't allowed for this type).` };
    return { intent: "cmd_volunteer", text: `Ask **${v.volunteer.name}**${v.volunteer.verified ? " ✓" : ""} (~${v.distanceKm} km, ${v.matched.join(", ")}) to help on **${ref(i)}**?`,
      proposal: { kind: "volunteer", title: `Ask ${v.volunteer.name.split(" ")[0]}`, detail: v.matched.join(", "), endpoint: `/api/incidents/${i.id}/volunteer-tasks`, body: { title: `Assist at ${CATEGORIES[i.category].label.toLowerCase()} — ${i.locality}`, requiredSkill: v.matched[0], risk: v.risk, volunteerId: v.volunteer.id }, confirm: "Send request" } };
  }
  return null;
}

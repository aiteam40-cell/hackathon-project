import { recommendResources, recommendVolunteers } from "../ai/recommend";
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
  intent: string;
}

const ACTIVE = ["reported", "triaged", "dispatched", "en_route", "in_progress"];
const active = (s: OpsState) => s.incidents.filter((i) => ACTIVE.includes(i.status));
const helping = (s: OpsState, i: Incident) => s.assignments.some((a) => a.incidentId === i.id && ["assigned", "en_route", "on_scene"].includes(a.status))
  || s.volunteerAssignments.some((t) => t.incidentId === i.id && ["offered", "accepted", "in_progress", "on_scene"].includes(t.status));
const mins = (iso: string, now: number) => Math.round((now - +new Date(iso)) / 60000);
const ago = (iso: string, now: number) => { const m = mins(iso, now); return m < 60 ? `${m} min ago` : `${Math.round(m / 60)} h ago`; };
const row = (i: Incident, flag?: string) => ({ ref: i.ref, label: `${CATEGORIES[i.category].label} · ${i.locality}`, urgency: urgencyOf(i), flag });

const CAT_WORDS: [Category, RegExp][] = [["fire", /fire|smoke/i], ["flood", /flood|water/i], ["accident", /accident|crash|road/i], ["medical", /medical|injur|patient|health/i], ["crime", /crime|safety|police|theft/i], ["missing", /missing|lost/i], ["disaster", /storm|tree|collapse|disaster/i]];

export function answerOps(qRaw: string, s: OpsState, nowMs = Date.now()): OpsAnswer {
  const q = qRaw.trim().toLowerCase();
  const act = active(s);
  const refMatch = qRaw.match(/RQ-?\s?(\d{3,6})/i);
  const target = refMatch ? s.incidents.find((i) => i.ref.toLowerCase() === `rq-${refMatch[1]}`) : undefined;

  // ── Incident-specific questions ──
  if (refMatch && !target) return { intent: "unknown_ref", text: `I can't find **RQ-${refMatch[1]}**. Check the reference — or ask "what's most urgent?"` };
  if (target && /recommend|send|who|assign|nearest|responder|unit|volunteer|dispatch/.test(q)) return recommendFor(target, s);
  if (target) return summarize(target, s, nowMs);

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
    text: "I can read the live board and help you decide. Try:\n• **What's most urgent?**\n• **Who should I send to RQ-1030?**\n• **Summarise RQ-1026**\n• **Any escalations?** · **Show hotspots**\n• **Available ambulances** · **Response times**\n• **Write the shift handover**",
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
    `**RESQ shift handover — ${time}**`,
    `Last 8 h: **${newOnes.length}** new incidents, **${resolved.length}** resolved. Now active: **${act.length}** (${act.filter((i) => urgencyOf(i) >= 8).length} critical).`,
    unassigned.length ? `**Needs an owner (${unassigned.length}):**\n${unassigned.slice(0, 6).map((i) => `• ${i.ref} — ${CATEGORIES[i.category].label}, ${i.locality}, urgency ${urgencyOf(i)}/10${i.escalatedAt ? ", ESCALATED" : ""}${i.inputMode === "sos" ? ", SILENT SOS" : ""}`).join("\n")}` : "**Every active incident has someone assigned.**",
    unacc.length ? `**Waiting for a unit to accept (${unacc.length}):** ${unacc.map((a) => `${s.resources.find((r) => r.id === a.resourceId)?.name} → ${s.incidents.find((i) => i.id === a.incidentId)?.ref}`).join(", ")}` : "",
    events.length ? `**Area-wide events:** ${events.map((e) => `${e.ref} ${e.label} around ${e.areaName} (${e.incidentIds.length} reports${e.publicAlert ? ", public alert live" : ""})`).join("; ")}` : "",
    `**In progress (${act.filter((i) => helping(s, i)).length}):**\n${act.filter((i) => helping(s, i)).slice(0, 6).map((i) => `• ${i.ref} — ${INCIDENT_STATUSES[i.status].label}, ${i.locality}`).join("\n")}`,
    `Resources: ${s.resources.filter((r) => r.status === "available").length}/${s.resources.length} units free · ${s.volunteers.filter((v) => v.availability === "available").length} volunteers available.`,
  ].filter(Boolean).join("\n\n");
}

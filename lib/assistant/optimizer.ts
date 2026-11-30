import { recommendResources, recommendVolunteers } from "../ai/recommend";
import { urgencyOf } from "../constants";
import type { Incident, OpsState } from "../types";

export interface PlanRow {
  incident: Pick<Incident, "id" | "ref" | "category" | "locality" | "priority"> & { urgency: number };
  kind: "unit" | "volunteer";
  id: string; name: string; distanceKm: number; etaMin?: number; why: string;
  risk?: "standard" | "high"; skill?: string;
}

/**
 * AI Dispatch Optimizer. Plans the best responder for every incident nobody is helping yet, most urgent first,
 * never booking the same unit or volunteer twice. It only proposes — a dispatcher approves each row (or all).
 */
export function planDispatch(s: OpsState): { rows: PlanRow[]; uncovered: { ref: string; why: string }[] } {
  const active = s.incidents.filter((i) => ["reported", "triaged", "dispatched", "en_route", "in_progress"].includes(i.status));
  const helping = (i: Incident) => s.assignments.some((a) => a.incidentId === i.id && ["assigned", "en_route", "on_scene"].includes(a.status))
    || s.volunteerAssignments.some((t) => t.incidentId === i.id && ["offered", "accepted", "in_progress", "on_scene"].includes(t.status));
  const queue = active.filter((i) => !helping(i)).sort((a, b) => urgencyOf(b) - urgencyOf(a) || a.createdAt.localeCompare(b.createdAt));
  const usedUnits = new Set<string>(); const usedVols = new Set<string>();
  const rows: PlanRow[] = []; const uncovered: { ref: string; why: string }[] = [];
  for (const i of queue) {
    const base = { id: i.id, ref: i.ref, category: i.category, locality: i.locality, priority: i.priority, urgency: urgencyOf(i) };
    const unit = recommendResources(i, s.resources.filter((r) => !usedUnits.has(r.id)), 1)[0];
    if (unit) {
      usedUnits.add(unit.resource.id);
      rows.push({ incident: base, kind: "unit", id: unit.resource.id, name: unit.resource.name, distanceKm: unit.distanceKm, etaMin: unit.etaMin, why: unit.reasons[0] ?? "Best available match" });
      continue;
    }
    const vol = recommendVolunteers(i, s.volunteers.filter((v) => !usedVols.has(v.id)), 1)[0];
    if (vol) {
      usedVols.add(vol.volunteer.id);
      rows.push({ incident: base, kind: "volunteer", id: vol.volunteer.id, name: vol.volunteer.name, distanceKm: vol.distanceKm, why: `No unit free — ${vol.matched.join(", ")}${vol.volunteer.verified ? ", verified" : ""}`, risk: vol.risk, skill: vol.matched[0] });
      continue;
    }
    uncovered.push({ ref: i.ref, why: "No suitable unit or volunteer is free — consider mutual aid or call 112 control" });
  }
  return { rows, uncovered };
}

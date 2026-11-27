import { ACTIVE_STATUSES } from "../constants";
import type { Incident, OpsState } from "../types";

const DAY = 86400000;
export const isActive = (i: Incident) => ACTIVE_STATUSES.includes(i.status);
const respMin = (i: Incident) => (i.firstResponseAt ? (new Date(i.firstResponseAt).getTime() - new Date(i.createdAt).getTime()) / 60000 : NaN);
const avg = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : NaN);

export function computeMetrics(s: OpsState, now = Date.now()) {
  const startOfDay = new Date(now).setHours(0, 0, 0, 0);
  const active = s.incidents.filter(isActive);
  const lastHour = s.incidents.filter((i) => now - new Date(i.createdAt).getTime() < 3600000).length;
  const resolvedToday = s.incidents.filter((i) => i.resolvedAt && new Date(i.resolvedAt).getTime() >= startOfDay).length;
  const resolvedYesterday = s.incidents.filter((i) => i.resolvedAt && new Date(i.resolvedAt).getTime() >= startOfDay - DAY && new Date(i.resolvedAt).getTime() < startOfDay).length;
  const recent = s.incidents.filter((i) => now - new Date(i.createdAt).getTime() < 7 * DAY).map(respMin).filter((x) => isFinite(x));
  const prior = s.incidents.filter((i) => { const d = now - new Date(i.createdAt).getTime(); return d >= 7 * DAY && d < 14 * DAY; }).map(respMin).filter((x) => isFinite(x));
  const avgResp = avg(recent); const priorResp = avg(prior);
  return {
    active: active.length, critical: active.filter((i) => i.priority === "P0").length, lastHour,
    available: s.resources.filter((r) => r.status === "available").length, totalResources: s.resources.length,
    dispatched: s.resources.filter((r) => ["assigned", "en_route", "on_scene"].includes(r.status)).length,
    avgResp, respDelta: isFinite(avgResp) && isFinite(priorResp) ? avgResp - priorResp : NaN,
    resolvedToday, resolvedDelta: resolvedToday - resolvedYesterday,
    pendingDuplicates: s.duplicates.filter((d) => d.status === "pending").length,
    volunteersAvailable: s.volunteers.filter((v) => v.availability === "available").length, volunteersVerified: s.volunteers.filter((v) => v.availability === "available" && v.verified).length,
    escalated: active.filter((i) => i.escalatedAt && !s.assignments.some((a) => a.incidentId === i.id && a.status !== "cancelled")).length,
  };
}

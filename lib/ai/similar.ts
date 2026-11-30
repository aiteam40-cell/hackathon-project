import type { Assignment, Incident, Resource, ResourceType } from "@/lib/types";
import { scanHazards } from "./hazards";

const STOP = new Set("the a an and or of to in on at is are was were be been with for from by near there here this that it its as has have had not no but very please help someone people person".split(" "));
export const tokens = (s: string) => new Set(s.toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, " ").split(/\s+/).filter((w) => w.length > 2 && !STOP.has(w)));

export interface SimilarCase {
  incident: Incident; score: number; why: string[]; resolveMin: number | null; firstResponseMin: number | null;
  units: ResourceType[]; notes: string[];
}

/**
 * AI Case Recall: finds resolved incidents most like this one and shows how they were handled —
 * which unit types went, how fast it was closed, and what responders wrote. Decision support only.
 */
export function similarCases(inc: Incident, all: Incident[], assignments: Assignment[], resources: Resource[], limit = 3): SimilarCase[] {
  const mine = tokens(`${inc.description} ${inc.aiSummary}`);
  const myHz = new Set(scanHazards(inc.description).map((h) => h.key));
  const byRes = new Map(resources.map((r) => [r.id, r]));
  const out: SimilarCase[] = [];
  for (const o of all) {
    if (o.id === inc.id || o.status !== "resolved" || !o.resolvedAt) continue;
    const why: string[] = []; let score = 0;
    if (o.category === inc.category) { score += 0.4; why.push("same category"); }
    const t = tokens(`${o.description} ${o.aiSummary}`); const shared = [...mine].filter((w) => t.has(w));
    const jac = shared.length / Math.max(1, new Set([...mine, ...t]).size); score += Math.min(0.35, jac * 1.4);
    if (shared.length) why.push(`mentions ${shared.slice(0, 3).join(", ")}`);
    const hz = scanHazards(o.description).filter((h) => myHz.has(h.key)); if (hz.length) { score += 0.15; why.push(`${hz[0].label.toLowerCase()} hazard`); }
    if (o.locality && o.locality === inc.locality) { score += 0.1; why.push(`also in ${o.locality}`); }
    if (score < 0.45) continue;
    const as = assignments.filter((a) => a.incidentId === o.id);
    const units = [...new Set(as.map((a) => byRes.get(a.resourceId)?.type).filter(Boolean) as ResourceType[])];
    const mins = (a?: string) => (a ? Math.round((+new Date(a) - +new Date(o.createdAt)) / 60000) : null);
    out.push({ incident: o, score: Math.min(1, score), why, resolveMin: mins(o.resolvedAt), firstResponseMin: mins(o.firstResponseAt), units, notes: as.map((a) => a.completionNote).filter(Boolean) as string[] });
  }
  return out.sort((a, b) => b.score - a.score).slice(0, limit);
}

/** Privacy & clarity check for a public advisory before it is published. */
export function lintAdvisory(text: string): { level: "block" | "warn"; msg: string }[] {
  const t = text.trim(); const out: { level: "block" | "warn"; msg: string }[] = [];
  if (/(\+?\d[\d\s-]{8,}\d)/.test(t)) out.push({ level: "block", msg: "Looks like it contains a phone number — remove personal contact details." });
  if (/[\w.+-]+@[\w-]+\.[\w.]+/.test(t)) out.push({ level: "block", msg: "Contains an email address — remove it." });
  if (/\b(house|flat|apt|apartment|door|plot)\s*(no\.?|number|#)?\s*\d+/i.test(t)) out.push({ level: "block", msg: "Mentions a house/flat number — publish the area only, never an address." });
  if (/\b(Mr|Mrs|Ms|Dr|Shri|Smt)\.?\s+[A-Z][a-z]+/.test(t)) out.push({ level: "block", msg: "Names a person — advisories must not identify anyone." });
  if (/\b(dead|died|death|killed|bodies|casualt)/i.test(t)) out.push({ level: "warn", msg: "Mentions deaths — only publish confirmed, official figures." });
  if (!/\b(avoid|move|stay|keep|call|follow|do not|don't|use|evacuate|boil|shelter|wait)\b/i.test(t)) out.push({ level: "warn", msg: "No clear action for the public — tell people what to do (e.g. “avoid the area”, “move to higher floors”)." });
  if (t.length > 260) out.push({ level: "warn", msg: "Long advisories get skimmed — aim for under 260 characters." });
  if (/!{2,}|\b[A-Z]{6,}\b/.test(t)) out.push({ level: "warn", msg: "Shouting (CAPS / !!) can cause panic — keep a calm tone." });
  return out;
}

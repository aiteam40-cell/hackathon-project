import { haversineM } from "../geo";
import type { Category, Incident, Settings } from "../types";
import { CATEGORIES } from "../constants";

const STOP = new Set(["the","a","an","and","or","of","at","in","on","to","is","are","was","were","near","by","with","from","for","it","this","that","has","have","been","there","some","very","few","around","outside","inside","into"]);
const stem = (w: string) => w.slice(0, 4);

function tokens(s: string): Map<string, string> {
  const m = new Map<string, string>();
  for (const w of s.toLowerCase().replace(/[^\p{L}\p{M}\p{N}\s]/gu, " ").split(/\s+/)) { // any script, not just English
    if (w.length < 3 || STOP.has(w)) continue;
    if (!m.has(stem(w))) m.set(stem(w), w);
  }
  return m;
}

export function textSimilarity(a: string, b: string): { score: number; shared: string[] } {
  const ta = tokens(a);
  const tb = tokens(b);
  const shared: string[] = [];
  for (const [k, w] of ta) if (tb.has(k)) shared.push(w);
  const inter = shared.length;
  const union = ta.size + tb.size - inter;
  if (!union || !ta.size || !tb.size) return { score: 0, shared };
  const jac = inter / union;
  const overlap = inter / Math.min(ta.size, tb.size);
  return { score: 0.5 * jac + 0.5 * overlap, shared };
}

/** Reporters describe the same scene differently: a crash is often reported as a medical emergency. */
const RELATED: Category[][] = [["accident", "medical"], ["fire", "disaster"], ["flood", "disaster"]];
const related = (a: Category, b: Category) => RELATED.some((g) => g.includes(a) && g.includes(b));

export interface DupCandidate { otherId: string; score: number; distanceM: number; timeDiffMin: number; matches: string[] }

export function findDuplicates(c: Pick<Incident, "id" | "category" | "description" | "locality" | "lat" | "lng" | "createdAt">, existing: Incident[], s: Settings): DupCandidate[] {
  const out: DupCandidate[] = [];
  for (const o of existing) {
    if (o.id === c.id || o.status === "merged") continue;
    if (o.category !== c.category && !related(o.category, c.category)) continue;
    const distanceM = haversineM(c.lat, c.lng, o.lat, o.lng);
    if (distanceM > s.duplicateRadiusM) continue;
    const timeDiffMin = Math.abs(new Date(c.createdAt).getTime() - new Date(o.createdAt).getTime()) / 60000;
    if (timeDiffMin > s.duplicateWindowMin) continue;
    const text = textSimilarity(c.description, o.description);
    const la = tokens(c.locality);
    const lb = tokens(o.locality);
    let sharedLoc = 0;
    for (const k of la.keys()) if (lb.has(k)) sharedLoc++;
    const locScore = sharedLoc && la.size && lb.size ? Math.min(1, sharedLoc / Math.min(la.size, lb.size)) : 0;
    const score = 0.35 * (1 - distanceM / s.duplicateRadiusM) + 0.25 * (1 - timeDiffMin / s.duplicateWindowMin) + 0.25 * text.score + 0.15 * locScore;
    if (!Number.isFinite(score) || score < s.duplicateThreshold) continue;
    const matches = [
      c.category === o.category ? `Same category: ${CATEGORIES[c.category].label}` : `Related categories: ${CATEGORIES[c.category].label} / ${CATEGORIES[o.category].label}`,
      `${Math.round(distanceM)} m apart`,
      `Reported ${Math.round(timeDiffMin)} min apart`,
    ];
    if (text.shared.length) matches.push(`Shared terms: ${text.shared.slice(0, 4).join(", ")}`);
    if (locScore > 0) matches.push("Same locality / landmark");
    out.push({ otherId: o.id, score: Math.round(score * 100) / 100, distanceM: Math.round(distanceM), timeDiffMin: Math.round(timeDiffMin), matches });
  }
  return out.sort((a, b) => b.score - a.score).slice(0, 3);
}

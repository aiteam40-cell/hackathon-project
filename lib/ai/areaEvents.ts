import { haversineM } from "../geo";
import { nearestArea } from "../areas";
import { textSimilarity } from "./duplicates";
import type { AreaCluster, Category, Incident } from "../types";

/**
 * Area-wide event detection ("many people in one area are facing the same problem").
 *
 * Deliberately conservative and explainable — it only *proposes*; a coordinator must confirm:
 *  • at least MIN_INCIDENTS separate active incidents of the same (or closely related) type,
 *  • from at least MIN_SOURCES distinct reporters (hashed connection fingerprint, never the raw address),
 *  • every report within RADIUS_M of another report in the group and within WINDOW_MIN of each other.
 * Confidence combines how many independent sources there are, how tight the area and time window are,
 * how much the descriptions agree, and whether coordinators have verified (or disputed) any of the reports.
 * Each proposal carries its evidence *and* its caveats so nobody acts on a pattern without proof.
 */
export const AREA_RULES = { RADIUS_M: 1500, WINDOW_MIN: 180, MIN_INCIDENTS: 3, MIN_SOURCES: 3 } as const;

// Types that describe one shared, area-level situation (a crash or a missing child is usually not "area-wide").
const FAMILY: Partial<Record<Category, string>> = { flood: "water", disaster: "structural", fire: "fire", other: "hazard", medical: "health", crime: "safety" };
const FAMILY_LABEL: Record<string, string> = { water: "flooding", structural: "storm or structural damage", fire: "fire and smoke", hazard: "a local hazard (gas, power, utilities)", health: "a health problem affecting many people", safety: "a safety threat" };

export function detectAreaClusters(incidents: Incident[], nowMs = Date.now()): AreaCluster[] {
  const { RADIUS_M, WINDOW_MIN, MIN_INCIDENTS, MIN_SOURCES } = AREA_RULES;
  const live = incidents.filter((i) => !["resolved", "merged"].includes(i.status) && FAMILY[i.category] && nowMs - +new Date(i.createdAt) < 12 * 3600_000);
  const mergedCount = (id: string) => incidents.filter((x) => x.mergedInto === id).length;
  const out: AreaCluster[] = [];

  for (const fam of new Set(live.map((i) => FAMILY[i.category]!))) {
    const pool = live.filter((i) => FAMILY[i.category] === fam);
    const near = (a: Incident, b: Incident) => haversineM(a.lat, a.lng, b.lat, b.lng) <= RADIUS_M && Math.abs(+new Date(a.createdAt) - +new Date(b.createdAt)) <= WINDOW_MIN * 60_000;
    // Density-based grouping (DBSCAN-style): grow a group from any report with enough close neighbours.
    const seen = new Set<string>();
    for (const seed of pool) {
      if (seen.has(seed.id)) continue;
      if (pool.filter((o) => near(seed, o)).length < MIN_INCIDENTS) continue;
      const group: Incident[] = []; const queue = [seed]; seen.add(seed.id);
      while (queue.length) {
        const cur = queue.shift()!; group.push(cur);
        const nb = pool.filter((o) => near(cur, o));
        if (nb.length >= MIN_INCIDENTS) for (const o of nb) if (!seen.has(o.id)) { seen.add(o.id); queue.push(o); }
      }
      const c = describe(group, fam, mergedCount);
      if (c.incidentIds.length >= MIN_INCIDENTS && c.sources >= MIN_SOURCES) out.push(c);
    }
  }
  return out.sort((a, b) => b.confidence - a.confidence);
}

function describe(group: Incident[], fam: string, mergedCount: (id: string) => number): AreaCluster {
  const { RADIUS_M, WINDOW_MIN } = AREA_RULES;
  const lat = group.reduce((s, i) => s + i.lat, 0) / group.length, lng = group.reduce((s, i) => s + i.lng, 0) / group.length;
  const dists = group.map((i) => haversineM(lat, lng, i.lat, i.lng));
  const radiusM = Math.max(250, Math.round(Math.max(...dists) + 150));
  const times = group.map((i) => +new Date(i.createdAt)).sort((a, b) => a - b);
  const spanMin = Math.round((times[times.length - 1] - times[0]) / 60000);
  const sources = new Set(group.map((i) => i.sourceHash ?? i.id)).size;
  const reports = group.length + group.reduce((s, i) => s + mergedCount(i.id), 0);
  const verified = group.filter((i) => i.verification === "verified").length;
  const disputed = group.filter((i) => i.verification === "disputed").length;
  const affected = group.reduce((s, i) => s + i.affected, 0);

  // How much the descriptions agree (average pairwise similarity) and which words they share.
  let simSum = 0, pairs = 0; const termCount = new Map<string, number>();
  for (let a = 0; a < group.length; a++) for (let b = a + 1; b < group.length; b++) {
    const t = textSimilarity(group[a].description, group[b].description); simSum += t.score; pairs++;
    for (const w of t.shared) termCount.set(w, (termCount.get(w) ?? 0) + 1);
  }
  const textAgree = pairs ? simSum / pairs : 0;
  const shared = [...termCount.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([w]) => w);

  const f = {
    sources: Math.min(1, (sources - 2) / 4),                      // 3 sources → 0.25, 6+ → 1
    compact: Math.max(0, 1 - (dists.reduce((s, d) => s + d, 0) / dists.length) / RADIUS_M),
    time: Math.max(0, 1 - spanMin / WINDOW_MIN),
    text: Math.min(1, textAgree * 2.5),
    verified: verified / group.length,
  };
  const confidence = Math.max(0.05, Math.min(0.97, 0.34 * f.sources + 0.18 * f.compact + 0.14 * f.time + 0.16 * f.text + 0.18 * f.verified + 0.12 - 0.3 * (disputed / group.length)));
  const level = confidence >= 0.7 ? "strong" : confidence >= 0.5 ? "likely" : "emerging";

  const cats = [...new Set(group.map((i) => i.category))];
  const area = nearestArea(lat, lng);
  const km = (m: number) => (m < 1000 ? `${Math.round(m / 10) * 10} m` : `${(m / 1000).toFixed(1)} km`);
  const evidence = [
    `${group.length} separate incidents${reports > group.length ? ` (${reports} reports incl. duplicates)` : ""} from ${sources} different reporters`,
    `All within ${km(radiusM)} of each other${area ? ` around ${area}` : ""}`,
    `Reported over ${spanMin} min`,
    shared.length ? `Descriptions agree on: ${shared.join(", ")}` : "Descriptions use different words (agreement is low)",
    `${affected} people reported affected in total`,
  ];
  if (verified) evidence.push(`${verified} of the reports already verified by a coordinator`);
  const caveats: string[] = [];
  if (!verified) caveats.push("None of these reports has been verified by a person yet");
  if (sources < group.length) caveats.push(`${group.length - sources} report(s) came from the same connection as another — counted once`);
  if (disputed) caveats.push(`${disputed} report(s) were marked disputed`);
  if (textAgree < 0.15) caveats.push("Reports describe the situation differently — check they really are the same problem");
  if (cats.length > 1) caveats.push(`Mixed types reported: ${cats.join(", ")}`);

  const ids = group.map((i) => i.id).sort();
  return {
    key: `${fam}:${ids[0]}`, family: fam, label: FAMILY_LABEL[fam], category: mode(group.map((i) => i.category)), categories: cats,
    incidentIds: ids, center: { lat, lng }, radiusM, spanMin, firstAt: new Date(times[0]).toISOString(), lastAt: new Date(times[times.length - 1]).toISOString(),
    reports, sources, verified, disputed, affected, sharedTerms: shared, factors: f, confidence: Math.round(confidence * 100) / 100, level, areaName: area ?? "this area",
    evidence, caveats,
    reasoning: `${group.length} independent reports from ${sources} reporters describe ${FAMILY_LABEL[fam]} within ${km(radiusM)}${area ? ` of ${area}` : ""} in ${spanMin} minutes. This may be one area-wide situation affecting everyone there — a coordinator must review the evidence before treating it that way.`,
  };
}

const mode = <T,>(xs: T[]): T => { const m = new Map<T, number>(); for (const x of xs) m.set(x, (m.get(x) ?? 0) + 1); return [...m.entries()].sort((a, b) => b[1] - a[1])[0][0]; };

/** Share of a confirmed/dismissed event's incidents that a fresh cluster contains (used to match decisions to clusters). */
export const overlap = (eventIds: string[], clusterIds: string[]) => (eventIds.length ? eventIds.filter((x) => clusterIds.includes(x)).length / eventIds.length : 0);

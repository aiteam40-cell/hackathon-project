import { haversineM, etaMinutes } from "../geo";
import { RESOURCE_TYPES } from "../constants";
import type { Category, Incident, RecommendedResource, Resource, ResourceType } from "../types";

const FIT: Record<Category, Partial<Record<ResourceType, number>>> = {
  medical: { ambulance: 1, medical_volunteer: 0.8, rescue: 0.2 },
  fire: { fire: 1, ambulance: 0.5, rescue: 0.5 },
  accident: { ambulance: 1, police: 0.7, rescue: 0.6, fire: 0.4 },
  flood: { rescue: 1, relief: 0.8, ambulance: 0.3 },
  disaster: { relief: 1, rescue: 0.9, fire: 0.4 },
  crime: { police: 1, ambulance: 0.3 },
  missing: { police: 0.9, rescue: 0.7, medical_volunteer: 0.3 },
  other: { relief: 0.6, police: 0.5, rescue: 0.5, fire: 0.4 },
};

const CAP_HINTS: { re: RegExp; caps: string[]; why: string }[] = [
  { re: /trapped|stuck inside|collapse/i, caps: ["Extrication", "Rescue Cutter", "Ladder", "Search & Rescue"], why: "people may be trapped" },
  { re: /water|flood|submerged|drown/i, caps: ["Water Rescue"], why: "water hazard" },
  { re: /chemical|gas/i, caps: ["HazMat"], why: "chemical/gas hazard" },
  { re: /unresponsive|cpr|cardiac|heart|not breathing|collapsed/i, caps: ["Defibrillator", "ALS"], why: "cardiac/life-support need" },
  { re: /labou?r|pregnan/i, caps: ["ALS", "Oxygen"], why: "obstetric emergency" },
  { re: /traffic|junction|highway|flyover|collision/i, caps: ["Traffic Control", "Extrication"], why: "road incident" },
];

export function recommendResources(incident: Incident, resources: Resource[], limit = 6): RecommendedResource[] {
  const out: RecommendedResource[] = [];
  for (const r of resources) {
    if (r.status !== "available") continue;
    const fit = FIT[incident.category][r.type];
    if (!fit) continue;
    const distanceKm = haversineM(incident.lat, incident.lng, r.lat, r.lng) / 1000;
    const proximity = Math.exp(-distanceKm / 6);
    const reasons: string[] = [`${RESOURCE_TYPES[r.type].label} fits ${incident.category} incidents (${Math.round(fit * 100)}%)`, `${distanceKm.toFixed(1)} km away`];
    let capScore = 0;
    for (const h of CAP_HINTS) {
      if (!h.re.test(incident.description)) continue;
      const hit = r.capabilities.filter((c) => h.caps.includes(c));
      if (hit.length) { capScore = Math.min(1, capScore + 0.5); reasons.push(`Has ${hit.join(", ")} — ${h.why}`); }
    }
    const score = Math.round((0.5 * fit + 0.35 * proximity + 0.15 * capScore) * 100) / 100;
    out.push({ resource: r, score, distanceKm: Math.round(distanceKm * 10) / 10, etaMin: etaMinutes(distanceKm), reasons });
  }
  return out.sort((a, b) => b.score - a.score).slice(0, limit);
}

// ───────── Volunteer recommendations (decision support; a dispatcher must still make the offer) ─────────
import type { Volunteer } from "../types";

const CAT_SKILLS: Record<Category, string[]> = {
  medical: ["First Aid", "CPR / BLS"], fire: ["Firefighting Support", "Search & Rescue", "First Aid"], accident: ["First Aid", "Crowd Management"],
  flood: ["Water Rescue", "Search & Rescue", "Logistics"], disaster: ["Logistics", "Search & Rescue", "Crowd Management"], crime: [], missing: ["Search & Rescue", "Crowd Management"], other: ["Logistics", "First Aid"],
};

export interface RecommendedVolunteer { volunteer: Volunteer; score: number; distanceKm: number; matched: string[]; risk: "standard" | "high"; reasons: string[] }

export function volunteersAllowed(incident: Incident): { ok: boolean; reason?: string } {
  if (incident.category === "crime") return { ok: false, reason: "Safety-threat incidents are handled by authorised safety teams only — volunteers are not offered these tasks." };
  return { ok: true };
}

export function recommendVolunteers(incident: Incident, volunteers: Volunteer[], limit = 6): RecommendedVolunteer[] {
  if (!volunteersAllowed(incident).ok) return [];
  const wanted = CAT_SKILLS[incident.category];
  const risk: "standard" | "high" = incident.category === "fire" && (incident.priority === "P0" || incident.priority === "P1") ? "high" : "standard";
  const out: RecommendedVolunteer[] = [];
  for (const v of volunteers) {
    if (v.availability !== "available") continue;
    if (risk === "high" && !(v.verified && v.certifications.length)) continue; // restricted tasks: verified + certified only
    const matched = v.skills.filter((s) => wanted.includes(s));
    if (!matched.length) continue;
    const distanceKm = haversineM(incident.lat, incident.lng, v.lat, v.lng) / 1000; // v.lat/lng are already area-level (~1 km) for privacy
    const skill = matched.length / wanted.length;
    const score = Math.round((0.5 * skill + 0.3 * Math.exp(-distanceKm / 8) + 0.15 * (v.verified ? 1 : 0) + 0.05 * Math.min(1, v.certifications.length / 2)) * 100) / 100;
    const reasons = [`Skills match: ${matched.join(", ")}`, `~${distanceKm.toFixed(0)} km away (area-level location)`, v.verified ? "Verified volunteer" : "Not yet verified — standard tasks only"];
    if (v.certifications.length) reasons.push(`Certified: ${v.certifications.join(", ")}`);
    out.push({ volunteer: v, score, distanceKm: Math.round(distanceKm * 10) / 10, matched, risk, reasons });
  }
  return out.sort((a, b) => b.score - a.score).slice(0, limit);
}

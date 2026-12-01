import { randomUUID } from "node:crypto";
import { classifyRules } from "../ai/rules";
import { findDuplicates } from "../ai/duplicates";
import { haversineM } from "../geo";
import type {
  Assignment, AssignmentStatus, Attachment, AuditLog, Category, DuplicatePair, Incident, IncidentNote, IncidentStatus, Notification,
  Priority, Resource, ResourceType, Settings, TimelineEvent, UserProfile, Volunteer, VolunteerAssignment, AreaEvent, Message } from "../types";

export interface Db {
  incidents: Incident[];
  duplicates: DuplicatePair[];
  resources: Resource[];
  assignments: Assignment[];
  volunteers: Volunteer[];
  volunteerAssignments: VolunteerAssignment[];
  notifications: Notification[];
  timeline: TimelineEvent[];
  notes: IncidentNote[];
  attachments: Attachment[];
  audit: AuditLog[];
  users: UserProfile[];
  settings: Settings;
  areaEvents: AreaEvent[];
  messages: Message[];
  version: number;
  nextRef: number;
  lastSim: number;
}

const LOC: Record<string, [number, number]> = {
  Koramangala: [12.9352, 77.6245], Indiranagar: [12.9784, 77.6408], Whitefield: [12.9698, 77.75], "Electronic City": [12.8452, 77.6602],
  Jayanagar: [12.9308, 77.5838], Malleshwaram: [13.0035, 77.5643], Hebbal: [13.0358, 77.597], Yelahanka: [13.1007, 77.5963],
  Banashankari: [12.9255, 77.5468], "HSR Layout": [12.9116, 77.6474], Marathahalli: [12.9591, 77.6974], "Silk Board": [12.9177, 77.6233],
  "KR Puram": [13.0074, 77.696], Majestic: [12.9767, 77.5713], Bellandur: [12.9304, 77.6784], Peenya: [13.0285, 77.5197],
  Rajajinagar: [12.9916, 77.553], Yeshwanthpur: [13.0285, 77.5409], "JP Nagar": [12.9063, 77.5857], Hennur: [13.039, 77.64],
};
const AREAS = Object.keys(LOC);

function rng(seed: number) {
  return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const iso = (ms: number) => new Date(ms).toISOString();
const id = () => randomUUID();

export const defaultSettings: Settings = { aiMode: "auto", autoAnalyze: true, duplicateRadiusM: 1000, duplicateWindowMin: 180, duplicateThreshold: 0.55, autoMergeThreshold: 0.7 };

interface ActiveSeed {
  cat: Category; area: string; off: [number, number]; desc: string; aff: number; sev: 1 | 2 | 3 | 4; ago: number; status: IncidentStatus; addr: string; reporter?: string; contact?: string;
}
const ACTIVE: ActiveSeed[] = [
  { cat: "medical", area: "Koramangala", off: [0.001, 0.002], desc: "Elderly man collapsed outside the metro station and is unresponsive. Bystanders are performing CPR, need ambulance now.", aff: 1, sev: 4, ago: 190, status: "in_progress", addr: "Near Koramangala 80ft Rd metro entrance", reporter: "Divya N", contact: "+91 98xxx 10234" },
  { cat: "fire", area: "Whitefield", off: [0.004, -0.003], desc: "Fire on the 3rd floor of an apartment tower, heavy smoke in the stairwell. Residents trapped on upper floors.", aff: 14, sev: 4, ago: 75, status: "dispatched", addr: "ITPL Main Rd, Whitefield", reporter: "Security desk", contact: "+91 99xxx 55201" },
  { cat: "accident", area: "Hebbal", off: [0.002, 0.001], desc: "Two-wheeler collided with a truck on Hebbal flyover. Rider is injured and lying on the road.", aff: 2, sev: 3, ago: 52, status: "dispatched", addr: "Hebbal flyover, towards airport", reporter: "Anonymous", contact: "" },
  { cat: "flood", area: "Electronic City", off: [0.003, 0.002], desc: "Underpass waterlogged, several cars stuck. Water around 3 feet and rising.", aff: 6, sev: 3, ago: 130, status: "in_progress", addr: "Electronic City Phase 1 underpass", reporter: "R. Kumar", contact: "+91 90xxx 33012" },
  { cat: "accident", area: "Silk Board", off: [0.0005, 0.0004], desc: "Multi-vehicle collision at Silk Board junction, 3 cars involved, injuries reported.", aff: 5, sev: 3, ago: 38, status: "triaged", addr: "Silk Board junction", reporter: "Anonymous", contact: "" },
  { cat: "crime", area: "Indiranagar", off: [0.001, 0.0], desc: "Group of men harassing women near the bars on 100ft Road. Situation is tense.", aff: 3, sev: 2, ago: 95, status: "triaged", addr: "100ft Road, Indiranagar", reporter: "Anonymous", contact: "" },
  { cat: "flood", area: "Bellandur", off: [0.001, 0.001], desc: "Lake overflow is flooding ground-floor homes along Bellandur lake road. Water rising.", aff: 25, sev: 3, ago: 60, status: "triaged", addr: "Bellandur lake road", reporter: "Residents' welfare assoc.", contact: "+91 97xxx 44120" },
  { cat: "missing", area: "Jayanagar", off: [0.0, 0.002], desc: "7-year-old child separated from parents at the 4th Block shopping complex. Wearing a red T-shirt.", aff: 1, sev: 4, ago: 22, status: "reported", addr: "Jayanagar 4th Block complex", reporter: "Parent", contact: "+91 98xxx 77001" },
  { cat: "accident", area: "Silk Board", off: [0.0012, -0.0006], desc: "Car crash near Silk Board flyover, several vehicles involved and people injured.", aff: 4, sev: 3, ago: 24, status: "reported", addr: "Silk Board flyover", reporter: "Passer-by", contact: "+91 99xxx 11890" },
  { cat: "medical", area: "Malleshwaram", off: [0.002, 0.001], desc: "Pregnant woman in labour, no vehicle available. Contractions every 3 minutes.", aff: 1, sev: 3, ago: 15, status: "reported", addr: "Malleshwaram 8th Cross", reporter: "Husband", contact: "+91 91xxx 20077" },
  { cat: "fire", area: "Peenya", off: [0.001, 0.001], desc: "Factory fire with a chemical smell, workers evacuated to the road.", aff: 40, sev: 4, ago: 33, status: "triaged", addr: "Peenya 1st Stage industrial area", reporter: "Plant supervisor", contact: "+91 98xxx 90021" },
  { cat: "disaster", area: "Yelahanka", off: [0.003, -0.002], desc: "Large tree uprooted after the storm, blocking the road, with a power line down.", aff: 0, sev: 2, ago: 110, status: "in_progress", addr: "Yelahanka New Town main road", reporter: "Local resident", contact: "+91 97xxx 88002" },
  { cat: "flood", area: "Bellandur", off: [-0.0022, 0.0031], desc: "Basement of our apartment near Kaikondrahalli is under water, cars submerged and water still coming in.", aff: 30, sev: 3, ago: 38, status: "reported", addr: "Kaikondrahalli, Sarjapur Rd", reporter: "Neha P", contact: "+91 98xxx 55120" },
  { cat: "flood", area: "Bellandur", off: [0.0035, -0.0014], desc: "Elderly couple stranded on the ground floor, water inside the house near Bellandur lake. Water rising.", aff: 2, sev: 4, ago: 21, status: "reported", addr: "Near Bellandur lake, Green Glen Layout" },
  { cat: "flood", area: "Bellandur", off: [0.0018, 0.0012], desc: "Water entering homes near Bellandur lake on Outer Ring Road. About 20 people affected.", aff: 20, sev: 3, ago: 14, status: "reported", addr: "ORR near Bellandur lake", reporter: "Anonymous", contact: "" },
  { cat: "other", area: "HSR Layout", off: [0.001, 0.001], desc: "Strong gas smell reported in apartment complex block C. Residents are outside.", aff: 12, sev: 3, ago: 44, status: "triaged", addr: "HSR Layout sector 2", reporter: "Facility manager", contact: "+91 96xxx 33010" },
  { cat: "medical", area: "Marathahalli", off: [0.001, 0.0], desc: "Food poisoning at a wedding venue, about 10 people vomiting.", aff: 10, sev: 3, ago: 28, status: "triaged", addr: "Marathahalli bridge banquet hall", reporter: "Venue manager", contact: "+91 98xxx 65432" },
  { cat: "fire", area: "Peenya", off: [0.0025, 0.0015], desc: "Smoke and flames from an industrial unit near Peenya 2nd stage, chemical smell in the air.", aff: 30, sev: 4, ago: 9, status: "reported", addr: "Peenya 2nd stage", reporter: "Anonymous", contact: "" },
  { cat: "accident", area: "Majestic", off: [0.0, 0.001], desc: "Bus hit a pedestrian near Majestic bus stand. Person is injured.", aff: 1, sev: 3, ago: 6, status: "reported", addr: "Majestic bus stand exit", reporter: "Anonymous", contact: "" },
  { cat: "other", area: "KR Puram", off: [0.002, 0.001], desc: "Street light pole leaning dangerously near a school gate.", aff: 0, sev: 1, ago: 240, status: "triaged", addr: "KR Puram school road", reporter: "Teacher", contact: "+91 98xxx 12300" },
];

const HIST_TEXT: Record<Category, string[]> = {
  medical: ["Person with chest pain at a bus stop", "Fall injury, elderly woman, conscious", "Seizure reported at a shopping mall", "Cyclist injured after fall near park"],
  fire: ["Kitchen fire in a restaurant, contained by staff", "Short-circuit fire in an electrical shop", "Garbage fire spreading near residential lane"],
  accident: ["Two-wheeler skid on wet road, rider injured", "Car hit divider, driver conscious", "Autorickshaw overturned at junction"],
  flood: ["Waterlogging in the lane after heavy rain", "Drain overflow flooding shops", "Low-lying area waterlogged, residents stranded"],
  disaster: ["Tree fall blocking the road", "Wall collapse after rain, no injuries", "Hoarding blown down by wind"],
  crime: ["Chain snatching reported near market", "Altercation outside a pub, crowd gathering", "Suspicious unattended bag at bus stop"],
  missing: ["Elderly man with dementia missing from home", "Teenager missing since morning", "Child lost in a crowded market"],
  other: ["Gas cylinder leak in a house, resolved", "Power line sparking near a transformer", "Lift stuck with passengers inside"],
};
const CAT_W: [Category, number][] = [["medical", 22], ["accident", 22], ["fire", 12], ["flood", 14], ["disaster", 8], ["crime", 10], ["missing", 5], ["other", 7]];

const RES: { id: string; name: string; type: ResourceType; area: string; off: [number, number]; caps: string[] }[] = [
  { id: "AMB-01", name: "Ambulance A-101", type: "ambulance", area: "Koramangala", off: [0.002, 0.003], caps: ["ALS", "BLS", "Oxygen", "Defibrillator"] },
  { id: "AMB-02", name: "Ambulance A-102", type: "ambulance", area: "Indiranagar", off: [-0.004, 0.002], caps: ["BLS", "Oxygen"] },
  { id: "AMB-03", name: "Ambulance A-103", type: "ambulance", area: "Hebbal", off: [0.006, -0.004], caps: ["ALS", "Oxygen", "Defibrillator"] },
  { id: "AMB-04", name: "Ambulance A-104", type: "ambulance", area: "Jayanagar", off: [0.003, 0.002], caps: ["BLS", "Oxygen"] },
  { id: "AMB-05", name: "Ambulance A-105", type: "ambulance", area: "Malleshwaram", off: [-0.005, 0.004], caps: ["ALS", "Oxygen", "Defibrillator"] },
  { id: "FIRE-01", name: "Fire Unit F-21", type: "fire", area: "Whitefield", off: [-0.01, -0.012], caps: ["Firefighting", "Ladder", "Rescue Cutter"] },
  { id: "FIRE-02", name: "Fire Unit F-22", type: "fire", area: "Peenya", off: [-0.008, 0.01], caps: ["Firefighting", "HazMat", "Ladder"] },
  { id: "FIRE-03", name: "Fire Unit F-23", type: "fire", area: "Majestic", off: [0.004, 0.006], caps: ["Firefighting", "Rescue Cutter"] },
  { id: "RSC-01", name: "Rescue Team R-11", type: "rescue", area: "Electronic City", off: [-0.006, 0.004], caps: ["Water Rescue", "Search & Rescue"] },
  { id: "RSC-02", name: "Rescue Team R-12", type: "rescue", area: "Bellandur", off: [-0.012, -0.01], caps: ["Water Rescue", "Extrication", "Search & Rescue"] },
  { id: "MED-01", name: "Medical Volunteers M-31", type: "medical_volunteer", area: "HSR Layout", off: [0.003, -0.004], caps: ["First Aid", "CPR/BLS", "Triage"] },
  { id: "MED-02", name: "Medical Volunteers M-32", type: "medical_volunteer", area: "Marathahalli", off: [0.01, 0.01], caps: ["First Aid", "Triage"] },
  { id: "REL-01", name: "Relief Team L-41", type: "relief", area: "Yelahanka", off: [-0.004, 0.003], caps: ["Shelter", "Food & Water", "Logistics", "Debris Clearance"] },
  { id: "REL-02", name: "Relief Team L-42", type: "relief", area: "KR Puram", off: [0.006, -0.006], caps: ["Shelter", "Food & Water", "Logistics"] },
  { id: "SAF-01", name: "Safety Team S-51", type: "police", area: "Indiranagar", off: [0.01, -0.01], caps: ["Traffic Control", "Crowd Control", "Investigation"] },
  { id: "SAF-02", name: "Safety Team S-52", type: "police", area: "Silk Board", off: [0.012, 0.01], caps: ["Traffic Control", "Crowd Control"] },
];

const VOL: [string, string[], string[], string, boolean, "available" | "unavailable" | "on_task"][] = [
  ["Ananya Gowda", ["First Aid", "CPR / BLS"], ["Certified First Responder", "BLS Provider"], "Koramangala", true, "available"],
  ["Rohit Menon", ["Water Rescue", "Search & Rescue"], ["Swift Water Rescue", "NDRF Training"], "Bellandur", true, "available"],
  ["Sneha Reddy", ["First Aid", "Counselling"], ["Red Cross Volunteer"], "Indiranagar", true, "on_task"],
  ["Vikram Hegde", ["Logistics", "Driving (Heavy)"], [], "Whitefield", false, "available"],
  ["Pooja Nair", ["First Aid", "Crowd Management"], ["Red Cross Volunteer"], "Jayanagar", true, "available"],
  ["Imran Sheikh", ["Firefighting Support", "Search & Rescue"], ["Fire Safety Certified"], "Peenya", true, "available"],
  ["Lakshmi Prasad", ["Counselling", "Logistics"], [], "Malleshwaram", false, "unavailable"],
  ["Suresh Babu", ["Radio Operations", "Logistics"], [], "Hebbal", true, "available"],
  ["Divya Krishnan", ["First Aid", "CPR / BLS"], ["Nursing Licence", "BLS Provider"], "HSR Layout", true, "available"],
  ["Mohan Raj", ["Crowd Management", "Logistics"], [], "Marathahalli", false, "available"],
  ["Farhana Khan", ["First Aid", "Search & Rescue"], ["Certified First Responder"], "JP Nagar", true, "unavailable"],
  ["Arvind Kamath", ["Water Rescue", "Driving (Heavy)"], ["Swift Water Rescue"], "Electronic City", true, "available"],
  ["Meghana Rao", ["Logistics", "Counselling"], [], "Rajajinagar", false, "available"],
  ["Tarun Joshi", ["Firefighting Support", "First Aid"], ["Fire Safety Certified"], "Yelahanka", true, "available"],
  ["Nisha Thomas", ["First Aid"], [], "Koramangala", false, "available"],
  ["Gautham Shenoy", ["Search & Rescue", "Radio Operations"], ["NDRF Training"], "Whitefield", true, "on_task"],
];

export function buildSeed(): Db {
  const now = Date.now();
  const R = rng(42);
  const pick = <T,>(a: T[]) => a[Math.floor(R() * a.length)];
  const db: Db = {
    incidents: [], duplicates: [], resources: [], assignments: [], volunteers: [], volunteerAssignments: [], notifications: [], timeline: [],
    notes: [], attachments: [], audit: [], users: [], settings: { ...defaultSettings }, areaEvents: [], messages: [], version: 1, nextRef: 1020, lastSim: now,
  };
  const tl = (incidentId: string, type: TimelineEvent["type"], message: string, actor: string, at: number) =>
    db.timeline.push({ id: id(), incidentId, type, message, actor, createdAt: iso(at) });

  // ---------- historical (resolved) incidents for analytics ----------
  let ref = 950;
  const hist: Incident[] = [];
  for (let i = 0; i < 70; i++) {
    const todayBucket = i < 6;
    const created = todayBucket ? now - (150 + R() * 480) * 60000 : now - (1 + R() * 29) * 86400000 - R() * 86400000 * 0.4;
    let r = R() * 100; let cat: Category = "other";
    for (const [c, w] of CAT_W) { if ((r -= w) < 0) { cat = c; break; } }
    const area = pick(AREAS); const [la, ln] = LOC[area];
    const pr: Priority = R() < 0.1 ? "P0" : R() < 0.33 ? "P1" : R() < 0.7 ? "P2" : "P3";
    const respMin = { P0: 4 + R() * 6, P1: 7 + R() * 9, P2: 12 + R() * 15, P3: 20 + R() * 25 }[pr];
    const resMin = respMin + { P0: 60, P1: 45, P2: 35, P3: 25 }[pr] + R() * 120;
    const text = pick(HIST_TEXT[cat]);
    const inc: Incident = {
      id: id(), ref: `RQ-${String(ref++).padStart(4, "0")}`, category: cat, description: text, locality: area, address: `${area} (resolved case)`,
      lat: la + (R() - 0.5) * 0.01, lng: ln + (R() - 0.5) * 0.01, affected: Math.floor(R() * 6), reportedSeverity: pr === "P0" ? 4 : pr === "P1" ? 3 : 2,
      status: "resolved", priority: pr, aiConfidence: 0.7, aiReasoning: "Historical case.", aiFactors: [], aiActions: [], aiSummary: text, aiSource: "rules", aiMissing: [], aiTeams: [], verification: "verified",
      anonymous: true, createdAt: iso(created), updatedAt: iso(created + resMin * 60000), firstResponseAt: iso(created + respMin * 60000), resolvedAt: iso(created + resMin * 60000), demo: true,
    };
    hist.push(inc);
    tl(inc.id, "reported", "Report received", "System", created);
    tl(inc.id, "assignment", "Resource dispatched", "Dispatch Desk", created + respMin * 60000);
    tl(inc.id, "resolved", "Incident resolved", "Dispatch Desk", created + resMin * 60000);
  }
  db.incidents.push(...hist);

  // ---------- resources ----------
  db.resources = RES.map((r) => ({
    id: r.id, name: r.name, type: r.type, status: "available" as const, lat: LOC[r.area][0] + r.off[0], lng: LOC[r.area][1] + r.off[1],
    capabilities: r.caps, lastUpdate: iso(now - Math.floor(R() * 4) * 60000), demo: true,
  }));
  // historical assignments for utilization
  const types: ResourceType[] = ["ambulance", "fire", "rescue", "medical_volunteer", "relief", "police"];
  for (const h of hist) {
    const t: ResourceType = h.category === "fire" ? "fire" : h.category === "flood" ? "rescue" : h.category === "crime" ? "police" : h.category === "disaster" ? "relief" : "ambulance";
    const pool = db.resources.filter((r) => r.type === t);
    const res = pool.length ? pick(pool) : pick(db.resources);
    db.assignments.push({ id: id(), incidentId: h.id, resourceId: res.id, status: "completed", assignedBy: "Arjun Rao", createdAt: h.firstResponseAt!, updatedAt: h.resolvedAt! });
  }
  void types;

  // ---------- active incidents ----------
  const active: Incident[] = ACTIVE.map((a, i) => {
    const created = now - a.ago * 60000;
    const [la, ln] = LOC[a.area];
    const anon = !a.contact && a.reporter === "Anonymous";
    const analysis = classifyRules({ category: a.cat, description: a.desc, affected: a.aff, reportedSeverity: a.sev, locality: a.area, anonymous: anon, hasContact: Boolean(a.contact), hasPhoto: false });
    const inc: Incident = {
      id: id(), ref: `RQ-${db.nextRef + i}`, category: a.cat, description: a.desc, locality: a.area, address: a.addr, lat: la + a.off[0], lng: ln + a.off[1],
      affected: a.aff, reportedSeverity: a.sev, status: a.status, priority: analysis.priority, urgency: analysis.urgency, aiConfidence: analysis.confidence, aiReasoning: analysis.reasoning,
      aiFactors: analysis.factors, aiActions: analysis.actions, aiSummary: analysis.summary, aiSource: "rules", anonymous: anon,
      aiMissing: analysis.missing, aiTeams: analysis.teams, aiSuggestedCategory: analysis.suggestedCategory, reportLang: "en",
      verification: a.status === "reported" ? "unverified" : "verified", verifiedBy: a.status === "reported" ? undefined : "Arjun Rao", verifiedAt: a.status === "reported" ? undefined : iso(created + 4 * 60000),
      reporterName: a.reporter === "Anonymous" ? undefined : a.reporter, reporterContact: a.contact || undefined, createdAt: iso(created), updatedAt: iso(created), demo: true,
    };
    tl(inc.id, "reported", `Report received via public form (${a.reporter === "Anonymous" ? "anonymous" : "named reporter"})`, "Public reporter", created);
    tl(inc.id, "ai", `Rule-based analysis: ${analysis.priority} (${Math.round(analysis.confidence * 100)}% confidence)`, "Sentinel Intelligence", created + 5000);
    if (a.status !== "reported") tl(inc.id, "status", "Status changed to Triaged", "Arjun Rao", created + 4 * 60000);
    return inc;
  });
  db.nextRef += ACTIVE.length;
  db.incidents.push(...active);
  const byRef = (n: number) => active[n - 1020];

  // duplicates among active, in chronological order
  const chron = [...active].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  chron.forEach((inc, idx) => {
    const earlier = chron.slice(0, idx);
    for (const d of findDuplicates(inc, earlier, db.settings)) {
      db.duplicates.push({ id: id(), incidentId: inc.id, otherId: d.otherId, score: d.score, distanceM: d.distanceM, timeDiffMin: d.timeDiffMin, matches: d.matches, status: "pending", createdAt: inc.createdAt });
      const o = db.incidents.find((x) => x.id === d.otherId)!;
      tl(inc.id, "duplicate", `Possible duplicate of ${o.ref} (similarity ${Math.round(d.score * 100)}%) — awaiting human review`, "Sentinel Intelligence", new Date(inc.createdAt).getTime() + 8000);
    }
  });

  // ---------- assignments for active incidents ----------
  const assign = (refNum: number, resId: string, status: AssignmentStatus, agoMin: number) => {
    const inc = byRef(refNum); const r = db.resources.find((x) => x.id === resId)!;
    const at = now - agoMin * 60000;
    db.assignments.push({ id: id(), incidentId: inc.id, resourceId: resId, status, assignedBy: "Arjun Rao", createdAt: iso(at), updatedAt: iso(now - Math.max(1, agoMin - 4) * 60000) });
    r.status = status === "completed" || status === "cancelled" ? "available" : status; r.assignedIncidentId = inc.id; r.lastUpdate = iso(now - 60000);
    inc.firstResponseAt ??= iso(at);
    if (inc.status === "reported" || inc.status === "triaged") inc.status = "dispatched";
    tl(inc.id, "assignment", `${r.name} assigned (${status.replace("_", " ")})`, "Arjun Rao", at);
    tl(inc.id, "status", "Status changed to Dispatched", "Arjun Rao", at + 1000);
    if (status === "on_scene") { r.lat = inc.lat + 0.0003; r.lng = inc.lng + 0.0003; }
  };
  assign(1020, "AMB-01", "on_scene", 170);
  assign(1021, "FIRE-01", "en_route", 60); assign(1021, "AMB-02", "assigned", 58);
  assign(1022, "AMB-03", "en_route", 40);
  assign(1023, "RSC-01", "on_scene", 110);
  assign(1024, "AMB-04", "assigned", 30); assign(1026, "RSC-02", "en_route", 50); assign(1029, "AMB-05", "en_route", 10); assign(1033, "FIRE-03", "assigned", 35); assign(1034, "MED-02", "assigned", 20);
  assign(1031, "REL-01", "on_scene", 90);
  db.incidents.forEach((i) => { if (i.status === "dispatched" && db.assignments.some((a) => a.incidentId === i.id && a.status === "on_scene")) i.status = "in_progress"; });

  // ---------- volunteers ----------
  db.volunteers = VOL.map(([name, skills, certs, area, verified, avail], i) => ({
    id: `vol-${i + 1}`, name, email: `${name.toLowerCase().replace(/[^a-z]+/g, ".")}@example.org`, phone: `+91 9${Math.floor(100000000 + R() * 899999999)}`,
    skills, certifications: certs, serviceArea: area, availability: avail, lat: LOC[area][0] + (R() - 0.5) * 0.01, lng: LOC[area][1] + (R() - 0.5) * 0.01,
    verified, emergencyContact: `Family — +91 9${Math.floor(100000000 + R() * 899999999)}`, createdAt: iso(now - (5 + R() * 90) * 86400000), demo: true,
  }));
  db.volunteers[0].userId = "u-volunteer";

  const vt = (refNum: number, title: string, skill: string, risk: "standard" | "high", status: VolunteerAssignment["status"], vol: number | null, ago: number): VolunteerAssignment => {
    const inc = byRef(refNum);
    return { id: id(), incidentId: inc.id, title, requiredSkill: skill, risk, status, volunteerId: vol ? `vol-${vol}` : undefined, createdAt: iso(now - ago * 60000), updatedAt: iso(now - ago * 30000) };
  };
  db.volunteerAssignments = [
    vt(1023, "Traffic diversion and crowd calming at underpass", "Crowd Management", "standard", "open", null, 100),
    vt(1026, "Door-to-door evacuation assistance for ground-floor homes", "Logistics", "standard", "open", null, 45),
    vt(1034, "First-aid support for affected guests at venue", "First Aid", "standard", "open", null, 20),
    vt(1030, "Perimeter support at chemical fire (trained personnel only)", "Firefighting Support", "high", "open", null, 25),
    vt(1031, "Clear debris and manage pedestrian flow", "Logistics", "standard", "accepted", 3, 80),
    vt(1020, "Post-incident welfare check with bystanders", "Counselling", "standard", "in_progress", 1, 120),
    vt(1022, "Provide first aid until ambulance arrives", "First Aid", "standard", "offered", 1, 30),
  ];
  const done = vt(1022, "Scene support after earlier collision", "First Aid", "standard", "completed", 1, 60 * 30);
  done.completedNote = "Assisted with first aid; patient handed to ambulance crew.";
  db.volunteerAssignments.push(done);

  // ---------- users ----------
  db.users = [
    { id: "u-admin", name: "Meera Iyer", email: "admin@resq.demo", role: "admin", active: true, demo: true },
    { id: "u-dispatch", name: "Arjun Rao", email: "dispatch@resq.demo", role: "dispatcher", active: true, demo: true },
    { id: "u-responder", name: "Kiran Shetty", email: "responder@resq.demo", role: "responder", active: true, resourceId: "AMB-01", demo: true },
    { id: "u-volunteer", name: "Ananya Gowda", email: "volunteer@resq.demo", role: "volunteer", active: true, volunteerId: "vol-1", demo: true },
  ];

  // ---------- notes ----------
  const note = (n: number, body: string, author: string, ago: number) => db.notes.push({ id: id(), incidentId: byRef(n).id, body, author, createdAt: iso(now - ago * 60000) });
  note(1021, "Building security confirms fire alarm active; fire unit ETA ~9 min via ORR.", "Arjun Rao", 55);
  note(1023, "Water level reported dropping slowly. Rescue team on scene assisting stranded motorists.", "Kiran Shetty", 70);
  note(1030, "Plant supervisor says solvent storage is in the north bay. Advise HazMat-capable unit.", "Arjun Rao", 28);

  // ---------- notifications ----------
  const nt = (title: string, body: string, level: Notification["level"], ago: number, n?: number, audience: Notification["audience"] = "ops") =>
    db.notifications.push({ id: id(), audience, title, body, level, incidentId: n ? byRef(n).id : undefined, createdAt: iso(now - ago * 60000), readBy: [] });
  nt("Critical incident reported", "RQ-1035 · Fire at Peenya 2nd stage — P0", "critical", 9, 1035);
  nt("Possible duplicate detected", "RQ-1035 may duplicate RQ-1030 — review required", "warning", 9, 1035);
  nt("Possible duplicate detected", "RQ-1028 may duplicate RQ-1024 — review required", "warning", 24, 1028);
  nt("Possible duplicate detected", "RQ-1032 may duplicate RQ-1026 — review required", "warning", 14, 1032);
  nt("Resource on scene", "Ambulance A-101 is on scene at RQ-1020", "success", 150, 1020);
  nt("Critical incident reported", "RQ-1027 · Missing child at Jayanagar — P1", "warning", 22, 1027);
  nt("New incident reported", "RQ-1036 · Road accident at Majestic", "info", 6, 1036);

  db.audit.push({ id: id(), actor: "System", role: "system", action: "seed", entity: "database", entityId: "demo", detail: "Demo dataset loaded (Bengaluru)", createdAt: iso(now - 6 * 3600000) });
  return db;
}

export { haversineM };

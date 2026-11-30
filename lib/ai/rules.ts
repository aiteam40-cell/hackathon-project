import type { Category, Priority, ResourceType } from "../types";

export interface AnalysisInput {
  category: Category;
  description: string;
  affected: number;
  reportedSeverity: number;
  locality: string;
  anonymous?: boolean;
  hasContact?: boolean;
  hasPhoto?: boolean;
}
export interface Analysis {
  priority: Priority;
  urgency: number; // 1–10
  confidence: number;
  reasoning: string;
  factors: string[];
  actions: string[];
  summary: string;
  source: "claude" | "rules";
  missing: string[];
  teams: ResourceType[];
  suggestedCategory?: { category: Category; reason: string };
}

const BASE: Record<Category, number> = { medical: 24, fire: 26, accident: 20, flood: 18, disaster: 18, crime: 16, missing: 20, other: 6 };
const SEVERITY: Record<number, number> = { 1: 0, 2: 10, 3: 24, 4: 38 };
const LIFE = /unresponsive|not breathing|cardiac|collapsed|trapped|unconscious|severe bleeding|bleeding|drowning|explosion|chemical|gas leak|gas smell|labou?r|child|infant|baby|building collapse|spreading|flames|stuck inside|heart|बेहोश|खून|सांस नहीं|फंस|ಪ್ರಜ್ಞೆ|ರಕ್ತ|ಸಿಕ್ಕಿಬಿದ್ದ|மயக்க|ரத்த|சிக்கி|స్పృహ|రక్త|చిక్కుక|অজ্ঞান|রক্ত|আটকে/i;
const HAZARD = /power line|live wire|injur|hit by|vomiting|fracture|stranded|smoke|leaning|harass|weapon|knife|threat|घायल|टक्कर|धुआ|ಗಾಯ|ಹೊಗೆ|காயம்|புகை|గాయ|పొగ|আহত|ধোঁয়া/i;
const URGENT = /\bnow\b|immediately|rising|worsening|spreading|right now|जल्दी|तुरंत|ಬೇಗ|உடனே|వెంటనే|তাড়াতাড়ি|लवकर/i;
const DOWNGRADE = /\bminor\b|no injur|no one (is )?hurt|nobody hurt|under control/i;

const ACTIONS: Record<Category, string[]> = {
  medical: ["Dispatch nearest ambulance with life-support capability", "Confirm patient condition and consciousness with reporter if contactable", "Alert nearest hospital emergency department"],
  fire: ["Dispatch fire response unit and request ambulance standby", "Confirm whether occupants are trapped", "Advise reporter to stay clear and keep access routes open"],
  accident: ["Dispatch ambulance and request traffic/safety team", "Confirm number of vehicles and injured persons", "Check for duplicate reports from the same junction"],
  flood: ["Dispatch rescue team with water-rescue capability", "Assess number of people needing evacuation", "Plan relief supplies for affected households"],
  disaster: ["Dispatch disaster relief team and clear hazards", "Coordinate with utilities for power/line hazards", "Assess road blockage and detour options"],
  crime: ["Notify authorised safety team for assessment", "Do not send unauthorised volunteers to this incident", "Verify details with reporter if contactable"],
  missing: ["Gather description, last seen location and photo from reporter", "Notify authorised safety team and nearby volunteers (standard-risk search only)", "Review for related reports in the area"],
  other: ["Review report and verify details", "Assign the most suitable nearby resource", "Escalate priority if the situation changes"],
};

const label = (c: Category) => ({ medical: "medical emergency", fire: "fire", accident: "road accident", flood: "flooding", disaster: "natural-disaster hazard", crime: "safety threat", missing: "missing-person case", other: "incident" })[c];

export function classifyRules(input: AnalysisInput): Analysis {
  const factors: string[] = [];
  let score = BASE[input.category];
  factors.push(`Category: ${label(input.category)} (+${BASE[input.category]})`);

  const sev = SEVERITY[input.reportedSeverity] ?? 10;
  score += sev;
  factors.push(`Reporter-indicated severity ${input.reportedSeverity}/4 (+${sev})`);

  const aff = Math.min(16, Math.log2(input.affected + 1) * 3.5);
  if (input.affected > 0) {
    score += aff;
    factors.push(`${input.affected} ${input.affected === 1 ? "person" : "people"} affected (+${Math.round(aff)})`);
  }

  const life = input.description.match(LIFE);
  if (life) {
    const cues = new Set((input.description.match(new RegExp(LIFE.source, "gi")) ?? []).map((m) => m.toLowerCase()));
    const add = 20 + Math.min(2, cues.size - 1) * 5; // several independent danger signs raise urgency further
    score += add; factors.push(`Threat to life indicated: "${[...cues].slice(0, 3).join('", "')}" (+${add})`);
  }
  const hazard = input.description.match(HAZARD);
  if (hazard) { score += life ? 4 : 8; factors.push(`Hazard indicator: "${hazard[0].toLowerCase()}" (+${life ? 4 : 8})`); }
  if (URGENT.test(input.description)) { score += 5; factors.push("Time-sensitive language detected (+5)"); }
  if (DOWNGRADE.test(input.description)) { score -= 8; factors.push("Mitigating language (minor / no injuries / under control) (−8)"); }

  score = Math.max(0, Math.min(100, score));
  const priority: Priority = score >= 78 ? "P0" : score >= 56 ? "P1" : score >= 34 ? "P2" : "P3";
  const urgency = urgencyFromScore(score);
  let confidence = 0.55 + Math.min(0.2, factors.length * 0.04) + (input.description.length > 60 ? 0.06 : 0);
  if (Math.abs(score - 78) < 4 || Math.abs(score - 56) < 4 || Math.abs(score - 34) < 4) confidence -= 0.1;
  confidence = Math.round(Math.max(0.4, Math.min(0.92, confidence)) * 100) / 100;

  const reasoning = `Rule-based scoring gave urgency ${urgency}/10 (${Math.round(score)}/100 → ${priority}). Drivers: ${factors.slice(0, 3).join("; ")}. This is decision support only; a coordinator must confirm priority.`;
  const suggestedCategory = suggestCategory(input);
  const eff = { ...input, category: suggestedCategory?.category ?? input.category }; // questions/teams follow what the text describes
  return {
    priority, urgency, confidence, reasoning, factors,
    actions: ACTIONS[input.category],
    summary: summarize(input),
    source: "rules",
    missing: missingInfo(eff),
    teams: recommendTeams(eff),
    suggestedCategory,
  };
}

/** Maps the 0–100 rule score onto 1–10 inside the same priority bands (P3 1–3, P2 4–5, P1 6–7, P0 8–10). */
export function urgencyFromScore(score: number): number {
  const band = (lo: number, hi: number, uLo: number, uHi: number) => Math.round(uLo + ((Math.min(score, hi) - lo) / (hi - lo)) * (uHi - uLo));
  const u = score >= 78 ? band(78, 100, 8, 10) : score >= 56 ? band(56, 78, 6, 7) : score >= 34 ? band(34, 56, 4, 5) : band(0, 34, 1, 3);
  return Math.max(1, Math.min(10, u));
}

export function summarize(i: AnalysisInput): string {
  const text = i.description.replace(/\s+/g, " ").trim();
  const first = text.length > 140 ? text.slice(0, 137).trimEnd() + "…" : text;
  const where = /^near\s/i.test(i.locality) ? `near ${i.locality.slice(5)}` : `at ${i.locality}`;
  return `${label(i.category)[0].toUpperCase()}${label(i.category).slice(1)} ${where}; ${i.affected || "no"} reported affected. ${first}`;
}


const has = (text: string, re: RegExp) => re.test(text);

/** Follow-up questions a coordinator should ask because the report does not say. */
export function missingInfo(i: AnalysisInput): string[] {
  const d = i.description;
  const q: string[] = [];
  if (i.locality.trim().length < 6) q.push("Location is vague — confirm the exact address or landmark");
  if (d.trim().length < 40) q.push("Description is very short — ask for more detail");
  if (i.affected === 0 && ["medical", "accident", "fire", "flood", "crime"].includes(i.category)) q.push("Number of people affected was not given");
  const by: Partial<Record<Category, [RegExp, string][]>> = {
    fire: [[/trapped|inside|evacuat|everyone out|got out/i, "Is anyone trapped or still inside?"], [/smoke|flame|gas|chemical|electrical|cylinder/i, "What is burning, and are hazardous materials involved?"]],
    medical: [[/breath|conscious|unresponsive|awake|pulse/i, "Is the patient conscious and breathing?"], [/\b\d+\s?(yr|year|y\/o)|child|elderly|infant|baby|man|woman|boy|girl/i, "Approximate age of the patient"]],
    accident: [[/vehicle|car|bike|truck|bus|two-wheeler|auto|lorry|cycle/i, "Which vehicles are involved?"], [/injur|hurt|bleed|unconscious|fracture/i, "Are there injuries, and how many?"]],
    flood: [[/feet|\bft\b|cm|knee|waist|depth|rising|inch/i, "How deep is the water, and is it still rising?"], [/stranded|trapped|elderly|child|children|ground[- ]floor/i, "Are people stranded or vulnerable (elderly, children)?"]],
    missing: [[/\b\d+\s?(yr|year)|\bage\b|years old|child|teen|elderly/i, "Age of the missing person"], [/wearing|shirt|clothes|dress|jacket|saree|kurta/i, "What were they wearing?"], [/last seen|seen at|seen near|left at|separated/i, "Where and when were they last seen?"]],
    crime: [[/armed|weapon|knife|gun/i, "Are any suspects armed?"], [/suspect|men\b|group|person|people|man\b/i, "Description of the people involved"]],
    disaster: [[/road|block|power|building|house|bridge|wire/i, "What is affected — roads, buildings, power lines?"]],
  };
  for (const [re, question] of by[i.category] ?? []) if (!has(d, re)) q.push(question);
  if (i.anonymous === false && i.hasContact === false) q.push("No callback contact provided — consider other ways to verify");
  if (i.hasPhoto === false && i.category !== "missing") q.push("No photo attached");
  return q.slice(0, 6);
}

export function recommendTeams(i: AnalysisInput): ResourceType[] {
  const d = i.description; const t = new Set<ResourceType>();
  const trapped = has(d, /trapped|stuck inside|collapse|extricat/i);
  switch (i.category) {
    case "medical": t.add("ambulance"); if (i.affected >= 3) t.add("medical_volunteer"); break;
    case "fire": t.add("fire"); t.add("ambulance"); if (trapped) t.add("rescue"); break;
    case "accident": t.add("ambulance"); t.add("police"); if (trapped) t.add("rescue"); if (has(d, /fire|smoke|fuel/i)) t.add("fire"); break;
    case "flood": t.add("rescue"); t.add("relief"); if (i.affected >= 10) t.add("ambulance"); break;
    case "disaster": t.add("relief"); t.add("rescue"); if (has(d, /power line|wire|fire/i)) t.add("fire"); break;
    case "crime": t.add("police"); if (has(d, /injur|hurt|bleed|stab|shot/i)) t.add("ambulance"); break;
    case "missing": t.add("police"); t.add("rescue"); break;
    default: if (has(d, /gas|leak|smoke/i)) t.add("fire"); else t.add("relief");
  }
  if (has(d, /chemical|gas leak|gas smell/i)) t.add("fire");
  return [...t];
}

const CAT_HINTS: [Category, RegExp][] = [
  ["fire", /\bfire\b|flame|smoke|burning|blaze/i], ["medical", /unconscious|cardiac|heart attack|seizure|labou?r|not breathing|bleeding|collapsed|choking/i],
  ["accident", /collision|crash|accident|hit by|overturned|skid/i], ["flood", /flood|waterlog|water level|inundat|overflow/i],
  ["crime", /robbery|assault|harass|weapon|knife|theft|snatch|threat/i], ["missing", /missing|lost child|cannot find|can't find|separated from/i],
  ["disaster", /earthquake|landslide|uprooted|cyclone|storm|tree fell|collapse/i],
];
/** Flags when the text points to a different category than the reporter chose. Never changes the category automatically. */
export function suggestCategory(i: AnalysisInput): { category: Category; reason: string } | undefined {
  const own = CAT_HINTS.find(([c]) => c === i.category)?.[1];
  if (own && own.test(i.description)) return undefined;
  const hit = CAT_HINTS.find(([c, re]) => c !== i.category && re.test(i.description));
  if (!hit) return undefined;
  const m = i.description.match(hit[1])![0].toLowerCase();
  return { category: hit[0], reason: `Text mentions "${m}" which usually indicates ${hit[0]}` };
}

/** Words that identify an emergency type in English and major Indian languages (PRD §5 multilingual). Order breaks ties. */
const MULTI_HINTS: [Category, RegExp][] = [
  ["fire", /\bfire\b|flame|smoke|burning|blaze|आग|धुआं|धुआँ|ಬೆಂಕಿ|ಹೊಗೆ|தீ|புகை|మంట|అగ్ని|పొగ|আগুন|ধোঁয়া/i],
  ["accident", /accident|crash|collision|hit by|overturned|skid|दुर्घटना|हादसा|टक्कर|अपघात|ಅಪಘಾತ|ಡಿಕ್ಕಿ|விபத்து|மோதி|ప్రమాదం|ఢీ|দুর্ঘটনা|ধাক্কা/i],
  ["flood", /flood|waterlog|water level|inundat|overflow|बाढ़|बाढ|पानी भर|पूर|ಪ್ರವಾಹ|ನೆರೆ|வெள்ளம்|వరద|বন্যা|জল জমে/i],
  ["medical", /unconscious|cardiac|heart attack|seizure|labou?r|not breathing|breathing|bleeding|collapsed|choking|ambulance|injur|बेहोश|दिल का दौरा|सांस|खून|घायल|एम्बुलेंस|ಪ್ರಜ್ಞೆ|ಹೃದಯ|ಉಸಿರು|ರಕ್ತ|ಗಾಯ|மயக்கம்|மாரடைப்பு|மூச்சு|ரத்தம்|காயம்|స్పృహ|గుండెపోటు|శ్వాస|రక్తం|గాయ|অজ্ঞান|হার্ট|শ্বাস|রক্ত|আহত/i],
  ["crime", /robbery|assault|harass|weapon|knife|theft|snatch|threat|attack|चोरी|लूट|हमला|चाकू|ಕಳ್ಳತನ|ದಾಳಿ|திருட்டு|தாக்குதல்|దొంగతనం|దాడి|চুরি|ছিনতাই|হামলা/i],
  ["missing", /missing|lost child|cannot find|can't find|separated from|लापता|गुम|हरवल|ಕಾಣೆ|காணவில்லை|తప్పిపోయ|নিখোঁজ|হারিয়ে/i],
  ["disaster", /earthquake|landslide|uprooted|cyclone|storm|tree fell|collapse|भूकंप|भूस्खलन|पेड़ गिर|इमारत गिर|ಭೂಕಂಪ|ಭೂಕುಸಿತ|நிலநடுக்கம்|நிலச்சரிவு|భూకంపం|కొండచరియ|ভূমিকম্প|ভূমিধস/i],
];
/** Best-guess emergency type from free text in any supported language; undefined when nothing matches. */
export function inferCategory(text: string): Category | undefined {
  let best: Category | undefined; let bestHits = 0;
  for (const [c, re] of MULTI_HINTS) {
    // Injury words appear in most emergencies, so the event type (crash, fire, flood…) outweighs them.
    const hits = (text.match(new RegExp(re.source, "gi")) ?? []).length * (c === "medical" ? 1 : 2);
    if (hits > bestHits) { best = c; bestHits = hits; }
  }
  return best;
}

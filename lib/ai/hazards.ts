/**
 * AI Hazard Scanner: reads a report (in English or major Indian languages) and flags scene hazards with the
 * protective equipment and first precautions a responder should take. Rule-based and explainable.
 */
export interface Hazard { key: string; label: string; ppe: string[]; advice: string; severity: "high" | "medium" }
const RULES: (Hazard & { re: RegExp })[] = [
  { key: "gas", label: "Gas leak", severity: "high", ppe: ["Gas detector", "No-spark torch"], advice: "No flames, switches or phones near the source. Ventilate and isolate the supply.", re: /gas (leak|smell)|lpg|cylinder|गैस|ಗ್ಯಾಸ್|எரிவாயு|గ్యాస్/i },
  { key: "electric", label: "Live electricity", severity: "high", ppe: ["Insulated gloves", "Rubber boots"], advice: "Treat fallen wires as live. Get the power isolated before touching anyone in contact.", re: /live wire|power line|electric|short.?circuit|transformer|sparking|करंट|बिजली|ವಿದ್ಯುತ್|மின்|విద్యుత్/i },
  { key: "fire", label: "Fire / smoke", severity: "high", ppe: ["Breathing apparatus", "Fire-resistant kit"], advice: "Approach upwind, stay low under smoke, confirm whether anyone is trapped.", re: /fire|flame|smoke|burning|आग|धुआ|ಬೆಂಕಿ|ಹೊಗೆ|தீ|புகை|మంట|పొగ/i },
  { key: "chemical", label: "Chemical / hazmat", severity: "high", ppe: ["Hazmat suit", "Respirator"], advice: "Stage upwind and uphill. Identify the substance before entry.", re: /chemical|toxic|fumes|acid|hazmat|रसायन|ರಾಸಾಯನಿಕ|ரசாயன/i },
  { key: "structure", label: "Structural collapse", severity: "high", ppe: ["Helmet", "Steel-toe boots"], advice: "Don't enter unstable structures; watch for secondary collapse and aftershocks.", re: /(building|wall|roof|bridge|structure|house|ceiling|floor) (has )?(collapse|fell|crack)|collapsed (building|wall|roof|house)|structural|debris|leaning (building|wall|pole|tree)|इमारत|दीवार गिर|ಕಟ್ಟಡ ಕುಸಿ|கட்டிடம் இடிந்|భవనం కూలి/i },
  { key: "water", label: "Flood water", severity: "medium", ppe: ["Life jacket", "Throw line"], advice: "Never walk or drive through moving water; check depth and current first.", re: /flood|water level|waterlog|under water|underwater|submerged|water (is )?(rising|entering|inside)|lake overflow|drown|stranded|बाढ़|पानी भर|ಪ್ರವಾಹ|வெள்ள|వరద/i },
  { key: "violence", label: "Violence / weapon", severity: "high", ppe: ["Police escort", "Stab vest"], advice: "Stage at a distance until police confirm the scene is safe.", re: /weapon|knife|gun|attack|assault|fight|threat|हमला|चाकू|ದಾಳಿ|தாக்கு|దాడి/i },
  { key: "traffic", label: "Live traffic", severity: "medium", ppe: ["High-visibility vest", "Cones / flares"], advice: "Park to shield the scene, switch on beacons, control traffic before working.", re: /highway|flyover|junction|traffic|accident|collision|crash|hit by|टक्कर|दुर्घटना|ಅಪಘಾತ|விபத்து|ప్రమాదం/i },
  { key: "infection", label: "Infection risk", severity: "medium", ppe: ["Gloves", "Mask", "Eye protection"], advice: "Use body-fluid precautions; several people may need assessment.", re: /bleed|blood|vomit|food poisoning|fever|infect|खून|उल्टी|ರಕ್ತ|ரத்த|రక్త/i },
  { key: "crowd", label: "Crowd", severity: "medium", ppe: ["Radio", "Crowd barrier"], advice: "Ask for crowd control and keep an exit route clear.", re: /crowd|stampede|gathering|mob|भीड़|ಜನಸಂದಣಿ|கூட்ட|గుంపు/i },
];
export function scanHazards(text: string): Hazard[] {
  return RULES.filter((r) => r.re.test(text)).map(({ re: _re, ...h }) => h).sort((a, b) => (a.severity === b.severity ? 0 : a.severity === "high" ? -1 : 1));
}

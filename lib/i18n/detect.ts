/** Detects the report language from its script so the reporter never has to choose (PRD §6.1). */
export function detectLang(text: string): string | undefined {
  const t = text.trim();
  if (!t) return undefined;
  const count = (re: RegExp) => (t.match(re) ?? []).length;
  const scripts: [string, number][] = [
    ["deva", count(/[\u0900-\u097F]/g)], ["kn", count(/[\u0C80-\u0CFF]/g)], ["ta", count(/[\u0B80-\u0BFF]/g)],
    ["te", count(/[\u0C00-\u0C7F]/g)], ["bn", count(/[\u0980-\u09FF]/g)], ["en", count(/[A-Za-z]/g)],
  ];
  const [top, n] = scripts.sort((a, b) => b[1] - a[1])[0];
  if (!n) return undefined;
  if (top === "deva") return /आहे|नाही|झाला|झाली|आम्ही|लवकर|पाणी/.test(t) ? "mr" : "hi"; // Marathi and Hindi share Devanagari
  return top;
}

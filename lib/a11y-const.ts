/** Accessibility preferences shared by server (initial render) and client. Stored in a cookie so the first paint is already correct. */
export const A11Y_COOKIE = "resq_a11y";
export type TextSize = "md" | "lg" | "xl";
export interface A11yPrefs { text: TextSize; contrast: boolean; motion: boolean /* true = reduce */ }
export const DEFAULT_A11Y: A11yPrefs = { text: "md", contrast: false, motion: false };

export function parseA11y(v?: string): A11yPrefs {
  const p = { ...DEFAULT_A11Y };
  for (const part of (v ?? "").split(".")) {
    if (part === "lg" || part === "xl") p.text = part;
    if (part === "hc") p.contrast = true;
    if (part === "rm") p.motion = true;
  }
  return p;
}
export const serializeA11y = (p: A11yPrefs) => [p.text !== "md" ? p.text : "", p.contrast ? "hc" : "", p.motion ? "rm" : ""].filter(Boolean).join(".");

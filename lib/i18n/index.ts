import { en, type Key } from "./en";
import { hi } from "./hi";
import { kn } from "./kn";
import { ta } from "./ta";
import { te } from "./te";
import { mr } from "./mr";
import { bn } from "./bn";

export type Lang = "en" | "hi" | "kn" | "ta" | "te" | "mr" | "bn";
export const LANGS: { code: Lang; label: string; english: string }[] = [
  { code: "en", label: "English", english: "English" }, { code: "hi", label: "हिन्दी", english: "Hindi" }, { code: "kn", label: "ಕನ್ನಡ", english: "Kannada" },
  { code: "ta", label: "தமிழ்", english: "Tamil" }, { code: "te", label: "తెలుగు", english: "Telugu" },
  { code: "mr", label: "मराठी", english: "Marathi" }, { code: "bn", label: "বাংলা", english: "Bengali" },
];
export const LANG_COOKIE = "resq_lang";
const DICTS: Record<Lang, Partial<Record<Key, string>>> = { en, hi, kn, ta, te, mr, bn };
/** BCP-47 tags for browser speech recognition (Indian-English for "en"). */
export const SPEECH_LANG: Record<Lang, string> = { en: "en-IN", hi: "hi-IN", kn: "kn-IN", ta: "ta-IN", te: "te-IN", mr: "mr-IN", bn: "bn-IN" };

export const isLang = (v: unknown): v is Lang => typeof v === "string" && v in DICTS;
export function translate(lang: Lang, key: Key): string { return DICTS[lang][key] ?? en[key]; }
export type { Key };

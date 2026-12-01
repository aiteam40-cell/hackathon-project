"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { MotionConfig } from "motion/react";
import { A11Y_COOKIE, serializeA11y, type A11yPrefs } from "./a11y-const";

const Ctx = createContext<{ prefs: A11yPrefs; update: (p: Partial<A11yPrefs>) => void }>({ prefs: { text: "md", contrast: false, motion: false }, update: () => {} });
export const useA11y = () => useContext(Ctx);

/** True when the user asked for less motion, either in the OS or in Sentinel's own accessibility menu. */
export function prefersReducedMotion(): boolean {
  if (typeof window === "undefined") return false;
  return document.documentElement.dataset.motion === "reduce" || matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function A11yProvider({ initial, children }: { initial: A11yPrefs; children: React.ReactNode }) {
  const [prefs, setPrefs] = useState(initial);
  useEffect(() => {
    const d = document.documentElement.dataset;
    d.text = prefs.text; d.contrast = prefs.contrast ? "high" : "normal"; d.motion = prefs.motion ? "reduce" : "normal";
  }, [prefs]);
  const update = useCallback((p: Partial<A11yPrefs>) => setPrefs((cur) => {
    const next = { ...cur, ...p };
    document.cookie = `${A11Y_COOKIE}=${serializeA11y(next)}; path=/; max-age=31536000; samesite=lax`;
    if (p.motion !== undefined) window.dispatchEvent(new Event("resq:motion")); // canvas/scroll effects listen for this
    return next;
  }), []);
  const value = useMemo(() => ({ prefs, update }), [prefs, update]);
  return <Ctx.Provider value={value}><MotionConfig reducedMotion={prefs.motion ? "always" : "user"}>{children}</MotionConfig></Ctx.Provider>;
}

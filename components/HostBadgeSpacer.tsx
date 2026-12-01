"use client";
import { useEffect } from "react";

/**
 * Some free hosting plans (e.g. Netlify) overlay a small "Powered by" badge in the bottom-right corner.
 * We keep the badge (it's the host's attribution) but measure it and expose its height as --host-badge,
 * so Sentinel's fixed bottom bars sit above it and nothing important is covered.
 */
export function HostBadgeSpacer() {
  useEffect(() => {
    const root = document.documentElement;
    const update = () => {
      const b = document.getElementById("nl-badge-frame");
      const h = b && getComputedStyle(b).display !== "none" ? Math.round(b.getBoundingClientRect().height) : 0;
      root.style.setProperty("--host-badge", `${h}px`);
    };
    update();
    const mo = new MutationObserver(update);
    mo.observe(document.body, { childList: true });
    window.addEventListener("resize", update);
    return () => { mo.disconnect(); window.removeEventListener("resize", update); };
  }, []);
  return null;
}

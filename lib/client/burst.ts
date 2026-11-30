"use client";
import { prefersReducedMotion } from "@/lib/a11y";

/**
 * Celebratory particle burst ("explosion") from a point — used only for non-critical, positive actions
 * (task completed, incident resolved, order delivered). Skipped entirely when reduced motion is on.
 */
export function burst(origin: { x: number; y: number } | HTMLElement | null, colors = ["#25C995", "#4389FF", "#FFB547", "#FF6B81", "#A78BFA"]) {
  if (typeof window === "undefined" || prefersReducedMotion() || !origin) return;
  const p = origin instanceof HTMLElement ? (() => { const r = origin.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; })() : origin;
  const c = document.createElement("canvas");
  const dpr = Math.min(2, devicePixelRatio || 1);
  c.width = innerWidth * dpr; c.height = innerHeight * dpr;
  c.style.cssText = "position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:2147483000";
  c.setAttribute("aria-hidden", "true");
  document.body.appendChild(c);
  const ctx = c.getContext("2d")!; ctx.scale(dpr, dpr);
  const parts = Array.from({ length: 46 }, (_, i) => {
    const a = (i / 46) * Math.PI * 2 + Math.random() * 0.3, v = 3 + Math.random() * 5.5;
    return { x: p.x, y: p.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 2, r: 2 + Math.random() * 3, col: colors[i % colors.length], rot: Math.random() * 6, sq: Math.random() > 0.5 };
  });
  const t0 = performance.now();
  const frame = (t: number) => {
    const k = (t - t0) / 900;
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    for (const q of parts) {
      q.vx *= 0.96; q.vy = q.vy * 0.96 + 0.22; q.x += q.vx; q.y += q.vy; q.rot += 0.2;
      ctx.globalAlpha = Math.max(0, 1 - k); ctx.fillStyle = q.col;
      ctx.save(); ctx.translate(q.x, q.y); ctx.rotate(q.rot);
      if (q.sq) ctx.fillRect(-q.r, -q.r / 2, q.r * 2, q.r); else { ctx.beginPath(); ctx.arc(0, 0, q.r, 0, Math.PI * 2); ctx.fill(); }
      ctx.restore();
    }
    if (k < 1) requestAnimationFrame(frame); else c.remove();
  };
  requestAnimationFrame(frame);
}

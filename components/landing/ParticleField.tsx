"use client";
import { useEffect, useRef, useState } from "react";
import { prefersReducedMotion } from "@/lib/a11y";
import type { MotionValue } from "motion/react";

/**
 * Quiet ambient particle field for the hero.
 * - On load the particles gather from a scattered state into a loose ring around the main action.
 * - They scatter away from the pointer (or a touch) and spring back.
 * - As the hero scrolls away (`scatter` 0 → 1) they drift outward and fade.
 * Decorative only: aria-hidden, pointer-events none, paused off-screen, and static with reduced motion.
 */
export function ParticleField({ scatter, className }: { scatter?: MotionValue<number>; className?: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [motionKey, setMotionKey] = useState(0); // re-initialise when the in-app "reduce motion" setting changes
  useEffect(() => { const f = () => setMotionKey((k) => k + 1); window.addEventListener("resq:motion", f); return () => window.removeEventListener("resq:motion", f); }, []);

  useEffect(() => {
    const c = canvas.current; if (!c) return;
    const ctx = c.getContext("2d"); if (!ctx) return;
    const reduce = prefersReducedMotion();
    const css = getComputedStyle(document.documentElement);
    const palette = [css.getPropertyValue("--c-brand").trim() || "#f45d0e", css.getPropertyValue("--c-crit").trim() || "#ff3b5c", css.getPropertyValue("--c-muted").trim() || "#a89f97"];

    type P = { hx: number; hy: number; x: number; y: number; vx: number; vy: number; r: number; col: string; a: number; ph: number };
    let ps: P[] = []; let w = 0, h = 0, dpr = 1;
    const pointer = { x: -9999, y: -9999 };

    const build = () => {
      const rect = c.getBoundingClientRect(); w = rect.width; h = rect.height; dpr = Math.min(2, devicePixelRatio || 1);
      c.width = w * dpr; c.height = h * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const n = Math.round(Math.min(90, (w * h) / 9000));
      const cx = w / 2, cy = h * 0.55;
      ps = Array.from({ length: n }, (_, i) => {
        // Home positions: a soft elliptical band around the hero content, denser toward the edges.
        const ang = (i / n) * Math.PI * 2 + Math.random() * 0.4;
        const rad = 0.55 + Math.random() * 0.45;
        const hx = cx + Math.cos(ang) * (w * 0.48) * rad, hy = cy + Math.sin(ang) * (h * 0.5) * rad;
        const far = 1.6 + Math.random() * 0.8; // start scattered, then gather
        return { hx, hy, x: reduce ? hx : cx + (hx - cx) * far, y: reduce ? hy : cy + (hy - cy) * far, vx: 0, vy: 0,
          r: 0.8 + Math.random() * 1.6, col: palette[i % 7 === 0 ? 1 : i % 3 === 0 ? 2 : 0], a: 0.25 + Math.random() * 0.45, ph: Math.random() * Math.PI * 2 };
      });
    };

    let raf = 0, visible = true, t0 = performance.now();
    const frame = (now: number) => {
      const t = (now - t0) / 1000;
      const s = scatter?.get() ?? 0;
      ctx.clearRect(0, 0, w, h);
      const cx = w / 2, cy = h * 0.55;
      for (const p of ps) {
        // target = home, gently breathing, pushed outward by the scroll scatter amount
        const bx = p.hx + Math.sin(t * 0.6 + p.ph) * 4, by = p.hy + Math.cos(t * 0.5 + p.ph) * 4;
        const tx = bx + (bx - cx) * s * 1.2, ty = by + (by - cy) * s * 1.2 - s * 40;
        p.vx += (tx - p.x) * 0.018; p.vy += (ty - p.y) * 0.018;
        const dx = p.x - pointer.x, dy = p.y - pointer.y, d2 = dx * dx + dy * dy;
        if (d2 < 120 * 120 && d2 > 0.01) { const d = Math.sqrt(d2), f = (1 - d / 120) * 2.2; p.vx += (dx / d) * f; p.vy += (dy / d) * f; }
        p.vx *= 0.88; p.vy *= 0.88; p.x += p.vx; p.y += p.vy;
        ctx.globalAlpha = p.a * (1 - s * 0.85);
        ctx.fillStyle = p.col; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1;
      if (visible) raf = requestAnimationFrame(frame);
    };
    const drawStatic = () => { ctx.clearRect(0, 0, w, h); for (const p of ps) { ctx.globalAlpha = p.a; ctx.fillStyle = p.col; ctx.beginPath(); ctx.arc(p.hx, p.hy, p.r, 0, Math.PI * 2); ctx.fill(); } ctx.globalAlpha = 1; };

    build();
    if (reduce) { drawStatic(); const ro = new ResizeObserver(() => { build(); drawStatic(); }); ro.observe(c); return () => ro.disconnect(); }

    const start = () => { cancelAnimationFrame(raf); t0 = performance.now() - 1; raf = requestAnimationFrame(frame); };
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) start(); }, { threshold: 0 });
    io.observe(c);
    const ro = new ResizeObserver(() => build()); ro.observe(c);
    const move = (e: PointerEvent) => { const r = c.getBoundingClientRect(); pointer.x = e.clientX - r.left; pointer.y = e.clientY - r.top; };
    const leave = () => { pointer.x = pointer.y = -9999; };
    window.addEventListener("pointermove", move, { passive: true }); window.addEventListener("pointerdown", move, { passive: true });
    const up = (e: PointerEvent) => { if (e.pointerType !== "mouse") leave(); }; // touch: scatter only while the finger is down
    document.addEventListener("pointerleave", leave); window.addEventListener("pointerup", up);
    start();
    return () => { cancelAnimationFrame(raf); io.disconnect(); ro.disconnect(); window.removeEventListener("pointermove", move); window.removeEventListener("pointerdown", move); document.removeEventListener("pointerleave", leave); window.removeEventListener("pointerup", up); };
  }, [scatter, motionKey]);

  return <canvas ref={canvas} aria-hidden className={className} />;
}

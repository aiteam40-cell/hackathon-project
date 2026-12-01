"use client";
import { useEffect, useRef, useState } from "react";
import { motion, useMotionValueEvent, useScroll, useTransform, type MotionValue } from "motion/react";
import { Brain, Check, HandHelping, MapPin, Mic, Navigation } from "lucide-react";
import { useT } from "@/lib/i18n/provider";
import type { Key } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { prefersReducedMotion } from "@/lib/a11y";

/**
 * Scroll-driven "exploded view" of how a report flows through Sentinel.
 * The stack starts flat and assembled, tilts into an isometric view, then separates into its four layers
 * while the legend highlights each step. With reduced motion it renders the final exploded state, static.
 */
const STEPS: { title: Key; body: Key; icon: typeof Mic; color: string }[] = [
  { title: "home.how1", body: "home.how1d", icon: Mic, color: "#FF4757" },
  { title: "home.how2", body: "home.how2d", icon: Brain, color: "#f45d0e" },
  { title: "feat.4.t", body: "feat.4.b", icon: MapPin, color: "#fbbf24" },
  { title: "home.how3", body: "home.how3d", icon: HandHelping, color: "#34d399" },
];
const GAP = 78; // px between layers when fully exploded

export function ExplodedView() {
  const { t } = useT();
  const ref = useRef<HTMLDivElement>(null);
  // Read the preference after mount so server and first client render match (avoids a hydration mismatch).
  const [reduce, setReduce] = useState(false);
  useEffect(() => {
    const m = matchMedia("(prefers-reduced-motion: reduce)");
    const on = () => { const r = prefersReducedMotion(); setReduce(r); if (r) setActive(3); };
    on(); m.addEventListener("change", on); window.addEventListener("resq:motion", on);
    return () => { m.removeEventListener("change", on); window.removeEventListener("resq:motion", on); };
  }, []);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end end"] });
  const [active, setActive] = useState(-1);
  useMotionValueEvent(scrollYProgress, "change", (p) => !reduce && setActive(p < 0.3 ? -1 : Math.min(3, Math.floor((p - 0.3) / 0.13))));

  const tiltX = useTransform(scrollYProgress, [0, 0.25], reduce ? [56, 56] : [0, 56]);
  const tiltZ = useTransform(scrollYProgress, [0, 0.25], reduce ? [-38, -38] : [0, -38]);
  const scale = useTransform(scrollYProgress, [0, 0.25], reduce ? [0.9, 0.9] : [1, 0.9]);

  return (
    <section ref={ref} className={cn("relative", reduce ? "" : "h-[260vh]")} aria-label={t("how.tag")}>
      <div className={cn("flex items-center", reduce ? "py-10" : "sticky top-0 h-screen")}>
        <div className="grid w-full items-center gap-6 md:grid-cols-[1.1fr_1fr]">
          {/* 3D stack */}
          <div className="relative h-[340px] [perspective:1400px] sm:h-[440px]" aria-hidden>
            <motion.div className="absolute left-1/2 top-[58%] h-0 w-0 [transform-style:preserve-3d]" style={{ rotateX: tiltX, rotateZ: tiltZ, scale }}>
              {STEPS.map((s, i) => <Layer key={i} i={i} progress={scrollYProgress} reduce={reduce} lit={active >= i} />)}
            </motion.div>
          </div>

          {/* Legend */}
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-muted">{t("how.tag")}</p>
            <ol className="mt-4 space-y-2">
              {STEPS.map((s, i) => (
                <li key={i} className={cn("flex gap-3 rounded-xl border p-3 transition-all duration-500", active >= i ? "border-line bg-card opacity-100" : "border-transparent opacity-35")}>
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-white transition-transform duration-500" style={{ background: s.color, transform: active === i ? "scale(1.1)" : "scale(1)" }}><s.icon className="h-4 w-4" /></span>
                  <span><span className="block text-sm font-semibold">{i + 1}. {t(s.title)}</span><span className="block text-xs leading-relaxed text-muted">{t(s.body)}</span></span>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </div>
    </section>
  );
}

function Layer({ i, progress, reduce, lit }: { i: number; progress: MotionValue<number>; reduce: boolean; lit: boolean }) {
  // Layers start stacked a few px apart, then fly apart; each one lags slightly behind the one below for a staggered feel.
  const start = 0.25 + i * 0.03, end = 0.6 + i * 0.05;
  const z = useTransform(progress, [start, end], reduce ? [i * GAP, i * GAP] : [i * 6, i * GAP]);
  const W = "w-[230px] sm:w-[290px]", H = "h-[150px] sm:h-[188px]";
  return (
    <motion.div style={{ z }} className={cn("absolute -translate-x-1/2 -translate-y-1/2 rounded-2xl border p-3 shadow-[0_30px_60px_-20px_rgba(0,0,0,.55)] transition-colors duration-500 [backface-visibility:hidden]", W, H, lit ? "border-fg/15 bg-card" : "border-line bg-bg2")}>
      {i === 0 && <VoicePlate />}{i === 1 && <AiPlate />}{i === 2 && <MapPlate />}{i === 3 && <VolunteerPlate />}
    </motion.div>
  );
}

/* ---- Miniature UI for each layer (decorative) ---- */
function VoicePlate() {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-3">
      <span className="grid h-14 w-14 place-items-center rounded-full bg-crit text-white shadow-lg"><Mic className="h-7 w-7" /></span>
      <div className="flex h-6 items-end gap-1">{[6, 14, 22, 12, 18, 9, 20, 11, 16, 7].map((h, k) => <span key={k} className="w-1.5 rounded-full bg-crit/70" style={{ height: h }} />)}</div>
    </div>
  );
}
function AiPlate() {
  return (
    <div className="flex h-full flex-col justify-between">
      <div className="flex items-center gap-2 text-[11px] text-muted"><Brain className="h-3.5 w-3.5 text-brand" />Sentinel AI</div>
      <div className="flex items-end justify-between"><span className="font-mono text-4xl font-bold text-crit">9<span className="text-base text-muted">/10</span></span>
        <span className="space-y-1 text-right text-[11px]"><span className="block rounded bg-warn/15 px-1.5 py-0.5 text-warn">Road accident</span><span className="block rounded bg-brand/15 px-1.5 py-0.5 text-brand">Ambulance</span></span></div>
      <div className="h-1.5 overflow-hidden rounded-full bg-elev"><div className="h-full w-[88%] rounded-full bg-brand" /></div>
    </div>
  );
}
function MapPlate() {
  return (
    <div className="relative h-full overflow-hidden rounded-lg bg-[linear-gradient(0deg,transparent_23px,color-mix(in_srgb,var(--c-fg)_8%,transparent)_24px),linear-gradient(90deg,transparent_23px,color-mix(in_srgb,var(--c-fg)_8%,transparent)_24px)] bg-[size:24px_24px]">
      <span className="absolute left-[18%] top-[30%] h-0.5 w-[60%] rotate-12 bg-fg/15" /><span className="absolute left-[40%] top-[10%] h-[80%] w-0.5 bg-fg/15" />
      <span className="absolute left-[44%] top-[38%] grid h-9 w-9 -translate-x-1/2 -translate-y-1/2 place-items-center"><span className="absolute inset-0 animate-ping rounded-full bg-crit/30" /><span className="relative h-4 w-4 rounded-full border-2 border-white bg-crit" /></span>
      <span className="absolute left-[50%] top-[26%] rounded bg-card px-1.5 py-0.5 text-[10px] font-medium shadow">×3 merged</span>
      <span className="absolute left-[72%] top-[70%] h-3 w-3 rounded-full border-2 border-white bg-ok" />
    </div>
  );
}
function VolunteerPlate() {
  return (
    <div className="flex h-full flex-col justify-between">
      <div className="flex items-center gap-2"><span className="grid h-9 w-9 place-items-center rounded-full bg-ok/20 font-bold text-ok">A</span><span><span className="block text-sm font-semibold">Akansha</span><span className="block text-[11px] text-muted">First aid · 0.7 km</span></span></div>
      <div className="flex gap-1.5 text-[10px]"><span className="flex items-center gap-1 rounded-full bg-ok/15 px-2 py-0.5 text-ok"><Check className="h-3 w-3" />Accepted</span><span className="flex items-center gap-1 rounded-full bg-brand/15 px-2 py-0.5 text-brand"><Navigation className="h-3 w-3" />En route</span></div>
    </div>
  );
}

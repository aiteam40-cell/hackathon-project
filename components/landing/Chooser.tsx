"use client";
import Link from "next/link";
import { useRef } from "react";
import { motion, useScroll, useSpring, useTransform, useReducedMotion } from "motion/react";
import { ArrowRight, Ambulance, Bot, Brain, HandHeart, LayoutDashboard, MessageSquare, Mic, Radar, ShieldCheck, Siren, Smartphone, Sparkles, Headset, BarChart3 } from "lucide-react";
import { useT } from "@/lib/i18n/provider";
import { LANGS } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { useA11y } from "@/lib/a11y";
import { ExplodedView } from "./ExplodedView";
import { ParticleField } from "./ParticleField";
import { LiveStrip } from "./LiveStrip";
import { AreaAlerts } from "@/components/public/AreaAlerts";

const ease = [0.22, 1, 0.36, 1] as const;

const ROLES_SHOW = [
  { who: "Citizen", name: "Sentinel Help", accent: "#ff3b5c", icon: Siren, ai: ["Report by voice in 7 languages", "AI chat for first aid while you wait", "Live tracking of your request"] },
  { who: "Dispatcher", name: "Dispatch Console", accent: "#f45d0e", icon: Headset, ai: ["AI triage: urgency 1–10 + reasons", "Dispatch Optimizer plans every unit", "Caller Script & Case Recall"] },
  { who: "Responder", name: "Field Unit", accent: "#14b8a6", icon: Ambulance, ai: ["Hazard Scanner with PPE checklist", "Accept, navigate, report in one tap", "Live chat with dispatch"] },
  { who: "Volunteer", name: "Volunteer Hub", accent: "#eab308", icon: HandHeart, ai: ["AI matches you by skill & distance", "Nearby tasks you can accept", "AI safety brief on every task"] },
  { who: "Admin", name: "Admin Control", accent: "#d946ef", icon: BarChart3, ai: ["AI insights: SLA breaches & surges", "Area-pattern detection", "Advisory Guard for public alerts"] },
] as const;

/**
 * Start screen: two doors. "I need help" leads to the simple, phone-first citizen app; "Command Center" leads to
 * staff sign-in (dispatcher, responder, admin). Everything else on the page is secondary.
 */
export function Chooser() {
  const { t, lang, setLang } = useT();
  const hero = useRef<HTMLDivElement>(null);
  const a11y = useA11y(); const os = useReducedMotion();
  const reduce = os || a11y.prefs.motion;
  const { scrollYProgress: heroOut } = useScroll({ target: hero, offset: ["start start", "end start"] });
  const { scrollYProgress: page } = useScroll();
  const bar = useSpring(page, { stiffness: 140, damping: 30, mass: 0.3 });
  const heroY = useTransform(heroOut, [0, 1], [0, reduce ? 0 : -40]);

  return (
    <main className="mx-auto max-w-5xl px-4 pb-16 pt-6 sm:pt-10">
      <motion.div aria-hidden className="fixed inset-x-0 top-0 z-40 h-0.5 origin-left bg-gradient-to-r from-brand via-brand to-crit" style={{ scaleX: bar }} />
      <div role="radiogroup" aria-label={t("home.chooseLang")} className="mb-6 flex flex-wrap justify-center gap-1.5">
        {LANGS.map((l) => (
          <button key={l.code} role="radio" aria-checked={lang === l.code} onClick={() => setLang(l.code)} lang={l.code}
            className={cn("rounded-full border px-3 py-1.5 text-sm transition active:scale-95", lang === l.code ? "border-brand bg-brand text-white" : "border-line bg-card text-muted hover:text-fg")}>{l.label}</button>))}
      </div>
      <AreaAlerts className="mb-6" />

      <div ref={hero} className="relative isolate">
        <div aria-hidden className="aurora"><span /><span /><span /></div>
        <ParticleField scatter={heroOut} className="pointer-events-none absolute left-1/2 top-[-5rem] h-[calc(100%+9rem)] w-screen -translate-x-1/2" />
        <motion.div style={{ y: heroY }} className="relative">
          <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-center text-xs font-semibold uppercase tracking-[.2em] text-muted">Sentinel · AI emergency response</motion.p>
          <motion.h1 initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease }} className="mt-3 text-balance text-center text-4xl font-bold tracking-tight sm:text-6xl">
            One platform. <span className="headline-grad">Every second counts.</span></motion.h1>
          <motion.p initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, delay: 0.08, ease }} className="mx-auto mt-3 max-w-lg text-balance text-center text-muted">{t("home.pick")}</motion.p>

          <div className="mx-auto mt-8 grid max-w-3xl gap-4 sm:grid-cols-2">
            <Door href="/user" delay={0.12} tone="crit" icon={<Siren className="h-7 w-7" />} title={t("home.userTitle")} body={t("home.userSub")}
              chips={[[Mic, "Voice"], [Bot, "AI assistant"], [Smartphone, "Phone-first"]]} />
            <Door href="/login" delay={0.2} tone="brand" icon={<LayoutDashboard className="h-7 w-7" />} title={t("home.cmdTitle")} body={t("home.cmdSub")}
              chips={[[Brain, "AI insights"], [Radar, "Hotspots"], [MessageSquare, "Team chat"]]} />
          </div>
          <p className="mt-4 flex flex-wrap items-center justify-center gap-2 text-xs text-muted">In danger right now? <a href="tel:112" className="rounded-full bg-crit px-3 py-1 font-semibold text-white">Call 112</a></p>
        </motion.div>
      </div>

      <div className="mt-12"><LiveStrip /></div>

      <section className="mt-16" aria-labelledby="roles">
        <p className="text-center text-xs font-semibold uppercase tracking-[.2em] text-muted">One stop for every emergency</p>
        <h2 id="roles" className="mt-2 text-balance text-center text-2xl font-bold tracking-tight sm:text-3xl">Five people, one incident, <span className="headline-grad">each with their own AI.</span></h2>
        <ul className="mt-7 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {ROLES_SHOW.map((r, i) => (
            <motion.li key={r.name} initial={{ opacity: 0, y: 16 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ duration: 0.45, delay: i * 0.06, ease }}
              className="spotlight relative overflow-hidden rounded-2xl border border-line bg-card p-4" style={{ borderTopColor: r.accent, borderTopWidth: 3 }}>
              <span className="grid h-10 w-10 place-items-center rounded-xl" style={{ background: `${r.accent}22`, color: r.accent }}><r.icon className="h-5 w-5" /></span>
              <p className="mt-3 text-[11px] font-semibold uppercase tracking-wider" style={{ color: r.accent }}>{r.who}</p>
              <p className="font-semibold">{r.name}</p>
              <ul className="mt-2 space-y-1.5">{r.ai.map((f) => <li key={f} className="flex gap-1.5 text-[13px] leading-snug text-muted"><Sparkles className="mt-0.5 h-3 w-3 shrink-0" style={{ color: r.accent }} />{f}</li>)}</ul>
            </motion.li>))}
        </ul>
        <p className="mt-4 flex items-center justify-center gap-1.5 text-center text-xs text-muted"><ShieldCheck className="h-3.5 w-3.5 text-ok" />AI recommends — people decide. Every action is confirmed and audited.</p>
      </section>

      <div className="mt-10"><ExplodedView /></div>
      <p className="mt-10 flex items-center justify-center gap-1.5 text-center text-[11px] text-muted"><Siren className="h-3 w-3" />{t("foot")}</p>
    </main>
  );
}

function Door({ href, icon, title, body, chips, tone, delay }: { href: string; icon: React.ReactNode; title: string; body: string; chips: (readonly [typeof Mic, string])[]; tone: "crit" | "brand"; delay: number }) {
  return (
    <motion.div initial={{ opacity: 0, y: 18, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ duration: 0.5, delay, ease }} whileHover={{ y: -4 }}>
      <Link href={href} className={cn("group relative flex h-full flex-col overflow-hidden rounded-3xl p-6 text-white shadow-xl transition active:scale-[.98]",
        tone === "crit" ? "bg-gradient-to-br from-[#ff3b5c] to-[#be123c] shadow-[0_24px_48px_-20px_rgba(255,59,92,.8)]" : "bg-gradient-to-br from-[#2a211c] to-[#120e0c] ring-1 ring-[#f45d0e]/60 shadow-[0_24px_48px_-20px_rgba(244,93,14,.8)]")}>
        <span aria-hidden className="sheen pointer-events-none absolute inset-0" />
        <span className="relative grid h-14 w-14 place-items-center rounded-2xl bg-white/20">{icon}</span>
        <span className="relative mt-5 flex items-center gap-2 text-2xl font-bold">{title}<ArrowRight className="h-5 w-5 transition group-hover:translate-x-1" /></span>
        <span className="relative mt-1.5 text-sm text-white/85">{body}</span>
        <span className="relative mt-5 flex flex-wrap gap-1.5">{chips.map(([I, l]) => <span key={l} className="flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-1 text-[11px] font-medium"><I className="h-3 w-3" />{l}</span>)}</span>
      </Link>
    </motion.div>
  );
}

"use client";
import Link from "next/link";
import { useRef } from "react";
import { motion, useScroll, useSpring, useTransform, useReducedMotion } from "motion/react";
import { ArrowRight, HandHelping, LayoutDashboard, Mic, Phone, Search, Siren } from "lucide-react";
import { useT } from "@/lib/i18n/provider";
import { LANGS } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { ExplodedView } from "./ExplodedView";
import { ParticleField } from "./ParticleField";
import { LiveStrip } from "./LiveStrip";
import { AreaAlerts } from "@/components/public/AreaAlerts";
import { useA11y } from "@/lib/a11y";
import { GUIDES, pick } from "@/lib/guides";
import { Icon } from "@/lib/icons";

const ease = [0.22, 1, 0.36, 1] as const;
const fade = (d = 0) => ({ initial: { opacity: 0, y: 14 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.5, delay: d, ease } });

/**
 * First screen (PRD §5, §6.1): choose a language, then one obvious action for each persona.
 * Reporting is the dominant action; volunteers and coordinators have their own quieter entrances.
 */
export function Landing() {
  const { t, lang, setLang } = useT();
  const hero = useRef<HTMLDivElement>(null);
  const osReduce = useReducedMotion();
  const a11y = useA11y();
  const reduce = osReduce || a11y.prefs.motion;
  const { scrollYProgress: heroOut } = useScroll({ target: hero, offset: ["start start", "end start"] });
  const { scrollYProgress: page } = useScroll();
  const bar = useSpring(page, { stiffness: 140, damping: 30, mass: 0.3 });
  // Hero eases up and softens as it leaves; particles scatter with it.
  const heroY = useTransform(heroOut, [0, 1], [0, reduce ? 0 : -48]);
  const heroFade = useTransform(heroOut, [0, 0.9], [1, reduce ? 1 : 0.35]);
  return (
    <main className="mx-auto max-w-4xl px-4 pb-16 pt-6 sm:pt-10">
      <motion.div aria-hidden className="fixed inset-x-0 top-0 z-40 h-0.5 origin-left bg-gradient-to-r from-brand via-brand to-crit" style={{ scaleX: bar }} />
      {/* Language — selectable from the first screen */}
      <motion.div {...fade()} className="mb-8">
        <p className="mb-2 text-center text-xs font-medium uppercase tracking-wider text-muted">{t("home.chooseLang")}</p>
        <div role="radiogroup" aria-label={t("home.chooseLang")} className="flex flex-wrap justify-center gap-1.5">
          {LANGS.map((l) => (
            <button key={l.code} role="radio" aria-checked={lang === l.code} onClick={() => setLang(l.code)} lang={l.code}
              className={cn("rounded-full border px-3.5 py-1.5 text-sm transition active:scale-95", lang === l.code ? "border-brand bg-brand text-white" : "border-line bg-card text-muted hover:border-fg/20 hover:text-fg")}>{l.label}</button>
          ))}
        </div>
      </motion.div>

      <AreaAlerts className="mb-6" />

      <div ref={hero} className="relative isolate">
        <div aria-hidden className="aurora"><span /><span /><span /></div>
        <ParticleField scatter={heroOut} className="pointer-events-none absolute left-1/2 top-[-5rem] h-[calc(100%+9rem)] w-screen -translate-x-1/2" />
        <motion.div style={{ y: heroY, opacity: heroFade }} className="relative">
      <motion.h1 {...fade(0.05)} className="text-balance text-center text-4xl font-bold tracking-tight sm:text-6xl">{(() => { const full = t("home.title"); const i = full.search(/[?？]/); return i > 0 ? <>{full.slice(0, i + 1)} <span className="headline-grad">{full.slice(i + 1).trim()}</span></> : full; })()}</motion.h1>
      <motion.p {...fade(0.1)} className="mx-auto mt-3 max-w-md text-balance text-center text-muted">{t("home.sub")}</motion.p>

      {/* Primary action */}
      <motion.div {...fade(0.15)} className="mt-8">
        <Link href="/report" className="sheen group mx-auto flex max-w-md items-center gap-4 rounded-2xl bg-crit p-5 text-white shadow-[0_18px_40px_-16px_rgba(255,71,87,.7)] transition hover:-translate-y-0.5 active:scale-[.98]">
          <span className="grid h-16 w-16 shrink-0 place-items-center rounded-full bg-white/20"><Mic className="h-8 w-8" /></span>
          <span className="flex-1"><span className="block text-xl font-bold">{t("hero.report")}</span><span className="block text-sm text-white/85">{t("home.reportHint")}</span></span>
          <ArrowRight className="h-6 w-6 shrink-0 transition group-hover:translate-x-1" />
        </Link>
      </motion.div>

      {/* Official numbers — RESQ complements, never replaces, them */}
      <motion.div {...fade(0.2)} className="mt-4 flex flex-wrap items-center justify-center gap-2">
        <span className="mr-1 inline-flex items-center gap-1.5 text-xs text-muted"><Phone className="h-3.5 w-3.5 text-crit" />{t("call.now")}</span>
        {([["112", "call.112"], ["108", "call.108"], ["100", "call.100"], ["101", "call.101"]] as const).map(([n, k]) => (
          <a key={n} href={`tel:${n}`} className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-line bg-card px-3 text-xs transition hover:border-crit/40"><b className="font-mono text-crit">{n}</b><span className="text-muted">{t(k)}</span></a>
        ))}
      </motion.div>

        </motion.div>
      </div>

      <div className="mt-10"><LiveStrip /></div>

      {/* Other personas */}
      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        {([
          { href: "/track", icon: Search, title: t("hero.track"), body: t("home.trackD") },
          { href: "/login?as=volunteer", icon: HandHelping, title: t("home.volunteer"), body: t("home.volunteerD") },
          { href: "/login", icon: LayoutDashboard, title: t("home.coord"), body: t("home.coordD") },
        ]).map((c, i) => (
          <motion.div key={c.href} initial={{ opacity: 0, y: 18 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: "-40px" }} transition={{ duration: 0.55, delay: i * 0.08, ease }}>
          <Link href={c.href} className="group block h-full rounded-xl border border-line bg-card p-4 transition hover:-translate-y-0.5 hover:border-brand/40">
            <c.icon className="h-5 w-5 text-brand" />
            <p className="mt-3 flex items-center gap-1 text-sm font-semibold">{c.title}<ArrowRight className="h-3.5 w-3.5 opacity-0 transition group-hover:opacity-100" /></p>
            <p className="mt-1 text-xs leading-relaxed text-muted">{c.body}</p>
          </Link>
          </motion.div>
        ))}
      </div>

      {/* Know what to do — one-stop safety guides */}
      <section className="mt-12" aria-labelledby="know">
        <div className="flex items-end justify-between gap-3">
          <h2 id="know" className="text-xl font-bold tracking-tight">{t("home.helpTitle")}</h2>
          <Link href="/help" className="flex items-center gap-1 text-sm font-medium text-brand">{t("home.allHelp")}<ArrowRight className="h-3.5 w-3.5" /></Link>
        </div>
        <ul className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {GUIDES.map((g, i) => (
            <motion.li key={g.slug} initial={{ opacity: 0, scale: 0.94 }} whileInView={{ opacity: 1, scale: 1 }} viewport={{ once: true, margin: "-30px" }} transition={{ duration: 0.4, delay: i * 0.04, ease }} className={i === GUIDES.length - 1 ? "col-span-2 sm:col-span-1" : undefined}>
              <Link href={`/help/${g.slug}`} className="group flex h-full items-center gap-3 rounded-xl border border-line bg-card p-3 transition hover:-translate-y-0.5 hover:border-fg/20">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg transition group-hover:scale-110" style={{ background: `${g.color}22`, color: g.color }}><Icon name={g.icon} className="h-5 w-5" aria-hidden /></span>
                <span className="text-sm font-medium leading-snug">{pick(g.title, lang)}</span>
              </Link>
            </motion.li>))}
        </ul>
      </section>

      {/* How it works — scroll-driven exploded view of the four layers behind a report */}
      <div className="mt-10"><ExplodedView /></div>

      <motion.p initial={{ opacity: 0 }} whileInView={{ opacity: 1 }} viewport={{ once: true }} transition={{ duration: 0.8 }} className="mt-14 flex items-center justify-center gap-1.5 text-center text-[11px] text-muted"><Siren className="h-3 w-3" />{t("foot")}</motion.p>
    </main>
  );
}

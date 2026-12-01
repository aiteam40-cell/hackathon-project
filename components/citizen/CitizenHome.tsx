"use client";
import Link from "next/link";
import { motion } from "motion/react";
import { ArrowRight, BellOff, BookOpen, Bot, Mic, Phone, Search, Siren } from "lucide-react";
import { useT } from "@/lib/i18n/provider";
import { GUIDES, HELPLINES, pick } from "@/lib/guides";
import { Icon } from "@/lib/icons";
import { AreaAlerts } from "@/components/public/AreaAlerts";

const ease = [0.22, 1, 0.36, 1] as const;
const up = (d: number) => ({ initial: { opacity: 0, y: 14 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.45, delay: d, ease } });

/** Citizen home: built for a phone held in one hand under stress. Big targets, few choices, the assistant one tap away. */
export function CitizenHome() {
  const { t, lang } = useT();
  return (
    <main className="relative isolate mx-auto max-w-xl px-4 pb-8 pt-5">
      <div aria-hidden className="aurora"><span /><span /><span /></div>
      <AreaAlerts className="mb-4" />
      <motion.h1 {...up(0)} className="text-3xl font-bold tracking-tight">{t("home.title").split(/[?？]/)[0]}?</motion.h1>
      <motion.p {...up(0.05)} className="mt-1 text-muted">{t("home.sub")}</motion.p>

      <motion.div {...up(0.1)} className="mt-5">
        <Link href="/report" className="sheen group flex items-center gap-4 rounded-3xl bg-gradient-to-br from-[#ff3b5c] to-[#be123c] p-5 text-white shadow-[0_20px_40px_-18px_rgba(255,59,92,.8)] active:scale-[.98]">
          <span className="relative grid h-16 w-16 shrink-0 place-items-center rounded-full bg-white/20"><span className="absolute inset-0 animate-ping rounded-full bg-white/20 [animation-duration:2.4s]" /><Mic className="relative h-8 w-8" /></span>
          <span className="flex-1"><span className="block text-xl font-bold">{t("hero.report")}</span><span className="block text-sm text-white/85">{t("home.reportHint")}</span></span>
          <ArrowRight className="h-6 w-6 shrink-0 transition group-hover:translate-x-1" />
        </Link>
      </motion.div>

      <motion.div {...up(0.15)} className="mt-3">
        <Link href="/assistant" className="flex items-center gap-3 rounded-3xl border border-line bg-card p-4 active:scale-[.98]">
          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-brand to-[#e11d74] text-white"><Bot className="h-6 w-6" /></span>
          <span className="flex-1"><span className="block font-semibold">{t("ca.title")}</span><span className="block text-sm text-muted">{t("ca.sub")}</span></span>
          <ArrowRight className="h-5 w-5 text-muted" />
        </Link>
      </motion.div>

      <motion.div {...up(0.2)} className="mt-3 grid grid-cols-3 gap-2">
        {([["/track", Search, t("nav.track")], ["/report?sos=1", BellOff, "SOS"], ["/help", BookOpen, t("help.nav")]] as const).map(([href, I, l]) => (
          <Link key={href} href={href} className="flex flex-col items-center gap-1.5 rounded-2xl border border-line bg-card px-2 py-4 text-center text-xs font-medium active:scale-95">
            <I className={href.includes("sos") ? "h-6 w-6 text-crit" : "h-6 w-6 text-brand"} />{l}</Link>))}
      </motion.div>

      <motion.section {...up(0.25)} className="mt-6" aria-labelledby="lines">
        <h2 id="lines" className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted">{t("help.lines")}</h2>
        <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none]">
          {HELPLINES.slice(0, 7).map((h) => (
            <a key={h.n} href={`tel:${h.n}`} className="flex shrink-0 items-center gap-2 rounded-full border border-line bg-card py-2 pl-2 pr-4 active:scale-95">
              <span className="grid h-8 min-w-8 place-items-center rounded-full bg-crit/12 px-2 font-mono text-sm font-bold text-crit">{h.n}</span><span className="text-sm">{pick(h.label, lang)}</span><Phone className="h-3.5 w-3.5 text-muted" /></a>))}
        </div>
      </motion.section>

      <section className="mt-6" aria-labelledby="know">
        <div className="mb-2 flex items-baseline justify-between"><h2 id="know" className="text-xs font-semibold uppercase tracking-wider text-muted">{t("home.helpTitle")}</h2><Link href="/help" className="text-xs font-medium text-brand">{t("home.allHelp")}</Link></div>
        <ul className="grid grid-cols-2 gap-2">
          {GUIDES.slice(0, 6).map((g, i) => (
            <motion.li key={g.slug} initial={{ opacity: 0, scale: 0.95 }} whileInView={{ opacity: 1, scale: 1 }} viewport={{ once: true }} transition={{ delay: i * 0.04 }}>
              <Link href={`/help/${g.slug}`} className="flex h-full items-center gap-2.5 rounded-2xl border border-line bg-card p-3 active:scale-95">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl" style={{ background: `${g.color}22`, color: g.color }}><Icon name={g.icon} className="h-5 w-5" /></span>
                <span className="text-sm font-medium leading-snug">{pick(g.title, lang)}</span></Link>
            </motion.li>))}
        </ul>
      </section>
      <p className="mt-8 flex items-center justify-center gap-1.5 text-center text-[11px] text-muted"><Siren className="h-3 w-3" />{t("foot")}</p>
    </main>
  );
}

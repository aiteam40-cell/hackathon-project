"use client";
import Link from "next/link";
import { notFound, useParams } from "next/navigation";
import { motion } from "motion/react";
import { ArrowLeft, Ban, Phone, Siren } from "lucide-react";
import { useT } from "@/lib/i18n/provider";
import { GUIDES, HELPLINES, pick } from "@/lib/guides";
import { Icon } from "@/lib/icons";
import { SpeakButton } from "@/components/SpeakButton";

export default function GuidePage() {
  const { slug } = useParams<{ slug: string }>();
  const { t, lang } = useT();
  const g = GUIDES.find((x) => x.slug === slug);
  if (!g) notFound();
  const steps = pick(g.steps, lang), dont = pick(g.dont, lang), title = pick(g.title, lang);
  return (
    <main className="mx-auto max-w-2xl px-4 pb-28 pt-6" style={{ paddingBottom: "calc(7rem + var(--host-badge, 0px))" }}>
      <Link href="/help" className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-fg"><ArrowLeft className="h-4 w-4" />{t("help.title")}</Link>
      <div className="mt-4 flex items-start gap-4">
        <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl" style={{ background: `${g.color}22`, color: g.color }}><Icon name={g.icon} className="h-7 w-7" aria-hidden /></span>
        <div><h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{title}</h1><p className="mt-1 text-sm text-muted">{pick(g.when, lang)}</p></div>
      </div>

      <div className="mt-5 grid grid-cols-2 gap-2">
        {g.call.map((n) => { const h = HELPLINES.find((x) => x.n === n); return (
          <a key={n} href={`tel:${n}`} className="flex items-center justify-center gap-2 rounded-xl bg-crit px-3 py-3.5 font-semibold text-white transition active:scale-[.97]">
            <Phone className="h-4 w-4" /><span className="font-mono text-lg">{n}</span><span className="truncate text-sm font-normal text-white/85">{h ? pick(h.label, lang) : ""}</span></a>); })}
      </div>

      <div className="mt-6 flex items-center justify-between gap-3"><h2 className="text-sm font-semibold uppercase tracking-wider text-muted">{t("help.guides")}</h2><SpeakButton text={[title, ...steps, ...dont].join(". ")} /></div>
      <ol className="mt-3 space-y-2">
        {steps.map((s, i) => (
          <motion.li key={i} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.35, delay: i * 0.06 }} className="flex gap-3 rounded-xl border border-line bg-card p-4">
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full font-mono text-sm font-bold text-white" style={{ background: g.color }}>{i + 1}</span>
            <p className="self-center text-[15px] leading-relaxed">{s}</p>
          </motion.li>))}
      </ol>
      {dont.length > 0 && (
        <div className="mt-4 rounded-xl border border-crit/25 bg-crit/5 p-4">
          <p className="flex items-center gap-2 text-sm font-semibold text-crit"><Ban className="h-4 w-4" />{t("help.dont")}</p>
          <ul className="mt-2 space-y-1 text-sm">{dont.map((d, i) => <li key={i}>• {d}</li>)}</ul>
        </div>)}
      <p className="mt-4 text-xs text-muted">{t("help.disclaimer")}</p>

      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-bg/90 px-4 py-3 backdrop-blur-md" style={{ paddingBottom: "calc(0.75rem + var(--host-badge, 0px))" }}>
        <Link href="/report" className="mx-auto flex max-w-2xl items-center justify-center gap-2 rounded-xl border border-crit/40 bg-card py-3 font-semibold text-crit transition active:scale-[.98]"><Siren className="h-5 w-5" />{t("help.report")}</Link>
      </div>
    </main>
  );
}

"use client";
import Link from "next/link";
import { motion } from "motion/react";
import { ArrowRight, Phone } from "lucide-react";
import { useT } from "@/lib/i18n/provider";
import { GUIDES, HELPLINES, pick } from "@/lib/guides";
import { Icon } from "@/lib/icons";
import { cn } from "@/lib/utils";

const TONE = { crit: "text-crit bg-crit/10 border-crit/25", brand: "text-brand bg-brand/10 border-brand/25", warn: "text-warn bg-warn/10 border-warn/25", ok: "text-ok bg-ok/10 border-ok/25" };

/** One-stop help hub: tap-to-call national helplines and short "what to do" guides. Works without an account. */
export default function HelpPage() {
  const { t, lang } = useT();
  return (
    <main className="mx-auto max-w-4xl px-4 pb-16 pt-8">
      <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">{t("help.title")}</h1>
      <p className="mt-2 max-w-xl text-muted">{t("help.sub")}</p>

      <section className="mt-8" aria-labelledby="lines">
        <h2 id="lines" className="text-sm font-semibold uppercase tracking-wider text-muted">{t("help.lines")}</h2>
        <ul className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {HELPLINES.map((h, i) => (
            <motion.li key={h.n} initial={{ opacity: 0, y: 10 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ duration: 0.35, delay: Math.min(i, 8) * 0.03 }}>
              <a href={`tel:${h.n}`} aria-label={`${t("help.call")} ${h.n} — ${pick(h.label, lang)}`}
                className={cn("group flex items-center gap-3 rounded-xl border bg-card p-3 transition hover:-translate-y-0.5", i === 0 ? "border-crit/40 sm:col-span-2 lg:col-span-1" : "border-line")}>
                <span className={cn("grid h-12 min-w-16 place-items-center rounded-lg border px-2 font-mono text-lg font-bold", TONE[h.tone])}>{h.n}</span>
                <span className="min-w-0 flex-1"><span className="block text-sm font-semibold">{pick(h.label, lang)}</span>{h.note && <span className="block text-xs text-muted">{pick(h.note, lang)}</span>}</span>
                <Phone className="h-4 w-4 shrink-0 text-muted transition group-hover:text-fg" aria-hidden />
              </a>
            </motion.li>))}
        </ul>
      </section>

      <section className="mt-10" aria-labelledby="guides">
        <h2 id="guides" className="text-sm font-semibold uppercase tracking-wider text-muted">{t("help.guides")}</h2>
        <ul className="mt-3 grid gap-3 sm:grid-cols-2">
          {GUIDES.map((g, i) => (
            <motion.li key={g.slug} initial={{ opacity: 0, y: 14 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ duration: 0.4, delay: (i % 2) * 0.06 }}>
              <Link href={`/help/${g.slug}`} className="group flex h-full items-center gap-4 rounded-xl border border-line bg-card p-4 transition hover:-translate-y-0.5 hover:border-fg/20">
                <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl" style={{ background: `${g.color}22`, color: g.color }}><Icon name={g.icon} className="h-6 w-6" aria-hidden /></span>
                <span className="min-w-0 flex-1"><span className="block font-semibold">{pick(g.title, lang)}</span><span className="block text-xs text-muted">{pick(g.when, lang)}</span></span>
                <ArrowRight className="h-4 w-4 shrink-0 text-muted transition group-hover:translate-x-1 group-hover:text-fg" aria-hidden />
              </Link>
            </motion.li>))}
        </ul>
        <p className="mt-4 text-xs text-muted">{t("help.disclaimer")}</p>
      </section>
    </main>
  );
}

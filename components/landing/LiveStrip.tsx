"use client";
import { motion } from "motion/react";
import { useCountUp } from "@/lib/client/useCountUp";
import { usePublicStatus } from "@/lib/client/usePublicStatus";
import { useT } from "@/lib/i18n/provider";
import type { Key } from "@/lib/i18n";

function Stat({ value, label, suffix = "", decimals = 0, i }: { value: number | null; label: Key; suffix?: string; decimals?: number; i: number }) {
  const { t } = useT();
  const v = useCountUp(value ?? 0, 900);
  return (
    <motion.div initial={{ opacity: 0, y: 10 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: i * 0.07, duration: 0.5 }} className="px-3 py-3 text-center">
      <p className="font-mono text-2xl font-bold tabular-nums sm:text-3xl">{value === null ? "—" : v.toFixed(decimals)}<span className="text-base text-muted">{value === null ? "" : suffix}</span></p>
      <p className="mt-0.5 text-[11px] text-muted">{t(label)}</p>
    </motion.div>
  );
}

/** Real, aggregate numbers from the (demo) system — a quiet proof that Sentinel is live, not a brochure. */
export function LiveStrip() {
  const { t } = useT();
  const s = usePublicStatus();
  return (
    <div className="relative overflow-hidden rounded-2xl border border-line bg-card/70 backdrop-blur">
      <span aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-brand/60 to-transparent" />
      <p className="flex items-center justify-center gap-2 pt-3 text-[10px] font-semibold uppercase tracking-[.18em] text-muted"><span className="relative flex h-2 w-2"><span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-ok opacity-60" /><span className="relative inline-flex h-2 w-2 rounded-full bg-ok" /></span>{t("live.tag")}</p>
      <div className="grid grid-cols-2 divide-line sm:grid-cols-4 sm:divide-x">
        <Stat i={0} value={s?.active ?? null} label="live.active" />
        <Stat i={1} value={s?.volunteers ?? null} label="live.vols" />
        <Stat i={2} value={s?.avgResponseMin ?? null} label="live.resp" suffix=" min" decimals={1} />
        <Stat i={3} value={s?.resolvedToday ?? null} label="live.resolved" />
      </div>
    </div>
  );
}

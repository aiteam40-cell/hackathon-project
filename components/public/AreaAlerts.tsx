"use client";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { ArrowRight, TriangleAlert } from "lucide-react";
import { useT } from "@/lib/i18n/provider";
import { usePublicStatus } from "@/lib/client/usePublicStatus";
import { timeAgo } from "@/lib/format";

/** Coordinator-published area advisories only. The AI never publishes anything here by itself. */
export function AreaAlerts({ className }: { className?: string }) {
  const { t } = useT();
  const s = usePublicStatus();
  return (
    <AnimatePresence>
      {s?.alerts.map((a) => (
        <motion.div key={a.ref} initial={{ opacity: 0, y: -8, height: 0 }} animate={{ opacity: 1, y: 0, height: "auto" }} exit={{ opacity: 0, height: 0 }} className={className}>
          <div role="alert" className="relative overflow-hidden rounded-2xl border border-crit/35 bg-crit/8 p-4">
            <span aria-hidden className="sheen-slow pointer-events-none absolute inset-0" />
            <div className="relative flex items-start gap-3">
              <span className="relative grid h-10 w-10 shrink-0 place-items-center rounded-full bg-crit text-white"><span className="absolute inset-0 animate-ping rounded-full bg-crit/40 [animation-duration:2.2s]" /><TriangleAlert className="relative h-5 w-5" /></span>
              <div className="min-w-0 flex-1">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-crit">{t("alert.tag")} · {a.areaName}</p>
                <p className="mt-0.5 text-sm font-medium leading-relaxed">{a.advisory}</p>
                <p className="mt-1 text-[11px] text-muted">{t("alert.meta").replace("{n}", String(a.reports))} · {timeAgo(a.since)}</p>
              </div>
              {a.guide && <Link href={`/help/${a.guide}`} className="hidden shrink-0 items-center gap-1 self-center rounded-lg bg-crit px-3 py-2 text-xs font-semibold text-white sm:flex">{t("alert.guide")}<ArrowRight className="h-3.5 w-3.5" /></Link>}
            </div>
            {a.guide && <Link href={`/help/${a.guide}`} className="relative mt-3 flex items-center justify-center gap-1 rounded-lg bg-crit px-3 py-2 text-xs font-semibold text-white sm:hidden">{t("alert.guide")}<ArrowRight className="h-3.5 w-3.5" /></Link>}
          </div>
        </motion.div>))}
    </AnimatePresence>
  );
}

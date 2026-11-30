"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Check, Loader } from "lucide-react";
import { guideFor, pick } from "@/lib/guides";
import { Icon } from "@/lib/icons";
import { api } from "@/lib/client/api";
import { useT } from "@/lib/i18n/provider";
import { formatDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { IncidentStatus } from "@/lib/types";

export interface TrackResult { area?: { ref: string; label: string; areaName: string; reports: number }; ref: string; incidentRef: string; merged: boolean; categoryKey?: string; category: string; locality: string; status: IncidentStatus; helpers: number; createdAt: string; updatedAt: string; events: { at: string; text: string }[] }

const STEPS: IncidentStatus[] = ["reported", "dispatched", "en_route", "in_progress", "resolved"];
const stepOf = (s: IncidentStatus) => (s === "triaged" ? 0 : Math.max(0, STEPS.indexOf(s)));

/** Reporter-facing live progress (PRD P1 "help is on the way"). Polls the public tracking endpoint; no personal data is shown. */
export function LiveStatus({ refCode, compact = false }: { refCode: string; compact?: boolean }) {
  const { t, lang } = useT();
  const [r, setR] = useState<TrackResult | null>(null); const [err, setErr] = useState("");
  useEffect(() => {
    let alive = true; let timer: ReturnType<typeof setTimeout>;
    const load = async () => {
      try { const d = await api<TrackResult>(`/api/track?ref=${encodeURIComponent(refCode)}`); if (!alive) return; setR(d); setErr(""); if (d.status !== "resolved") timer = setTimeout(load, 6000); }
      catch (e) { if (alive) { setErr((e as Error).message); timer = setTimeout(load, 15000); } }
    };
    void load();
    return () => { alive = false; clearTimeout(timer); };
  }, [refCode]);
  if (err && !r) return <p role="alert" className="rounded-lg border border-crit/30 bg-crit/10 p-3 text-sm text-crit">{err}</p>;
  if (!r) return <div className="flex items-center justify-center gap-2 p-6 text-sm text-muted"><Loader className="h-4 w-4 animate-spin" /></div>;
  const at = stepOf(r.status);
  const guide = guideFor(r.categoryKey);
  const helping = r.helpers > 0 || at >= 1;
  return (
    <div className="rounded-2xl border border-line bg-card p-5 text-left" aria-live="polite">
      <div className="flex items-center justify-between gap-3">
        <span className="text-xs font-medium uppercase tracking-wider text-muted">{t("conf.live")}</span>
        <span className="flex items-center gap-1.5 text-[11px] text-muted"><span className="h-1.5 w-1.5 animate-pulse rounded-full bg-ok" />{r.incidentRef}</span>
      </div>
      <p className={cn("mt-2 text-xl font-bold", r.status === "resolved" ? "text-ok" : helping ? "text-brand" : "")}>
        {r.status === "resolved" ? t("status.resolved") : helping ? t("conf.helpOnWay") : t("conf.waiting")}</p>
      {r.helpers > 0 && r.status !== "resolved" && <p className="text-sm text-muted">{t("conf.helpers").replace("{n}", String(r.helpers))}</p>}
      {r.area && <p className="mt-3 rounded-lg border border-warn/30 bg-warn/8 p-3 text-xs leading-relaxed">{t("conf.area").replace("{r}", r.area.ref)}</p>}
      {r.merged && <p className="mt-3 rounded-lg bg-brand/8 p-3 text-xs leading-relaxed">{t("conf.merged").replace("{r}", r.incidentRef)}</p>}
      <ol className="mt-5 grid grid-cols-5 gap-1" aria-label="Progress">
        {STEPS.map((s, i) => (
          <li key={s} className="flex flex-col items-center gap-1.5 text-center">
            <span className={cn("grid h-7 w-7 place-items-center rounded-full border text-[11px] font-bold transition", i < at || r.status === "resolved" ? "border-ok bg-ok text-white" : i === at ? "border-brand bg-brand text-white" : "border-line text-muted")}>
              {i < at || r.status === "resolved" ? <Check className="h-3.5 w-3.5" /> : i + 1}</span>
            <span className={cn("text-[10px] leading-tight", i <= at ? "text-fg" : "text-muted")}>{t(`status.${s}` as const)}</span>
          </li>))}
      </ol>
      {guide && r.status !== "resolved" && (
        <Link href={`/help/${guide.slug}`} className="group mt-5 flex items-center gap-3 rounded-xl border border-line bg-bg2 p-3 transition hover:border-fg/20">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg" style={{ background: `${guide.color}22`, color: guide.color }}><Icon name={guide.icon} className="h-5 w-5" aria-hidden /></span>
          <span className="min-w-0 flex-1"><span className="block text-[11px] font-medium uppercase tracking-wider text-muted">{t("help.whileWait")}</span><span className="block text-sm font-semibold">{pick(guide.title, lang)}</span></span>
          <ArrowRight className="h-4 w-4 shrink-0 text-muted transition group-hover:translate-x-1" aria-hidden />
        </Link>)}
      {!compact && r.events.length > 0 && (
        <ol className="mt-5 space-y-2.5 border-l border-line pl-4">
          {[...r.events].reverse().slice(0, 6).map((e, i) => <li key={i} className="relative text-sm"><span className="absolute -left-[21px] top-1.5 h-2 w-2 rounded-full bg-brand" />{e.text}<span className="block font-mono text-[11px] text-muted">{formatDateTime(e.at)}</span></li>)}
        </ol>)}
    </div>
  );
}

"use client";
import Link from "next/link";
import { Clock, MapPin, Mic, Sparkles } from "lucide-react";
import { CategoryChip, PriorityBadge, StatusBadge, DemoTag } from "@/components/ui/badge";
import { timeAgo } from "@/lib/format";
import { urgencyOf } from "@/lib/constants";
import { cn } from "@/lib/utils";
import type { Incident } from "@/lib/types";

export function IncidentCard({ incident: i, selected, highlighted, onClick, flag, sla }: { incident: Incident; selected?: boolean; highlighted?: boolean; onClick?: () => void; flag?: string; sla?: { text: string; tone: "crit" | "warn" | "ok"; pct: number } }) {
  return (
    <button onClick={onClick} className={cn("group w-full rounded-lg border p-3 text-left transition duration-200 hover:-translate-y-0.5 hover:border-fg/20", selected ? "border-brand/60 bg-brand/8" : "border-line bg-bg2/60", highlighted && "anim-highlight")}>
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-2"><span className="font-mono text-xs font-semibold">{i.ref}</span>{i.inputMode === "sos" && <span className="rounded bg-crit px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white">Silent SOS</span>}{i.inputMode === "voice" && <Mic className="h-3 w-3 text-brand" aria-label="Voice report" />}{i.demo && <DemoTag />}</span>
        <PriorityBadge priority={i.priority} urgency={urgencyOf(i)} />
      </div>
      <div className="mt-2 flex items-center justify-between gap-2"><CategoryChip category={i.category} /><StatusBadge status={i.status} /></div>
      <p className="mt-2 line-clamp-2 text-xs text-muted">{i.aiSummary || i.description}</p>
      {flag && <p className="mt-2 text-[11px] font-medium text-warn">● {flag}</p>}
      {sla && <div className="mt-2"><div className="flex items-center justify-between text-[10px] font-semibold"><span className={sla.tone === "crit" ? "text-crit" : sla.tone === "warn" ? "text-warn" : "text-ok"}>⏱ {sla.text}</span></div>
        <div className="mt-1 h-1 overflow-hidden rounded-full bg-elev"><div className={sla.tone === "crit" ? "h-full bg-crit" : sla.tone === "warn" ? "h-full bg-warn" : "h-full bg-ok"} style={{ width: `${Math.max(4, Math.min(100, sla.pct))}%` }} /></div></div>}
      <div className="mt-2 flex items-center justify-between gap-2 text-[11px] text-muted">
        <span className="flex min-w-0 items-center gap-1"><MapPin className="h-3 w-3 shrink-0" /><span className="truncate">{i.locality}</span></span>
        <span className="flex shrink-0 items-center gap-3 font-mono"><span className="flex items-center gap-1" title="AI priority confidence"><Sparkles className="h-3 w-3 text-brand" />{Math.round(i.aiConfidence * 100)}</span><span className="flex items-center gap-1"><Clock className="h-3 w-3" />{timeAgo(i.createdAt)}</span></span>
      </div>
    </button>
  );
}

export function IncidentLink({ i }: { i: Incident }) {
  return <Link href={`/incidents/${i.ref}`} className="font-mono text-xs font-semibold text-brand hover:underline">{i.ref}</Link>;
}

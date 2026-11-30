"use client";
import { useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { ArrowUpRight } from "lucide-react";
import { useOps } from "@/lib/client/ops";
import { isActive } from "@/lib/client/metrics";
import { PageHeader, Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { CategoryChip, PriorityBadge, StatusBadge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/misc";
import { MapLegend } from "@/components/map/IncidentMap";
import { CATEGORIES, CATEGORY_KEYS, RESOURCE_TYPES, urgencyOf } from "@/lib/constants";
import { cn } from "@/lib/utils";
import type { Category } from "@/lib/types";

const IncidentMap = dynamic(() => import("@/components/map/IncidentMap"), { ssr: false, loading: () => <Skeleton className="h-full w-full rounded-none" /> });

export default function MapPage() {
  const { state, highlight } = useOps(); const router = useRouter();
  const [cat, setCat] = useState<Category | "all">("all"); const [showRes, setShowRes] = useState(true); const [resolved, setResolved] = useState(false); const [heat, setHeat] = useState(false); const [sel, setSel] = useState<string | null>(null);
  const incidents = useMemo(() => (state?.incidents ?? []).filter((i) => i.status !== "merged" && (resolved || isActive(i)) && (cat === "all" || i.category === cat)), [state, cat, resolved]);
  const selected = state?.incidents.find((i) => i.id === sel);
  return (
    <div>
      <PageHeader title="Live Incident Map" subtitle="Incidents and responder positions across Bengaluru. Heatmap shows incident density including resolved history. Responder movement is simulated in demo mode." />
      <Card className="relative h-[calc(100dvh-230px)] min-h-[480px] overflow-hidden">
        <IncidentMap className="absolute inset-0" incidents={incidents} resources={showRes ? (state?.resources ?? []).filter((r) => r.status !== "offline") : []} assignments={state?.assignments} selectedId={sel} highlight={highlight} onSelect={setSel} heatmap={heat} heatIncidents={(state?.incidents ?? []).filter((i) => i.status !== "merged" && (cat === "all" || i.category === cat))} />
        <div className="absolute left-3 top-3 z-10 flex max-w-[calc(100%-70px)] flex-wrap gap-1.5 rounded-xl border border-line bg-card/90 p-2 backdrop-blur">
          <button onClick={() => setCat("all")} className={cn("rounded-md px-2 py-1 text-[11px]", cat === "all" ? "bg-brand text-white" : "text-muted hover:text-fg")}>All</button>
          {CATEGORY_KEYS.map((k) => <button key={k} onClick={() => setCat(k)} className={cn("flex items-center gap-1 rounded-md px-2 py-1 text-[11px]", cat === k ? "bg-elev text-fg" : "text-muted hover:text-fg")}><i className="h-2 w-2 rounded-full" style={{ background: CATEGORIES[k].color }} />{CATEGORIES[k].label.split(" ")[0]}</button>)}
          <span className="mx-1 w-px bg-line" />
          <button aria-pressed={showRes} onClick={() => setShowRes(!showRes)} className={cn("rounded-md px-2 py-1 text-[11px]", showRes ? "bg-brand/15 text-brand" : "text-muted")}>Responders</button>
          <button aria-pressed={heat} onClick={() => setHeat(!heat)} className={cn("rounded-md px-2 py-1 text-[11px]", heat ? "bg-crit/15 text-crit" : "text-muted")}>Heatmap</button>
          <button aria-pressed={resolved} onClick={() => setResolved(!resolved)} className={cn("rounded-md px-2 py-1 text-[11px]", resolved ? "bg-brand/15 text-brand" : "text-muted")}>Resolved</button>
        </div>
        {selected && (
          <div className="anim-slide absolute bottom-3 left-3 right-3 z-10 rounded-xl border border-line bg-card/95 p-4 shadow-2xl backdrop-blur sm:right-auto sm:w-[340px]">
            <div className="flex items-center gap-2"><span className="font-mono font-bold">{selected.ref}</span><PriorityBadge priority={selected.priority} urgency={urgencyOf(selected)} /><StatusBadge status={selected.status} /></div>
            <div className="mt-2"><CategoryChip category={selected.category} /></div><p className="mt-2 line-clamp-3 text-xs text-muted">{selected.aiSummary}</p>
            <Button size="sm" className="mt-3 w-full" onClick={() => router.push(`/incidents/${selected.ref}`)}>Open incident <ArrowUpRight className="h-3.5 w-3.5" /></Button>
          </div>)}
        <div className="absolute bottom-3 right-3 z-10 hidden rounded-lg border border-line bg-card/90 px-3 py-2 backdrop-blur lg:block"><MapLegend /><p className="mt-1 text-[10px] text-muted">{Object.values(RESOURCE_TYPES).map((r) => r.short).join(" · ")}</p></div>
      </Card>
    </div>
  );
}

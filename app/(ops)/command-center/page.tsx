"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Activity, AlertOctagon, Ambulance, HandHelping, Flame, Siren as SirenIcon, CheckCircle2, Clock, Siren, Truck, X, ArrowUpRight, GitMerge, UserCheck, RefreshCw, CircleCheck, Plus } from "lucide-react";
import { useOps } from "@/lib/client/ops";
import { computeMetrics, isActive } from "@/lib/client/metrics";
import { MetricCard } from "@/components/ops/metric-card";
import { AreaEvents } from "@/components/ops/AreaEvents";
import { CommandBar } from "@/components/ops/CommandBar";
import { HandoverDialog } from "@/components/ops/HandoverDialog";
import { DispatchOptimizer } from "@/components/ops/DispatchOptimizer";
import { AwayDigest } from "@/components/ops/AwayDigest";
import { Wand2 } from "lucide-react";
import { ROLE_UI } from "@/lib/roles-ui";
import { FileText } from "lucide-react";
import { IncidentCard } from "@/components/ops/incident-card";
import { DashboardSkeleton } from "@/components/ops/skeletons";
import { Card, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Collapsible } from "@/components/ui/collapsible";
import { SlidersHorizontal } from "lucide-react";
import { Badge, CategoryChip, PriorityBadge, StatusBadge } from "@/components/ui/badge";
import { EmptyState, Skeleton } from "@/components/ui/misc";
import { MapLegend } from "@/components/map/IncidentMap";
import { CATEGORIES, CATEGORY_KEYS, PRIORITIES, RESPONSE_TARGET_MIN, urgencyOf } from "@/lib/constants";
import { formatMinutes, timeAgo } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useT } from "@/lib/i18n/provider";
import type { Category, Priority, TimelineEvent } from "@/lib/types";

const IncidentMap = dynamic(() => import("@/components/map/IncidentMap"), { ssr: false, loading: () => <Skeleton className="h-full w-full rounded-none" /> });

const ACT_ICON: Partial<Record<TimelineEvent["type"], typeof Siren>> = { reported: Siren, duplicate: GitMerge, assignment: Truck, resource: Truck, status: RefreshCw, resolved: CircleCheck, volunteer: UserCheck, merge: GitMerge };

/** An unhandled silent SOS always tops the queue: the reporter could not even speak. */
const sosFirst = (i: { id: string; inputMode?: string }, needs: Map<string, string>) => (i.inputMode === "sos" && needs.has(i.id) ? 1 : 0);

export default function CommandCenter() {
  const { state, loading, error, highlight, refresh, user, isDispatcher } = useOps();
  const { t } = useT();
  const router = useRouter();
  const [sel, setSel] = useState<string | null>(null);
  const [cats, setCats] = useState<Set<Category>>(new Set(CATEGORY_KEYS));
  const [pris, setPris] = useState<Set<Priority>>(new Set(["P0", "P1", "P2", "P3"]));
  const [handover, setHandover] = useState(false);
  const [optimizer, setOptimizer] = useState(false);
  useEffect(() => { const h = () => setOptimizer(true); window.addEventListener("resq:optimize", h); if (new URLSearchParams(location.search).get("optimize") === "1") setOptimizer(true); return () => window.removeEventListener("resq:optimize", h); }, []);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 30_000); return () => clearInterval(t); }, []);
  // Response-target countdown for incidents nobody is helping yet.
  const slaFor = (i: import("@/lib/types").Incident) => {
    if (!needs.has(i.id) || needs.get(i.id)?.startsWith("Responders finished") || needs.get(i.id) === "Possible duplicate") return undefined;
    const target = RESPONSE_TARGET_MIN[i.priority] * 60_000; const left = +new Date(i.createdAt) + target - now;
    const m = Math.round(Math.abs(left) / 60000); const fmt = m >= 120 ? `${Math.round(m / 60)} h` : `${m} min`;
    return left < 0 ? { text: `Response target missed by ${fmt}`, tone: "crit" as const, pct: 100 } : { text: `${fmt} left to respond`, tone: left < target / 2 ? "warn" as const : "ok" as const, pct: 100 - (left / target) * 100 };
  };
  useEffect(() => { if (new URLSearchParams(location.search).get("handover") === "1") setHandover(true); }, []);
  const [focus, setFocus] = useState<{ lat: number; lng: number; zoom?: number } | undefined>();
  const mapRef = useRef<HTMLDivElement>(null);
  const [queue, setQueue] = useState<"needs" | "all">("needs"); const [showFilters, setShowFilters] = useState(false); const [showRes, setShowRes] = useState(true); const [heat, setHeat] = useState(false);
  const root = useRef<HTMLDivElement>(null);

  // (The old GSAP entrance animation was removed: if the tab was in the background it could leave the dashboard blank.)

  const m = useMemo(() => (state ? computeMetrics(state) : null), [state]);
  const areas = useMemo(() => state ? [
    ...state.areaClusters.filter((c) => !c.extendsEventId).map((c) => ({ id: c.key, lat: c.center.lat, lng: c.center.lng, radiusM: c.radiusM, status: "suggested" as const, label: c.label })),
    ...state.areaEvents.filter((e) => e.status === "confirmed").map((e) => ({ id: e.id, lat: e.center.lat, lng: e.center.lng, radiusM: e.radiusM, status: "confirmed" as const, label: e.label })),
  ] : [], [state]);
  const active = useMemo(() => (state ? state.incidents.filter(isActive) : []), [state]);
  const mapIncidents = useMemo(() => active.filter((i) => cats.has(i.category) && pris.has(i.priority)), [active, cats, pris]);
  const respSeries = useMemo(() => {
    if (!state) return [];
    const days: Record<string, number[]> = {};
    for (let d = 6; d >= 0; d--) days[new Date(Date.now() - d * 86400000).toISOString().slice(5, 10)] = [];
    for (const i of state.incidents) if (i.firstResponseAt) { const k = i.createdAt.slice(5, 10); if (days[k]) days[k].push((+new Date(i.firstResponseAt) - +new Date(i.createdAt)) / 60000); }
    return Object.entries(days).map(([day, v]) => ({ day, minutes: v.length ? Math.round((v.reduce((a, b) => a + b, 0) / v.length) * 10) / 10 : null }));
  }, [state]);
  // PRD §6.2: sorted by urgency, then recency. "Needs action" = nobody is helping yet, escalated, or a duplicate to check.
  const needs = useMemo(() => {
    if (!state) return new Map<string, string>();
    const m = new Map<string, string>();
    for (const i of active) {
      const helping = state.assignments.some((a) => a.incidentId === i.id && ["assigned", "en_route", "on_scene"].includes(a.status))
        || state.volunteerAssignments.some((t) => t.incidentId === i.id && ["offered", "accepted", "in_progress", "on_scene"].includes(t.status));
      const dup = state.duplicates.some((d) => d.status === "pending" && (d.incidentId === i.id || d.otherId === i.id));
      const finished = state.volunteerAssignments.some((t) => t.incidentId === i.id && t.status === "completed") || state.assignments.some((a) => a.incidentId === i.id && a.status === "completed");
      if (i.inputMode === "sos" && !helping) m.set(i.id, "Silent SOS — send help to the location");
      else if (!helping && finished) m.set(i.id, "Responders finished — confirm and resolve");
      else if (i.escalatedAt && !helping) m.set(i.id, "Escalated — no one assigned");
      else if (!helping) m.set(i.id, "No one assigned");
      else if (dup) m.set(i.id, "Possible duplicate");
    }
    return m;
  }, [state, active]);
  const feed = useMemo(() => [...mapIncidents].filter((i) => queue === "all" || needs.has(i.id)).sort((a, b) => sosFirst(b, needs) - sosFirst(a, needs) || urgencyOf(b) - urgencyOf(a) || b.createdAt.localeCompare(a.createdAt)), [mapIncidents, queue, needs]);
  const activity = useMemo(() => (state ? [...state.timeline].filter((t) => ["reported", "duplicate", "assignment", "resource", "status", "resolved", "merge", "volunteer"].includes(t.type)).sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 12) : []), [state]);

  if (loading) return <DashboardSkeleton />;
  if (error && !state) return <Card className="p-6"><EmptyState icon={<AlertOctagon />} title="Could not load operations data" body={error} action={<Button onClick={() => void refresh()}>Retry</Button>} /></Card>;
  if (!state || !m) return null;
  const selected = state.incidents.find((i) => i.id === sel);
  const toggle = <T,>(set: Set<T>, v: T, fn: (s: Set<T>) => void) => { const n = new Set(set); if (n.has(v)) n.delete(v); else n.add(v); fn(n); };
  const ref = (id: string) => state.incidents.find((i) => i.id === id)?.ref ?? "";

  return (
    <div ref={root}>
      <div data-intro="title" className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="mb-2 flex items-center gap-2"><Badge tone="green"><span className="h-1.5 w-1.5 animate-pulse rounded-full bg-ok" />{t("cc.operational")}</Badge><Badge tone="amber">{t("cc.demo")}</Badge></div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{user.role === "dispatcher" ? ROLE_UI.dispatcher!.name : user.role === "admin" ? "Operations overview" : "Operations board"}</h1>
          <p className="mt-1 text-sm text-muted">{t("cc.subtitle")}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {isDispatcher && <Button onClick={() => setOptimizer(true)}><Wand2 className="h-4 w-4" />AI Dispatch Optimizer</Button>}
          <Button variant="secondary" onClick={() => setHandover(true)}><FileText className="h-4 w-4" />Handover report</Button>
          <Button variant="danger" onClick={() => router.push("/report")}><Plus className="h-4 w-4" />{t("cc.newReport")}</Button>
        </div>
      </div>

      <AwayDigest />
      <CommandBar />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <MetricCard label={t("cc.active")} value={m.active} icon={Activity} hint={t("cc.h.active").replace("{n}", String(m.lastHour))} />
        <MetricCard label={t("cc.critical")} value={m.critical} icon={AlertOctagon} tone="crit" hint={m.pendingDuplicates ? t("cc.h.dup").replace("{n}", String(m.pendingDuplicates)) : t("cc.h.p0")} />
        <MetricCard label={t("cc.available")} value={m.available} icon={Ambulance} tone="ok" hint={t("cc.h.avail").replace("{n}", String(m.totalResources))} />
        <MetricCard label={t("cc.avgResp")} value={m.avgResp} decimals={1} suffix="m" icon={Clock} trend={m.respDelta} trendGood="down" hint={t("cc.h.resp")} />
      </div>
      <Collapsible className="mt-1" title="More stats" hint="escalated, volunteers, dispatched, resolved">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <MetricCard label={t("cc.escalated")} value={m.escalated} icon={Flame} tone={m.escalated ? "crit" : "ok"} hint={t("cc.h.esc")} />
          <MetricCard label={t("cc.volunteers")} value={m.volunteersAvailable} icon={HandHelping} tone="ok" hint={t("cc.h.vol").replace("{n}", String(m.volunteersVerified))} />
          <MetricCard label={t("cc.dispatched")} value={m.dispatched} icon={Truck} tone="warn" hint={t("cc.h.disp")} />
          <MetricCard label={t("cc.resolved")} value={m.resolvedToday} icon={CheckCircle2} tone="ok" trend={m.resolvedDelta} trendGood="up" hint={t("cc.h.res")} />
        </div>
      </Collapsible>

      <AreaEvents onFocus={(c) => { setFocus({ ...c, zoom: 13.5 }); mapRef.current?.scrollIntoView({ behavior: "smooth", block: "center" }); }} />

      <div ref={mapRef} className="mt-4 grid gap-4 xl:grid-cols-[1fr_380px]">
        <Card data-intro="map" className="flex min-h-[520px] flex-col overflow-hidden xl:h-[680px]">
          <CardHeader title={t("cc.map")} subtitle={`${mapIncidents.length} of ${active.length} active incidents shown · Bengaluru`} action={<Link href="/map" className="flex items-center gap-1 text-xs text-brand">{t("cc.fullMap")} <ArrowUpRight className="h-3 w-3" /></Link>} />
          <div className="flex flex-wrap items-center gap-1.5 border-b border-line px-4 py-2" aria-label="Map options">
            <button aria-expanded={showFilters} onClick={() => setShowFilters(!showFilters)} className={cn("flex items-center gap-1.5 rounded-md border px-2 py-1 text-[11px] transition duration-200", showFilters || cats.size < CATEGORY_KEYS.length || pris.size < 4 ? "border-brand/40 bg-brand/10 text-brand" : "border-line text-muted")}><SlidersHorizontal className="h-3 w-3" />Filters</button>
            <button aria-pressed={heat} onClick={() => setHeat(!heat)} className={cn("rounded-md border px-2 py-1 text-[11px] transition duration-200", heat ? "border-crit/40 bg-crit/10 text-crit" : "border-line text-muted")}>Heatmap</button>
            <button aria-pressed={showRes} onClick={() => setShowRes(!showRes)} className={cn("ml-auto rounded-md border px-2 py-1 text-[11px] transition duration-200", showRes ? "border-brand/40 bg-brand/10 text-brand" : "border-line text-muted")}>Responders</button>
          </div>
          {showFilters && <div className="anim-menu flex flex-wrap items-center gap-1.5 border-b border-line bg-bg2/50 px-4 py-2" aria-label="Map filters">
            {CATEGORY_KEYS.slice(0, 7).map((k) => (
              <button key={k} aria-pressed={cats.has(k)} onClick={() => toggle(cats, k, setCats)} className={cn("flex items-center gap-1.5 rounded-md border px-2 py-1 text-[11px] transition duration-200", cats.has(k) ? "border-fg/15 bg-fg/5 text-fg" : "border-line text-muted/50")}>
                <i className="h-2 w-2 rounded-full" style={{ background: CATEGORIES[k].color, opacity: cats.has(k) ? 1 : 0.3 }} />{t(`cat.${k}` as const).split(" ")[0]}</button>))}
            <span className="mx-1 h-4 w-px bg-line" />
            {(["P0", "P1", "P2", "P3"] as Priority[]).map((p) => (<button key={p} aria-pressed={pris.has(p)} onClick={() => toggle(pris, p, setPris)} className={cn("rounded-md border px-2 py-1 font-mono text-[11px] transition duration-200", pris.has(p) ? "border-fg/15 bg-fg/5" : "border-line text-muted/50")}>{p}</button>))}
          </div>}
          <div className="relative min-h-0 flex-1">
            <IncidentMap className="absolute inset-0" incidents={mapIncidents} resources={showRes ? state.resources.filter((r) => r.status !== "offline") : []} assignments={state.assignments} selectedId={sel} highlight={highlight} onSelect={setSel} heatmap={heat} heatIncidents={state.incidents.filter((i) => i.status !== "merged")} focus={focus} areas={areas} />
            <AnimatePresence>
              {selected && (
                <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 12 }} className="absolute inset-x-3 bottom-3 z-10 rounded-xl border border-line bg-card/95 p-4 shadow-2xl backdrop-blur sm:right-auto sm:w-[360px]">
                  <button className="absolute right-2 top-2 rounded p-1 text-muted hover:text-fg" onClick={() => setSel(null)} aria-label="Close incident details"><X className="h-4 w-4" /></button>
                  <div className="flex items-center gap-2"><span className="font-mono text-sm font-bold">{selected.ref}</span><PriorityBadge priority={selected.priority} urgency={urgencyOf(selected)} /><StatusBadge status={selected.status} /></div>
                  <div className="mt-2"><CategoryChip category={selected.category} /></div>
                  <p className="mt-2 line-clamp-3 text-xs text-muted">{selected.aiSummary}</p>
                  <p className="mt-1 text-[11px] text-muted">{selected.locality} · {timeAgo(selected.createdAt)} · {selected.affected} affected</p>
                  <Button size="sm" className="mt-3 w-full" onClick={() => router.push(`/incidents/${selected.ref}`)}>Open incident <ArrowUpRight className="h-3.5 w-3.5" /></Button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
          <div className="border-t border-line px-4 py-2"><MapLegend /></div>
        </Card>

        <Card data-intro="feed" className="flex max-h-[680px] flex-col overflow-hidden">
          <div className="border-b border-line p-3">
            <div className="flex items-baseline justify-between"><h2 className="text-sm font-semibold">{t("cc.feed")}</h2><span className="text-[11px] text-muted">Most urgent first</span></div>
            <div role="tablist" className="mt-2 grid grid-cols-2 gap-1 rounded-lg bg-bg2 p-1 text-xs">
              {([["needs", `Needs action (${[...needs.keys()].filter((id) => mapIncidents.some((i) => i.id === id)).length})`], ["all", `All active (${mapIncidents.length})`]] as const).map(([k, l]) => (
                <button key={k} role="tab" aria-selected={queue === k} onClick={() => setQueue(k)} className={cn("rounded-md px-2 py-1.5 font-medium transition", queue === k ? "bg-card text-fg shadow-sm" : "text-muted hover:text-fg")}>{l}</button>))}
            </div>
          </div>
          <div className="flex-1 space-y-2 overflow-y-auto p-3">
            <AnimatePresence initial={false}>
              {feed.map((i) => (
                <motion.div key={i.id} layout initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
                  <IncidentCard incident={i} selected={sel === i.id} highlighted={highlight.has(i.id)} onClick={() => setSel(i.id)} flag={needs.get(i.id)} sla={slaFor(i)} />
                </motion.div>
              ))}
            </AnimatePresence>
            {feed.length === 0 && <EmptyState icon={<CheckCircle2 className="h-5 w-5" />} title={queue === "needs" ? "Everything is covered" : "No incidents match"} body={queue === "needs" ? "Every active incident has someone helping." : "Adjust the map filters to see more incidents."} />}
          </div>
        </Card>
      </div>

      <Collapsible className="mt-3" title="Activity & response trends" hint="recent events and 7-day response time"><div className="grid gap-4 xl:grid-cols-[1.3fr_1fr]">
      <Card>
        <CardHeader title={t("cc.activityTitle")} subtitle="Reports, duplicates, assignments, status changes and resolutions" action={<Link href="/activity" className="flex items-center gap-1 text-xs text-brand">{t("cc.allActivity")} <ArrowUpRight className="h-3 w-3" /></Link>} />
        <ul className="grid divide-y divide-line md:grid-cols-2 md:divide-y-0">
          {activity.map((t) => { const I = ACT_ICON[t.type] ?? Activity; return (
            <li key={t.id}><Link href={`/incidents/${ref(t.incidentId)}`} className="flex items-start gap-3 px-4 py-3 transition hover:bg-fg/3">
              <span className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-md bg-elev text-muted"><I className="h-3.5 w-3.5" /></span>
              <span className="min-w-0 flex-1"><span className="block truncate text-sm">{t.message}</span><span className="block font-mono text-[11px] text-muted">{ref(t.incidentId)} · {t.actor} · {timeAgo(t.createdAt)}</span></span></Link></li>); })}
        </ul>
      </Card>
      <Card>
        <CardHeader title={t("cc.respChart")} subtitle={t("cc.respChart.sub")} />
        <div className="h-56 p-4"><ResponsiveContainer width="100%" height="100%"><AreaChart data={respSeries}>
          <defs><linearGradient id="rg" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#4389FF" stopOpacity={0.45} /><stop offset="100%" stopColor="#4389FF" stopOpacity={0} /></linearGradient></defs>
          <CartesianGrid stroke="color-mix(in srgb, var(--c-fg) 9%, transparent)" vertical={false} /><XAxis dataKey="day" tick={{ fill: "var(--c-muted)", fontSize: 11 }} tickLine={false} axisLine={false} /><YAxis tick={{ fill: "var(--c-muted)", fontSize: 11 }} tickLine={false} axisLine={false} width={28} />
          <Tooltip contentStyle={{ background: "var(--c-card)", border: "1px solid var(--c-line)", borderRadius: 10, fontSize: 12, color: "var(--c-fg)" }} formatter={(v) => [`${v} min`, "Avg response"]} />
          <Area dataKey="minutes" stroke="#4389FF" strokeWidth={2} fill="url(#rg)" connectNulls /></AreaChart></ResponsiveContainer></div>
        <p className="border-t border-line px-4 py-2 text-[11px] text-muted">Overall 7-day average: <b className="font-mono text-fg">{isFinite(m.avgResp) ? `${m.avgResp.toFixed(1)} min` : "—"}</b></p>
      </Card>
      </div></Collapsible>
      <HandoverDialog open={handover} onClose={() => setHandover(false)} />
      <DispatchOptimizer open={optimizer} onClose={() => setOptimizer(false)} />
    </div>
  );
}

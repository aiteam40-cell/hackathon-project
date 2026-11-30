"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { Power, Send, Truck } from "lucide-react";
import { useOps } from "@/lib/client/ops";
import { api, act } from "@/lib/client/api";
import { PageHeader, Card, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/fields";
import { Badge, DemoTag, PriorityBadge } from "@/components/ui/badge";
import { EmptyState, Pagination } from "@/components/ui/misc";
import { Segmented } from "@/components/ui/fields";
import { ListSkeleton } from "@/components/ops/skeletons";
import { DispatchDialog } from "@/components/ops/dispatch-dialog";
import { Icon } from "@/lib/icons";
import { ASSIGNMENT_STATUSES, RESOURCE_STATUSES, RESOURCE_TYPES, PRIORITIES, urgencyOf } from "@/lib/constants";
import { formatDateTime, timeAgo } from "@/lib/format";
import { isActive } from "@/lib/client/metrics";
import type { Incident, ResourceStatus, ResourceType } from "@/lib/types";

export default function Dispatch() {
  const { state, loading, isDispatcher, refresh } = useOps();
  const [status, setStatus] = useState<ResourceStatus | "all">("all"); const [type, setType] = useState<ResourceType | "all">("all"); const [tab, setTab] = useState<"queue" | "history">("queue"); const [page, setPage] = useState(1);
  const [target, setTarget] = useState<{ inc: Incident; res?: string } | null>(null);
  const resources = useMemo(() => (state?.resources ?? []).filter((r) => (status === "all" || r.status === status) && (type === "all" || r.type === type)), [state, status, type]);
  const queue = useMemo(() => (state?.incidents ?? []).filter((i) => isActive(i) && !state!.assignments.some((a) => a.incidentId === i.id && ["assigned", "en_route", "on_scene"].includes(a.status))).sort((a, b) => urgencyOf(b) - urgencyOf(a)), [state]);
  const history = useMemo(() => [...(state?.assignments ?? [])].sort((a, b) => b.createdAt.localeCompare(a.createdAt)), [state]);
  const inc = (id: string) => state?.incidents.find((i) => i.id === id);
  const counts = (s: ResourceStatus) => state?.resources.filter((r) => r.status === s).length ?? 0;

  return (
    <div>
      <PageHeader title="Resource Dispatch" subtitle="Review recommended units and assign them to incidents. Every assignment needs human confirmation." />
      <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {(Object.keys(RESOURCE_STATUSES) as ResourceStatus[]).map((s) => <button key={s} onClick={() => setStatus(status === s ? "all" : s)} className={`rounded-xl border p-3 text-left transition duration-200 hover:-translate-y-0.5 ${status === s ? "border-brand bg-brand/10" : "border-line bg-card"}`}><p className="font-mono text-2xl font-bold">{counts(s)}</p><p className="text-xs text-muted">{RESOURCE_STATUSES[s].label}</p></button>)}
      </div>
      <div className="grid gap-4 xl:grid-cols-[1fr_400px]">
        <Card>
          <CardHeader title="Resources" subtitle={`${resources.length} shown`} action={<Select aria-label="Resource type filter" className="h-8 w-48 text-xs" value={type} onChange={(e) => setType(e.target.value as ResourceType | "all")}><option value="all">All types</option>{Object.entries(RESOURCE_TYPES).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</Select>} />
          {loading ? <ListSkeleton /> : resources.length === 0 ? <EmptyState icon={<Truck className="h-5 w-5" />} title="No resources match these filters" /> : (
            <div className="overflow-x-auto"><table className="w-full min-w-[760px] text-left text-sm">
              <thead className="border-b border-line text-[11px] uppercase tracking-wide text-muted"><tr><th className="px-4 py-2.5 font-medium">Resource</th><th className="px-2 font-medium">Status</th><th className="px-2 font-medium">Capabilities</th><th className="px-2 font-medium">Assigned</th><th className="px-2 font-medium">Updated</th><th className="px-4 text-right font-medium">Action</th></tr></thead>
              <tbody>{resources.map((r) => { const ai = r.assignedIncidentId ? inc(r.assignedIncidentId) : undefined; return (
                <tr key={r.id} className="border-b border-line/60 hover:bg-fg/3">
                  <td className="px-4 py-3"><div className="flex items-center gap-2.5"><span className="grid h-8 w-8 place-items-center rounded-md" style={{ background: `${RESOURCE_TYPES[r.type].color}22`, color: RESOURCE_TYPES[r.type].color }}><Icon name={RESOURCE_TYPES[r.type].icon} className="h-4 w-4" /></span><div><p className="font-medium">{r.name} {r.demo && <DemoTag />}</p><p className="font-mono text-[11px] text-muted">{r.id}</p></div></div></td>
                  <td className="px-2"><Badge tone={RESOURCE_STATUSES[r.status].tone}>{RESOURCE_STATUSES[r.status].label}</Badge></td>
                  <td className="max-w-[220px] px-2"><div className="flex flex-wrap gap-1">{r.capabilities.map((c) => <Badge key={c}>{c}</Badge>)}</div></td>
                  <td className="px-2">{ai ? <Link href={`/incidents/${ai.ref}`} className="font-mono text-xs text-brand">{ai.ref}</Link> : <span className="text-muted">—</span>}</td>
                  <td className="px-2 font-mono text-[11px] text-muted">{timeAgo(r.lastUpdate)}</td>
                  <td className="px-4 text-right">{isDispatcher && !r.assignedIncidentId && (<div className="flex justify-end gap-1.5">
                    {r.status === "available" && <Button size="sm" variant="secondary" onClick={() => { const first = queue[0]; if (!first) return act(async () => { throw new Error("No active incident is waiting for a resource"); }); setTarget({ inc: first, res: r.id }); }}><Send className="h-3 w-3" />Assign</Button>}
                    <Button size="sm" variant="ghost" aria-label={r.status === "offline" ? "Bring online" : "Take offline"} onClick={async () => { await act(() => api(`/api/resources/${r.id}/availability`, { body: { offline: r.status !== "offline" } }), r.status === "offline" ? `${r.name} is available` : `${r.name} set offline`); void refresh(); }}><Power className="h-3 w-3" /></Button></div>)}</td></tr>); })}</tbody></table></div>)}
        </Card>
        <Card className="self-start">
          <div className="border-b border-line p-3"><Segmented value={tab} onChange={(v) => { setTab(v); setPage(1); }} options={[{ value: "queue", label: "Awaiting dispatch", count: queue.length }, { value: "history", label: "Assignment history", count: history.length }]} /></div>
          {tab === "queue" ? (queue.length === 0 ? <EmptyState icon={<Truck className="h-5 w-5" />} title="All active incidents have resources" /> : (
            <ul className="max-h-[640px] divide-y divide-line overflow-y-auto">{queue.map((i) => (
              <li key={i.id} className="flex items-center justify-between gap-3 p-3"><div className="min-w-0"><div className="flex items-center gap-2"><Link href={`/incidents/${i.ref}`} className="font-mono text-xs font-semibold text-brand">{i.ref}</Link><PriorityBadge priority={i.priority} urgency={urgencyOf(i)} /></div><p className="mt-1 truncate text-xs text-muted">{i.locality} · {i.aiSummary.slice(0, 50)}</p></div>
                {isDispatcher && <Button size="sm" onClick={() => setTarget({ inc: i })}>Find units</Button>}</li>))}</ul>)) : (
            <><ul className="divide-y divide-line">{history.slice((page - 1) * 8, page * 8).map((a) => (
              <li key={a.id} className="p-3"><div className="flex items-center justify-between"><span className="text-sm">{state?.resources.find((r) => r.id === a.resourceId)?.name ?? a.resourceId}</span><Badge tone={ASSIGNMENT_STATUSES[a.status].tone}>{ASSIGNMENT_STATUSES[a.status].label}</Badge></div><p className="font-mono text-[11px] text-muted">{inc(a.incidentId)?.ref} · {a.assignedBy} · {formatDateTime(a.createdAt)}</p></li>))}</ul>
              <Pagination page={page} pages={Math.ceil(history.length / 8)} onPage={setPage} total={history.length} /></>)}
        </Card>
      </div>
      {target && <DispatchDialog incident={target.inc} open preselect={target.res} onClose={() => setTarget(null)} />}
    </div>
  );
}

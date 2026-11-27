"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { BadgeCheck, Lock, Search } from "lucide-react";
import { useOps } from "@/lib/client/ops";
import { api, act } from "@/lib/client/api";
import { PageHeader, Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Select, Segmented } from "@/components/ui/fields";
import { Badge, DemoTag } from "@/components/ui/badge";
import { EmptyState, Pagination } from "@/components/ui/misc";
import { ListSkeleton } from "@/components/ops/skeletons";
import { timeAgo } from "@/lib/format";

export default function Volunteers() {
  const { state, loading, isDispatcher, refresh } = useOps();
  const [q, setQ] = useState(""); const [av, setAv] = useState("all"); const [tab, setTab] = useState<"roster" | "tasks">("roster"); const [page, setPage] = useState(1);
  const rows = useMemo(() => (state?.volunteers ?? []).filter((v) => (av === "all" || v.availability === av || (av === "unverified" && !v.verified)) && (!q || v.name.toLowerCase().includes(q.toLowerCase()) || v.skills.join(" ").toLowerCase().includes(q.toLowerCase()) || v.serviceArea.toLowerCase().includes(q.toLowerCase()))), [state, q, av]);
  const tasks = useMemo(() => [...(state?.volunteerAssignments ?? [])].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)), [state]);
  const ref = (id: string) => state?.incidents.find((i) => i.id === id)?.ref ?? "";
  const vname = (id?: string) => state?.volunteers.find((v) => v.id === id)?.name ?? "Unclaimed";
  return (
    <div>
      <PageHeader title="Volunteers" subtitle="Registered volunteers and their task activity. Exact locations are never shown; contact details are restricted to dispatchers." />
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line p-3">
          <Segmented value={tab} onChange={(v) => { setTab(v); setPage(1); }} options={[{ value: "roster", label: "Roster", count: state?.volunteers.length }, { value: "tasks", label: "Tasks", count: tasks.length }]} />
          {tab === "roster" && <div className="flex flex-wrap gap-2"><div className="relative"><Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" /><Input className="w-56 pl-9" placeholder="Name, skill, area" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} aria-label="Search volunteers" /></div>
            <Select aria-label="Availability filter" className="w-44" value={av} onChange={(e) => { setAv(e.target.value); setPage(1); }}><option value="all">All</option><option value="available">Available</option><option value="on_task">On task</option><option value="unavailable">Unavailable</option><option value="unverified">Awaiting verification</option></Select></div>}
        </div>
        {loading ? <ListSkeleton /> : tab === "roster" ? (rows.length === 0 ? <EmptyState icon={<Search className="h-5 w-5" />} title="No volunteers match" /> : (
          <div className="overflow-x-auto"><table className="w-full min-w-[800px] text-left text-sm"><thead className="border-b border-line text-[11px] uppercase tracking-wide text-muted"><tr><th className="px-4 py-2.5 font-medium">Volunteer</th><th className="px-2 font-medium">Area</th><th className="px-2 font-medium">Skills</th><th className="px-2 font-medium">Availability</th><th className="px-2 font-medium">Contact</th><th className="px-4 text-right font-medium">Verification</th></tr></thead>
            <tbody>{rows.slice((page - 1) * 10, page * 10).map((v) => (
              <tr key={v.id} className="border-b border-line/60 hover:bg-fg/3"><td className="px-4 py-3"><p className="font-medium">{v.name} {v.demo && <DemoTag />}</p><p className="text-[11px] text-muted">{v.certifications.join(", ") || "No certifications"}</p></td><td className="px-2 text-muted">{v.serviceArea}</td>
                <td className="max-w-[200px] px-2"><div className="flex flex-wrap gap-1">{v.skills.map((s) => <Badge key={s}>{s}</Badge>)}</div></td>
                <td className="px-2"><Badge tone={v.availability === "available" ? "green" : v.availability === "on_task" ? "blue" : "neutral"}>{v.availability.replace("_", " ")}</Badge></td>
                <td className="px-2 font-mono text-[11px] text-muted">{isDispatcher ? <>{v.phone}<br />{v.email}</> : <span className="flex items-center gap-1"><Lock className="h-3 w-3" />Restricted</span>}</td>
                <td className="px-4 text-right">{v.verified ? <Badge tone="green"><BadgeCheck className="h-3 w-3" />Verified</Badge> : isDispatcher ? <Button size="sm" variant="secondary" onClick={async () => { await act(() => api(`/api/volunteers/${v.id}/verify`, { body: { verified: true } }), `${v.name} verified`); void refresh(); }}>Verify</Button> : <Badge>Unverified</Badge>}</td></tr>))}</tbody></table></div>)) : (
          <ul className="divide-y divide-line">{tasks.slice((page - 1) * 10, page * 10).map((t) => (
            <li key={t.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3"><Link href={`/incidents/${ref(t.incidentId)}`} className="font-mono text-xs text-brand">{ref(t.incidentId)}</Link><span className="min-w-0 flex-1 text-sm">{t.title}{t.risk === "high" && <span className="ml-2 text-xs text-crit">high-risk</span>}</span><span className="text-xs text-muted">{vname(t.volunteerId)}</span><Badge tone={t.status === "completed" ? "green" : t.status === "open" ? "neutral" : "blue"}>{t.status.replace("_", " ")}</Badge><span className="font-mono text-[11px] text-muted">{timeAgo(t.updatedAt)}</span></li>))}</ul>)}
        <Pagination page={page} pages={Math.ceil((tab === "roster" ? rows.length : tasks.length) / 10)} onPage={setPage} total={tab === "roster" ? rows.length : tasks.length} />
      </Card>
    </div>
  );
}

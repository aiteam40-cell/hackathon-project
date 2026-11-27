"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { Download, ScrollText, Search } from "lucide-react";
import { useOps } from "@/lib/client/ops";
import { PageHeader, Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Segmented, Select } from "@/components/ui/fields";
import { Pagination, EmptyState } from "@/components/ui/misc";
import { Badge } from "@/components/ui/badge";
import { ListSkeleton } from "@/components/ops/skeletons";
import { downloadExport } from "@/lib/client/download";
import { formatDateTime } from "@/lib/format";

const PAGE = 15;
export default function Activity() {
  const { state, loading, isAdmin, isDispatcher } = useOps();
  const [tab, setTab] = useState<"timeline" | "audit">("timeline");
  const [type, setType] = useState("all"); const [q, setQ] = useState(""); const [page, setPage] = useState(1);
  const rows = useMemo(() => [...(state?.timeline ?? [])].filter((t) => type === "all" || t.type === type).sort((a, b) => b.createdAt.localeCompare(a.createdAt)), [state, type]);
  const audit = useMemo(() => [...(state?.audit ?? [])].filter((a) => !q || `${a.actor} ${a.action} ${a.entityId} ${a.detail}`.toLowerCase().includes(q.toLowerCase())).sort((a, b) => b.createdAt.localeCompare(a.createdAt)), [state, q]);
  const ref = (id: string) => state?.incidents.find((i) => i.id === id)?.ref ?? "";
  const list = tab === "timeline" ? rows : audit;
  return (
    <div>
      <PageHeader title="Activity History" subtitle="Incident events across the operation, and a tamper-evident record of every important action." actions={<>
        {isDispatcher && <Button variant="secondary" onClick={() => downloadExport("assignments")}><Download className="h-4 w-4" />Assignments CSV</Button>}{isAdmin && <Button variant="secondary" onClick={() => downloadExport("audit")}><Download className="h-4 w-4" />Audit log CSV</Button>}</>} />
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line p-3">
          <Segmented value={tab} onChange={(v) => { setTab(v); setPage(1); }} options={[{ value: "timeline", label: "Incident events", count: rows.length }, ...(isDispatcher ? [{ value: "audit" as const, label: "Audit log", count: audit.length }] : [])]} />
          {tab === "timeline" ? (
            <Select aria-label="Event type" className="w-44" value={type} onChange={(e) => { setType(e.target.value); setPage(1); }}><option value="all">All events</option>{["reported", "ai", "duplicate", "status", "priority", "assignment", "resource", "volunteer", "note", "merge", "verification", "escalation", "resolved"].map((t) => <option key={t} value={t}>{t}</option>)}</Select>
          ) : (
            <div className="relative"><Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" /><Input className="w-64 pl-9" placeholder="Search actor, action, detail" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} aria-label="Search audit log" /></div>
          )}
        </div>
        {loading ? <ListSkeleton /> : list.length === 0 ? <EmptyState icon={<ScrollText className="h-5 w-5" />} title="Nothing to show" body="No records match these filters." /> : tab === "timeline" ? (
          <ul className="divide-y divide-line">{rows.slice((page - 1) * PAGE, page * PAGE).map((t) => (
            <li key={t.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3"><Badge tone={t.type === "escalation" ? "red" : t.type === "verification" ? "green" : "neutral"}>{t.type}</Badge><Link href={`/incidents/${ref(t.incidentId)}`} className="font-mono text-xs text-brand">{ref(t.incidentId)}</Link><span className="min-w-0 flex-1 text-sm">{t.message}</span><span className="font-mono text-[11px] text-muted">{t.actor} · {formatDateTime(t.createdAt)}</span></li>))}</ul>
        ) : (
          <div className="overflow-x-auto"><table className="w-full min-w-[820px] text-left text-sm"><thead className="border-b border-line text-[11px] uppercase tracking-wide text-muted"><tr><th className="px-4 py-2.5 font-medium">Time</th><th className="px-2 font-medium">Actor</th><th className="px-2 font-medium">Action</th><th className="px-2 font-medium">Entity</th><th className="px-4 font-medium">Detail</th></tr></thead>
            <tbody>{audit.slice((page - 1) * PAGE, page * PAGE).map((a) => (
              <tr key={a.id} className="border-b border-line/60 align-top"><td className="px-4 py-2.5 font-mono text-[11px] text-muted">{formatDateTime(a.createdAt)}</td><td className="px-2 py-2.5"><p className="text-sm">{a.actor}</p><p className="font-mono text-[10px] text-muted">{a.role}</p></td>
                <td className="px-2 py-2.5"><Badge tone={a.action.includes("escalate") ? "red" : a.action.startsWith("dispatch") ? "blue" : "neutral"}>{a.action}</Badge></td><td className="px-2 py-2.5 font-mono text-[11px] text-muted">{a.entity}:{a.entityId}</td><td className="max-w-[320px] px-4 py-2.5 text-xs text-muted">{a.detail}</td></tr>))}</tbody></table></div>
        )}
        <Pagination page={page} pages={Math.ceil(list.length / PAGE)} onPage={setPage} total={list.length} />
      </Card>
    </div>
  );
}

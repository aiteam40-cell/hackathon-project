"use client";
import { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowUpDown, Download, Search, SearchX } from "lucide-react";
import { motion } from "motion/react";
import { useOps } from "@/lib/client/ops";
import { PageHeader, Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/fields";
import { Badge, CategoryChip, DemoTag, PriorityBadge, StatusBadge, VerificationBadge } from "@/components/ui/badge";
import { EmptyState, Pagination } from "@/components/ui/misc";
import { ListSkeleton } from "@/components/ops/skeletons";
import { downloadExport } from "@/lib/client/download";
import { CATEGORIES, CATEGORY_KEYS, INCIDENT_STATUSES, PRIORITIES, urgencyOf } from "@/lib/constants";
import { formatDateTime, timeAgo } from "@/lib/format";

const PAGE = 12;
type Sort = "priority" | "newest" | "oldest" | "affected";

function Body() {
  const { state, loading, isDispatcher } = useOps();
  const sp = useSearchParams(); const router = useRouter();
  const [q, setQ] = useState(sp.get("q") ?? ""); const [status, setStatus] = useState("active"); const [pr, setPr] = useState("all"); const [cat, setCat] = useState("all"); const [ver, setVer] = useState("all");
  const [sort, setSort] = useState<Sort>("priority"); const [page, setPage] = useState(1);
  useEffect(() => { setQ(sp.get("q") ?? ""); setPage(1); }, [sp]);
  useEffect(() => setPage(1), [status, pr, cat, ver, sort, q]);

  const rows = useMemo(() => {
    if (!state) return [];
    const s = q.trim().toLowerCase();
    return state.incidents.filter((i) => (status === "all" || (status === "active" ? ["reported", "triaged", "dispatched", "in_progress"].includes(i.status) : i.status === status))
      && (pr === "all" || i.priority === pr) && (cat === "all" || i.category === cat) && (ver === "all" || (ver === "escalated" ? Boolean(i.escalatedAt) && ["reported", "triaged", "dispatched", "in_progress"].includes(i.status) : i.verification === ver))
      && (!s || i.ref.toLowerCase().includes(s) || i.locality.toLowerCase().includes(s) || i.description.toLowerCase().includes(s)))
      .sort((a, b) => sort === "priority" ? urgencyOf(b) - urgencyOf(a) || b.createdAt.localeCompare(a.createdAt) : sort === "newest" ? b.createdAt.localeCompare(a.createdAt) : sort === "oldest" ? a.createdAt.localeCompare(b.createdAt) : b.affected - a.affected);
  }, [state, q, status, pr, cat, ver, sort]);
  const pages = Math.ceil(rows.length / PAGE); const view = rows.slice((page - 1) * PAGE, page * PAGE);

  return (
    <div>
      <PageHeader title="All Incidents" subtitle="Search, filter and sort every reported incident." actions={isDispatcher ? <Button variant="secondary" onClick={() => downloadExport("incidents")}><Download className="h-4 w-4" />Export CSV</Button> : undefined} />
      <Card>
        <div className="grid gap-2 border-b border-line p-3 sm:grid-cols-2 lg:grid-cols-[1fr_130px_130px_180px_150px_150px]">
          <div className="relative"><Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" /><Input className="pl-9" value={q} onChange={(e) => { setQ(e.target.value); router.replace(e.target.value ? `/incidents?q=${encodeURIComponent(e.target.value)}` : "/incidents"); }} placeholder="Search ref, location, description" aria-label="Search incidents" /></div>
          <Select aria-label="Status filter" value={status} onChange={(e) => setStatus(e.target.value)}><option value="active">Active</option><option value="all">All statuses</option>{Object.entries(INCIDENT_STATUSES).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</Select>
          <Select aria-label="Priority filter" value={pr} onChange={(e) => setPr(e.target.value)}><option value="all">All priorities</option>{Object.keys(PRIORITIES).map((k) => <option key={k}>{k}</option>)}</Select>
          <Select aria-label="Category filter" value={cat} onChange={(e) => setCat(e.target.value)}><option value="all">All categories</option>{CATEGORY_KEYS.map((k) => <option key={k} value={k}>{CATEGORIES[k].label}</option>)}</Select>
          <Select aria-label="Verification filter" value={ver} onChange={(e) => setVer(e.target.value)}><option value="all">Any verification</option><option value="unverified">Unverified</option><option value="verified">Verified</option><option value="disputed">Disputed</option><option value="escalated">Escalated</option></Select>
          <div className="relative"><ArrowUpDown className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" /><Select className="pl-9" aria-label="Sort" value={sort} onChange={(e) => setSort(e.target.value as Sort)}><option value="priority">Most urgent</option><option value="newest">Newest</option><option value="oldest">Oldest</option><option value="affected">Most affected</option></Select></div>
        </div>
        {loading ? <ListSkeleton /> : view.length === 0 ? <EmptyState icon={<SearchX className="h-5 w-5" />} title="No incidents found" body="Try a different search or clear the filters." action={<Button variant="secondary" size="sm" onClick={() => { setQ(""); setStatus("all"); setPr("all"); setCat("all"); setVer("all"); router.replace("/incidents"); }}>Clear filters</Button>} /> : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[980px] text-left text-sm">
              <thead className="border-b border-line text-[11px] uppercase tracking-wide text-muted"><tr><th className="px-4 py-2.5 font-medium">Incident</th><th className="px-2 py-2.5 font-medium">Category</th><th className="px-2 py-2.5 font-medium">Priority</th><th className="px-2 py-2.5 font-medium">Status</th><th className="px-2 py-2.5 font-medium">Verification</th><th className="px-2 py-2.5 font-medium">Location</th><th className="px-2 py-2.5 text-right font-medium">Affected</th><th className="px-4 py-2.5 text-right font-medium">Reported</th></tr></thead>
              <tbody>{view.map((i, idx) => (
                <motion.tr key={i.id} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: idx * 0.02, duration: 0.2 }} className="cursor-pointer border-b border-line/60 transition hover:bg-fg/3" onClick={() => router.push(`/incidents/${i.ref}`)}>
                  <td className="px-4 py-3"><Link href={`/incidents/${i.ref}`} className="font-mono text-xs font-semibold text-brand" onClick={(e) => e.stopPropagation()}>{i.ref}</Link>{i.demo && <DemoTag className="ml-2" />}</td>
                  <td className="px-2 py-3"><CategoryChip category={i.category} /></td><td className="px-2 py-3"><PriorityBadge priority={i.priority} urgency={urgencyOf(i)} /></td><td className="px-2 py-3"><StatusBadge status={i.status} /></td><td className="px-2 py-3"><div className="flex items-center gap-1"><VerificationBadge status={i.verification} />{i.escalatedAt && !["resolved", "merged"].includes(i.status) && <Badge tone="red">Escalated</Badge>}</div></td>
                  <td className="max-w-[200px] truncate px-2 py-3 text-muted">{i.locality}</td><td className="px-2 py-3 text-right font-mono text-xs">{i.affected}</td>
                  <td className="px-4 py-3 text-right font-mono text-[11px] text-muted" title={formatDateTime(i.createdAt)}>{timeAgo(i.createdAt)}</td></motion.tr>))}</tbody>
            </table>
          </div>)}
        <Pagination page={page} pages={pages} onPage={setPage} total={rows.length} />
      </Card>
    </div>
  );
}
export default function Incidents() { return <Suspense><Body /></Suspense>; }

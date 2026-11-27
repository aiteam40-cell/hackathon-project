"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { Brain, Cpu, GitMerge, Sparkles } from "lucide-react";
import { useOps } from "@/lib/client/ops";
import { isActive } from "@/lib/client/metrics";
import { api, act } from "@/lib/client/api";
import { PageHeader, Card, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Segmented } from "@/components/ui/fields";
import { Badge, CategoryChip, PriorityBadge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/misc";
import { DuplicatePairCard } from "@/components/ops/duplicate-review";
import { ListSkeleton } from "@/components/ops/skeletons";
import { PRIORITIES } from "@/lib/constants";
import { timeAgo } from "@/lib/format";

export default function AiPage() {
  const { state, loading, isDispatcher, refresh } = useOps();
  const [tab, setTab] = useState<"queue" | "dups">("queue"); const [busy, setBusy] = useState<string | null>(null);
  const queue = useMemo(() => (state?.incidents ?? []).filter(isActive).sort((a, b) => PRIORITIES[a.priority].rank - PRIORITIES[b.priority].rank || b.aiConfidence - a.aiConfidence), [state]);
  const dups = useMemo(() => [...(state?.duplicates ?? [])].sort((a, b) => (a.status === "pending" ? 0 : 1) - (b.status === "pending" ? 0 : 1) || b.score - a.score), [state]);
  const pending = dups.filter((d) => d.status === "pending").length;
  const claude = state?.integrations.ai === "claude";
  return (
    <div>
      <PageHeader title="AI Intelligence" subtitle="Prioritisation, duplicate detection and summaries. Decision support only — humans confirm every priority, merge and dispatch." />
      <div className="mb-4 grid gap-3 md:grid-cols-3">
        <Card className="p-4"><div className="flex items-center gap-3"><span className="grid h-10 w-10 place-items-center rounded-lg bg-brand/15 text-brand"><Cpu className="h-5 w-5" /></span><div><p className="text-xs text-muted">Analysis engine</p><p className="font-semibold">{claude ? "Claude (structured JSON)" : "Rule-based fallback"}</p></div></div><p className="mt-2 text-[11px] text-muted">{claude ? "Claude runs server-side; any failure falls back to transparent rules." : "No ANTHROPIC_API_KEY configured (or AI disabled in Settings). Scoring is deterministic and fully explained."}</p></Card>
        <Card className="p-4"><p className="text-xs text-muted">Analysed active incidents</p><p className="mt-1 font-mono text-3xl font-bold">{queue.length}</p><p className="text-[11px] text-muted">{queue.filter((i) => i.aiSource === "claude").length} by Claude · {queue.filter((i) => i.aiSource === "rules").length} by rules</p></Card>
        <Card className="p-4"><p className="text-xs text-muted">Duplicate reviews pending</p><p className="mt-1 font-mono text-3xl font-bold text-warn">{pending}</p><p className="text-[11px] text-muted">Merges require human confirmation</p></Card>
      </div>
      <Card>
        <div className="border-b border-line p-3"><Segmented value={tab} onChange={setTab} options={[{ value: "queue", label: "Priority queue", count: queue.length }, { value: "dups", label: "Duplicate review", count: pending }]} /></div>
        {loading ? <ListSkeleton /> : tab === "queue" ? (queue.length === 0 ? <EmptyState icon={<Brain className="h-5 w-5" />} title="Nothing to analyse" /> : (
          <ul className="divide-y divide-line">{queue.map((i) => (
            <li key={i.id} className="grid gap-3 p-4 lg:grid-cols-[170px_1fr_auto]">
              <div className="space-y-1.5"><div className="flex items-center gap-2"><Link href={`/incidents/${i.ref}`} className="font-mono text-sm font-bold text-brand">{i.ref}</Link><PriorityBadge priority={i.priority} /></div><CategoryChip category={i.category} /><p className="font-mono text-[11px] text-muted">{timeAgo(i.createdAt)}</p></div>
              <div className="min-w-0 space-y-1.5"><p className="flex gap-1.5 text-sm"><Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand" />{i.aiSummary}</p><p className="text-xs text-muted">{i.aiReasoning}</p><div className="flex flex-wrap items-center gap-1.5"><Badge tone={i.aiSource === "claude" ? "blue" : "neutral"}>{i.aiSource === "claude" ? "Claude" : "Rules"}</Badge><Badge>{Math.round(i.aiConfidence * 100)}% confidence</Badge>{i.aiFactors.slice(0, 2).map((f) => <Badge key={f}>{f.replace(/\s*\(.*\)$/, "")}</Badge>)}</div></div>
              {isDispatcher && <Button size="sm" variant="outline" loading={busy === i.id} onClick={async () => { setBusy(i.id); await act(() => api(`/api/incidents/${i.id}/ai`, { method: "POST", body: {} }), "Analysis refreshed"); setBusy(null); void refresh(); }}>Re-run analysis</Button>}
            </li>))}</ul>)) : (dups.length === 0 ? <EmptyState icon={<GitMerge className="h-5 w-5" />} title="No duplicate suggestions" /> : <div className="space-y-3 p-4">{dups.map((d) => <DuplicatePairCard key={d.id} d={d} />)}</div>)}
      </Card>
    </div>
  );
}

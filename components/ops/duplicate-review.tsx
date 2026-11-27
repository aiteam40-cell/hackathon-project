"use client";
import { useState } from "react";
import Link from "next/link";
import { GitMerge, Search, Split } from "lucide-react";
import { Card, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge, CategoryChip, PriorityBadge } from "@/components/ui/badge";
import { Dialog } from "@/components/ui/dialog";
import { api, act } from "@/lib/client/api";
import { useOps } from "@/lib/client/ops";
import { formatDistance, formatMinutes } from "@/lib/format";
import type { DuplicatePair } from "@/lib/types";

export function DuplicatePairCard({ d }: { d: DuplicatePair }) {
  const { state, isDispatcher, refresh } = useOps();
  const [confirm, setConfirm] = useState(false); const [busy, setBusy] = useState<string | null>(null);
  const a = state?.incidents.find((i) => i.id === d.incidentId); const b = state?.incidents.find((i) => i.id === d.otherId);
  if (!a || !b) return null;
  const act_ = async (action: "merge" | "separate" | "investigate") => { setBusy(action); const ok = await act(() => api(`/api/duplicates/${d.id}`, { body: { action } }), action === "merge" ? `${a.ref} merged into ${b.ref}` : action === "separate" ? "Marked as separate incidents" : "Flagged for investigation"); setBusy(null); if (ok) { setConfirm(false); void refresh(); } };
  const pending = d.status === "pending" || d.status === "investigating";
  return (
    <div className="rounded-lg border border-line bg-bg2 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 font-mono text-sm"><Link href={`/incidents/${a.ref}`} className="text-brand hover:underline">{a.ref}</Link><span className="text-muted">↔</span><Link href={`/incidents/${b.ref}`} className="text-brand hover:underline">{b.ref}</Link></div>
        <Badge tone={d.status === "pending" ? "amber" : d.status === "merged" ? "green" : "neutral"}>{d.status === "pending" ? "Possible duplicate" : d.status === "investigating" ? "Investigating" : d.status === "merged" ? "Merged" : "Separate incidents"}</Badge>
      </div>
      <div className="mt-3 grid gap-3 sm:grid-cols-[100px_1fr]">
        <div className="rounded-md bg-elev p-3 text-center"><p className="font-mono text-2xl font-bold">{Math.round(d.score * 100)}%</p><p className="text-[10px] text-muted">similarity</p></div>
        <div><div className="flex flex-wrap gap-x-4 gap-y-1 font-mono text-xs text-muted"><span>Distance {formatDistance(d.distanceM)}</span><span>Time Δ {formatMinutes(d.timeDiffMin)}</span></div>
          <ul className="mt-2 flex flex-wrap gap-1.5">{d.matches.map((m) => <li key={m}><Badge>{m}</Badge></li>)}</ul></div>
      </div>
      <div className="mt-3 grid gap-2 text-xs sm:grid-cols-2">{[a, b].map((i) => <div key={i.id} className="rounded-md border border-line p-2"><div className="flex items-center justify-between"><CategoryChip category={i.category} label={false} /><span className="font-mono">{i.ref}</span><PriorityBadge priority={i.priority} /></div><p className="mt-1 line-clamp-2 text-muted">{i.description}</p></div>)}</div>
      {isDispatcher && pending && (
        <div className="mt-3 flex flex-wrap gap-2">
          <Button size="sm" onClick={() => setConfirm(true)}><GitMerge className="h-3.5 w-3.5" />Merge reports</Button>
          <Button size="sm" variant="secondary" loading={busy === "separate"} onClick={() => act_("separate")}><Split className="h-3.5 w-3.5" />Mark separate</Button>
          {d.status === "pending" && <Button size="sm" variant="outline" loading={busy === "investigate"} onClick={() => act_("investigate")}><Search className="h-3.5 w-3.5" />Investigate further</Button>}
        </div>)}
      {d.reviewedBy && <p className="mt-2 text-[11px] text-muted">Reviewed by {d.reviewedBy}</p>}
      <Dialog open={confirm} onOpenChange={setConfirm} title="Confirm merge" description="Merging requires human confirmation and is recorded in the audit log.">
        <p className="text-sm text-muted">Merge <b className="font-mono text-fg">{a.ref}</b> into <b className="font-mono text-fg">{b.ref}</b>? Active assignments and attachments move to {b.ref}. The newer report stays visible as “merged”.</p>
        <div className="mt-4 flex justify-end gap-2"><Button variant="ghost" onClick={() => setConfirm(false)}>Cancel</Button><Button loading={busy === "merge"} onClick={() => act_("merge")}>Confirm merge</Button></div>
      </Dialog>
    </div>
  );
}

export function DuplicateReview({ dups, currentId }: { dups: DuplicatePair[]; currentId: string }) {
  void currentId;
  return (<Card><CardHeader title="Possible duplicate reports" subtitle="Never merged automatically — a coordinator must confirm" /><div className="space-y-3 p-4">{dups.map((d) => <DuplicatePairCard key={d.id} d={d} />)}</div></Card>);
}

"use client";
import Link from "next/link";
import { History, Lightbulb } from "lucide-react";
import { similarCases } from "@/lib/ai/similar";
import { RESOURCE_TYPES } from "@/lib/constants";
import type { Assignment, Incident, Resource } from "@/lib/types";

const fmt = (m: number | null) => (m == null ? "—" : m < 90 ? `${m} min` : `${Math.round(m / 60)} h`);

/** AI Case Recall — "how did we handle this last time?" from resolved incidents on the board. */
export function SimilarCases({ inc, incidents, assignments, resources }: { inc: Incident; incidents: Incident[]; assignments: Assignment[]; resources: Resource[] }) {
  const cases = similarCases(inc, incidents, assignments, resources);
  const units = [...new Set(cases.flatMap((c) => c.units))];
  return (
    <div className="space-y-2">
      <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-brand"><History className="h-3.5 w-3.5" />AI Case Recall · similar past incidents</p>
      {!cases.length ? <p className="text-xs text-muted">No closely matching resolved incidents yet. Sentinel learns from every case you close.</p> : <>
        {units.length > 0 && <p className="flex items-start gap-2 rounded-xl border border-brand/30 bg-brand/5 p-2.5 text-xs"><Lightbulb className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand" /><span>Similar cases were handled with <b>{units.map((u) => RESOURCE_TYPES[u]?.label ?? u).join(" + ")}</b>. Median time to close: <b>{fmt(median(cases.map((c) => c.resolveMin)))}</b>.</span></p>}
        <ul className="space-y-2">
          {cases.map((c) => (
            <li key={c.incident.id} className="rounded-xl border border-line p-3 text-sm">
              <div className="flex items-center justify-between gap-2"><Link href={`/incidents/${c.incident.id}`} className="font-mono text-xs font-semibold text-brand hover:underline">{c.incident.ref}</Link><span className="text-[11px] text-muted">{Math.round(c.score * 100)}% match</span></div>
              <p className="mt-1 line-clamp-2 text-xs">{c.incident.aiSummary}</p>
              <p className="mt-1.5 text-[11px] text-muted">First response {fmt(c.firstResponseMin)} · closed in {fmt(c.resolveMin)}{c.units.length ? ` · ${c.units.map((u) => RESOURCE_TYPES[u]?.label ?? u).join(", ")}` : ""}</p>
              {c.notes[0] && <p className="mt-1 rounded-md bg-bg2 px-2 py-1 text-[11px] italic">“{c.notes[0].slice(0, 140)}”</p>}
              <p className="mt-1 text-[10px] text-muted">Why: {c.why.join(" · ")}</p>
            </li>))}
        </ul></>}
    </div>
  );
}
function median(xs: (number | null)[]) { const v = xs.filter((x): x is number => x != null).sort((a, b) => a - b); return v.length ? v[Math.floor(v.length / 2)] : null; }

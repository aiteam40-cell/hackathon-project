"use client";
import { useState } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "motion/react";
import { AlertTriangle, BadgeCheck, CheckCircle2, ChevronDown, Megaphone, Radar, ShieldQuestion, Sparkles, X } from "lucide-react";
import { useOps } from "@/lib/client/ops";
import { api, act } from "@/lib/client/api";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog } from "@/components/ui/dialog";
import { Field, Textarea } from "@/components/ui/fields";
import { timeAgo } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { AreaCluster, AreaEvent } from "@/lib/types";
import { lintAdvisory } from "@/lib/ai/similar";

const LEVEL = { strong: { tone: "red" as const, label: "Strong evidence" }, likely: { tone: "amber" as const, label: "Likely" }, emerging: { tone: "neutral" as const, label: "Emerging — keep watching" } };
const FACTOR_LABEL: Record<keyof AreaCluster["factors"], string> = { sources: "Independent reporters", compact: "Close together", time: "Same time window", text: "Descriptions agree", verified: "Verified by a person" };

/**
 * AI area-wide event detection, presented as evidence for a human decision.
 * Nothing is linked, merged or published until a coordinator confirms.
 */
export function AreaEvents({ onFocus }: { onFocus?: (c: { lat: number; lng: number }) => void }) {
  const { state, isDispatcher, refresh } = useOps();
  const [open, setOpen] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<AreaCluster | null>(null);
  const [dismiss, setDismiss] = useState<AreaCluster | null>(null);
  if (!state) return null;
  const pending = state.areaClusters.filter((c) => !c.extendsEventId);
  const extending = state.areaClusters.filter((c) => c.extendsEventId);
  const active = state.areaEvents.filter((e) => e.status === "confirmed");
  const ref = (id: string) => state.incidents.find((i) => i.id === id);

  if (!pending.length && !active.length) return (
    <p className="mt-3 flex items-center gap-2 rounded-xl border border-line bg-card px-4 py-2.5 text-xs text-muted"><Radar className="h-3.5 w-3.5 text-brand" />
      AI area watch: no area-wide pattern right now. It needs 3+ independent reports of the same problem within 1.5 km and 3 hours before suggesting one.</p>
  );

  return (
    <section className="mt-4 space-y-3" aria-label="Area-wide events">
      {pending.map((c) => {
        const expanded = open === c.key;
        return (
          <motion.div key={c.key} layout initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
            <Card className="relative overflow-hidden border-warn/35">
              <div aria-hidden className="pointer-events-none absolute -left-24 -top-24 h-64 w-64 rounded-full bg-warn/10 blur-3xl" />
              <div className="relative flex flex-wrap items-start gap-4 p-4">
                <span className="relative grid h-12 w-12 shrink-0 place-items-center rounded-full bg-warn/15 text-warn">
                  <span className="absolute inset-0 animate-ping rounded-full bg-warn/20 [animation-duration:2.4s]" /><Radar className="relative h-6 w-6" /></span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone="amber"><Sparkles className="h-3 w-3" />AI · area pattern</Badge><Badge tone={LEVEL[c.level].tone}>{LEVEL[c.level].label} · {Math.round(c.confidence * 100)}%</Badge>
                    <span className="text-[11px] text-muted">needs your review</span>
                  </div>
                  <h3 className="mt-1.5 text-base font-semibold">Possible area-wide {c.label} around {c.areaName}</h3>
                  <p className="mt-1 text-sm text-muted">{c.reasoning}</p>
                  <div className="mt-3 grid grid-cols-3 gap-2 sm:max-w-md">
                    {[[c.incidentIds.length, "incidents"], [c.sources, "reporters"], [c.affected, "affected"]].map(([n, l]) => (
                      <div key={l as string} className="rounded-lg bg-bg2 px-3 py-2"><p className="font-mono text-lg font-bold">{n}</p><p className="text-[11px] text-muted">{l}</p></div>))}
                  </div>
                </div>
                <div className="flex w-full flex-wrap gap-2 sm:w-auto sm:flex-col">
                  {isDispatcher && <Button onClick={() => setConfirm(c)} className="flex-1"><CheckCircle2 className="h-4 w-4" />Review &amp; confirm</Button>}
                  <Button variant="secondary" onClick={() => onFocus?.(c.center)} className="flex-1">Show on map</Button>
                  {isDispatcher && <Button variant="ghost" onClick={() => setDismiss(c)} className="flex-1"><X className="h-4 w-4" />Not one event</Button>}
                </div>
              </div>
              <button onClick={() => setOpen(expanded ? null : c.key)} aria-expanded={expanded} className="relative flex w-full items-center justify-between border-t border-line px-4 py-2.5 text-xs font-medium text-muted hover:text-fg">
                Evidence, caveats and the {c.incidentIds.length} reports<ChevronDown className={cn("h-4 w-4 transition-transform", expanded && "rotate-180")} /></button>
              <AnimatePresence initial={false}>
                {expanded && (
                  <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
                    <div className="grid gap-4 border-t border-line p-4 lg:grid-cols-3">
                      <div>
                        <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-muted">Why the AI thinks so</p>
                        <ul className="space-y-1.5 text-sm">{c.evidence.map((e) => <li key={e} className="flex gap-2"><BadgeCheck className="mt-0.5 h-4 w-4 shrink-0 text-ok" />{e}</li>)}</ul>
                        {c.caveats.length > 0 && <><p className="mb-2 mt-4 text-[11px] font-semibold uppercase tracking-wider text-warn">Check before confirming</p>
                          <ul className="space-y-1.5 text-sm">{c.caveats.map((e) => <li key={e} className="flex gap-2"><ShieldQuestion className="mt-0.5 h-4 w-4 shrink-0 text-warn" />{e}</li>)}</ul></>}
                      </div>
                      <div>
                        <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-muted">Confidence breakdown</p>
                        <ul className="space-y-2">{(Object.keys(c.factors) as (keyof AreaCluster["factors"])[]).map((k, i) => (
                          <li key={k}><div className="flex justify-between text-xs"><span>{FACTOR_LABEL[k]}</span><span className="font-mono text-muted">{Math.round(c.factors[k] * 100)}%</span></div>
                            <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-elev"><motion.div className="h-full rounded-full bg-brand" initial={{ width: 0 }} animate={{ width: `${c.factors[k] * 100}%` }} transition={{ duration: 0.7, delay: i * 0.06 }} /></div></li>))}</ul>
                      </div>
                      <div>
                        <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-muted">The reports</p>
                        <ul className="space-y-1.5">{c.incidentIds.map((id) => { const i = ref(id); return i && (
                          <li key={id}><Link href={`/incidents/${i.ref}`} className="block rounded-lg border border-line px-3 py-2 text-xs transition hover:border-fg/20"><span className="flex justify-between"><span className="font-mono font-semibold text-brand">{i.ref}</span><span className="text-muted">{timeAgo(i.createdAt)}{i.verification === "verified" ? " · verified" : ""}</span></span><span className="mt-0.5 line-clamp-1 text-muted">{i.description}</span></Link></li>); })}</ul>
                      </div>
                    </div>
                  </motion.div>)}
              </AnimatePresence>
            </Card>
          </motion.div>);
      })}

      {active.map((e) => {
        const more = extending.find((c) => c.extendsEventId === e.id);
        return (
          <Card key={e.id} className="flex flex-wrap items-center gap-3 border-crit/30 p-4">
            <span className="grid h-10 w-10 place-items-center rounded-full bg-crit/12 text-crit"><AlertTriangle className="h-5 w-5" /></span>
            <div className="min-w-0 flex-1">
              <p className="flex flex-wrap items-center gap-2 text-sm font-semibold"><span className="font-mono">{e.ref}</span>Area-wide {e.label} · {e.areaName}{e.publicAlert && <Badge tone="red"><Megaphone className="h-3 w-3" />Public alert live</Badge>}</p>
              <p className="text-xs text-muted">{e.incidentIds.length} linked incidents · confirmed by {e.decidedBy} {timeAgo(e.decidedAt)}{e.note ? ` · “${e.note}”` : ""}</p>
              {more && <p className="mt-1 text-xs font-medium text-warn">AI: {more.newIncidentIds!.length} new report(s) in the same area may belong to this event.</p>}
            </div>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="secondary" onClick={() => onFocus?.(e.center)}>Map</Button>
              {isDispatcher && more && <Button size="sm" onClick={async () => { await act(() => api(`/api/area-events/${e.id}`, { method: "PATCH", body: { action: "add", incidentIds: more.newIncidentIds } }), "Reports linked to the area event"); void refresh(); }}>Link {more.newIncidentIds!.length} new</Button>}
              {isDispatcher && e.publicAlert && <Button size="sm" variant="ghost" onClick={async () => { await act(() => api(`/api/area-events/${e.id}`, { method: "PATCH", body: { action: "unpublish" } }), "Public alert removed"); void refresh(); }}>Remove alert</Button>}
              {isDispatcher && <Button size="sm" variant="success" onClick={async () => { await act(() => api(`/api/area-events/${e.id}`, { method: "PATCH", body: { action: "resolve" } }), `${e.ref} marked over`); void refresh(); }}>Mark over</Button>}
            </div>
          </Card>);
      })}

      {confirm && <ConfirmDialog c={confirm} onClose={() => setConfirm(null)} onDone={refresh} />}
      {dismiss && <DismissDialog c={dismiss} onClose={() => setDismiss(null)} onDone={refresh} />}
    </section>
  );
}

function ConfirmDialog({ c, onClose, onDone }: { c: AreaCluster; onClose: () => void; onDone: () => void }) {
  const [note, setNote] = useState(""); const [pub, setPub] = useState(false); const [checked, setChecked] = useState(false); const [busy, setBusy] = useState(false);
  const [adv, setAdv] = useState(c.family === "water" ? `Flooding reported around ${c.areaName}. Move to higher floors, avoid low-lying roads and stay away from fallen wires.` : `${c.label[0].toUpperCase()}${c.label.slice(1)} reported around ${c.areaName}. Follow instructions from emergency services and avoid the area if you can.`);
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()} title={`Confirm area-wide ${c.label} around ${c.areaName}?`} description="This links the reports as one situation so they can be handled together. Each incident keeps its own response.">
      <div className="space-y-3">
        <ul className="rounded-lg bg-bg2 p-3 text-xs text-muted">{c.evidence.slice(0, 4).map((e) => <li key={e}>• {e}</li>)}</ul>
        {c.caveats.length > 0 && <p className="rounded-lg border border-warn/30 bg-warn/8 p-3 text-xs text-warn">{c.caveats.join(" · ")}</p>}
        <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-0.5 h-4 w-4 accent-[#f45d0e]" checked={checked} onChange={(e) => setChecked(e.target.checked)} />I have reviewed the evidence and the reports, and they describe the same situation.</label>
        <Field label="How did you confirm it? (optional)"><Textarea value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Verified with the ward control room; two callers confirmed" /></Field>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="h-4 w-4 accent-[#f45d0e]" checked={pub} onChange={(e) => setPub(e.target.checked)} />Publish a public alert on the Sentinel home page</label>
        {pub && <Field label="Public advisory" hint="Shown to everyone. No names, addresses or report details are published."><Textarea value={adv} onChange={(e) => setAdv(e.target.value)} /></Field>}
        {pub && <AdvisoryCheck text={adv} />}
        <div className="flex justify-end gap-2"><Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button disabled={!checked || (pub && lintAdvisory(adv).some((l) => l.level === "block"))} loading={busy} onClick={async () => { setBusy(true); const ok = await act(() => api("/api/area-events", { body: { key: c.key, action: "confirm", note, publicAlert: pub, advisory: pub ? adv : undefined } }), "Area-wide event confirmed"); setBusy(false); if (ok) { onDone(); onClose(); } }}>Confirm event</Button></div>
      </div>
    </Dialog>
  );
}

function DismissDialog({ c, onClose, onDone }: { c: AreaCluster; onClose: () => void; onDone: () => void }) {
  const [reason, setReason] = useState(""); const [busy, setBusy] = useState(false);
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()} title="Not one area-wide event?" description="The pattern is hidden. If two or more new reports arrive in the same area, the AI will suggest it again.">
      <Field label="Reason" hint="Recorded in the audit log"><Textarea value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Separate problems in different buildings" /></Field>
      <div className="mt-3 flex justify-end gap-2"><Button variant="ghost" onClick={onClose}>Cancel</Button>
        <Button variant="secondary" disabled={reason.trim().length < 5} loading={busy} onClick={async () => { setBusy(true); const ok = await act(() => api("/api/area-events", { body: { key: c.key, action: "dismiss", note: reason } }), "Pattern dismissed"); setBusy(false); if (ok) { onDone(); onClose(); } }}>Dismiss</Button></div>
    </Dialog>
  );
}

/** AI Advisory Guard: blocks personal data in public alerts and nudges toward calm, actionable wording. */
function AdvisoryCheck({ text }: { text: string }) {
  const issues = lintAdvisory(text);
  if (!issues.length) return <p className="flex items-center gap-1.5 text-xs text-ok"><CheckCircle2 className="h-3.5 w-3.5" />AI Advisory Guard: no personal data, clear action, calm tone.</p>;
  return <ul className="space-y-1 rounded-lg border border-line bg-bg2 p-2.5 text-xs">{issues.map((i) => <li key={i.msg} className={cn("flex gap-1.5", i.level === "block" ? "text-crit" : "text-warn")}><AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" /><span><b>{i.level === "block" ? "Must fix:" : "Suggestion:"}</b> {i.msg}</span></li>)}</ul>;
}

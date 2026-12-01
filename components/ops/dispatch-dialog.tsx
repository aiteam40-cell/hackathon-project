"use client";
import { useEffect, useMemo, useState } from "react";
import { motion } from "motion/react";
import { CheckCircle2, Info, MapPin, Send, ShieldAlert } from "lucide-react";
import { Dialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input, Segmented, Textarea } from "@/components/ui/fields";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/misc";
import { Icon } from "@/lib/icons";
import { CATEGORIES, RESOURCE_TYPES } from "@/lib/constants";
import { recommendResources, recommendVolunteers, volunteersAllowed } from "@/lib/ai/recommend";
import { api, act } from "@/lib/client/api";
import { useOps } from "@/lib/client/ops";
import { cn } from "@/lib/utils";
import type { Incident } from "@/lib/types";

export function DispatchDialog({ incident, open, onClose, preselect }: { incident: Incident; open: boolean; onClose: () => void; preselect?: string }) {
  const { state, refresh } = useOps();
  const [tab, setTab] = useState<"units" | "volunteers">("units");
  const [pick, setPick] = useState<string | null>(null);
  const [vpick, setVpick] = useState<string | null>(null);
  const [notes, setNotes] = useState("");
  const [title, setTitle] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  const recs = useMemo(() => (state ? recommendResources(incident, state.resources, 8) : []), [state, incident]);
  const vrecs = useMemo(() => (state ? recommendVolunteers(incident, state.volunteers, 8) : []), [state, incident]);
  const vAllowed = volunteersAllowed(incident);
  const critical = incident.priority === "P0";
  useEffect(() => { if (open) { setTab("units"); setPick(preselect ?? null); setVpick(null); setNotes(""); setConfirmed(false); setDone(null); setTitle(`Assist at ${incident.locality}: ${CATEGORIES[incident.category].label.toLowerCase()}`); } }, [open, preselect, incident.locality, incident.category]);
  const chosen = recs.find((r) => r.resource.id === pick);
  const vchosen = vrecs.find((r) => r.volunteer.id === vpick);

  const finish = (msg: string) => { setDone(msg); void refresh(); setTimeout(onClose, 1000); };
  const confirmUnit = async () => {
    if (!pick) return;
    setBusy(true);
    const ok = await act(() => api("/api/dispatch/assign", { body: { incidentId: incident.id, resourceId: pick, notes: notes || undefined, confirmCritical: confirmed } }), `${chosen?.resource.name ?? "Resource"} assigned to ${incident.ref}`);
    setBusy(false);
    if (ok) finish("Assignment saved · responder notified"); else void refresh();
  };
  const offerVolunteer = async () => {
    if (!vchosen) return;
    setBusy(true);
    const ok = await act(() => api(`/api/incidents/${incident.id}/volunteer-tasks`, { body: { title, requiredSkill: vchosen.matched[0], risk: vchosen.risk, volunteerId: vchosen.volunteer.id } }), `Task offered to ${vchosen.volunteer.name.split(" ")[0]}`);
    setBusy(false);
    if (ok) finish("Task offered · volunteer notified");
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()} title={`Smart dispatch · ${incident.ref}`} description="Recommendations are decision support only. Nothing is dispatched until you confirm." className="max-w-xl">
      {done ? (
        <motion.div initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: "spring", stiffness: 400, damping: 20 }} className="flex flex-col items-center gap-2 py-10 text-ok"><CheckCircle2 className="h-12 w-12" /><p className="font-semibold">Confirmed</p><p className="text-xs text-muted">{done} · timeline updated</p></motion.div>
      ) : (
        <>
          {incident.aiTeams.length > 0 && (
            <p className="mb-3 rounded-lg bg-elev px-3 py-2 text-xs text-muted">AI suggests team types: {incident.aiTeams.map((t) => RESOURCE_TYPES[t].label).join(" · ")}</p>
          )}
          <Segmented className="mb-3" value={tab} onChange={setTab} options={[{ value: "units", label: "Response units", count: recs.length }, { value: "volunteers", label: "Volunteers", count: vrecs.length }]} />

          {tab === "units" ? (
            <>
              {recs.length === 0 ? <EmptyState icon={<Info className="h-5 w-5" />} title="No suitable units available" body="All matching units are busy or offline. Check Resource Dispatch for status." /> : (
                <ul className="max-h-72 space-y-2 overflow-y-auto pr-1" role="radiogroup" aria-label="Recommended response units">
                  {recs.map((r, idx) => (
                    <li key={r.resource.id}>
                      <button role="radio" aria-checked={pick === r.resource.id} onClick={() => setPick(r.resource.id)} className={cn("w-full rounded-lg border p-3 text-left transition duration-200", pick === r.resource.id ? "border-brand bg-brand/10" : "border-line bg-bg2 hover:border-fg/20")}>
                        <div className="flex items-center justify-between gap-2">
                          <span className="flex items-center gap-2 text-sm font-medium"><span className="grid h-7 w-7 place-items-center rounded-md" style={{ background: `${RESOURCE_TYPES[r.resource.type].color}22`, color: RESOURCE_TYPES[r.resource.type].color }}><Icon name={RESOURCE_TYPES[r.resource.type].icon} className="h-4 w-4" /></span>{r.resource.name}</span>
                          <span className="flex items-center gap-2">{idx === 0 && <Badge tone="blue">Top match</Badge>}<span className="font-mono text-xs text-muted">{Math.round(r.score * 100)}</span></span>
                        </div>
                        <p className="mt-1.5 font-mono text-[11px] text-muted">{r.distanceKm} km · ETA ~{r.etaMin} min · {r.resource.id}</p>
                        <div className="mt-1.5 flex flex-wrap gap-1">{r.resource.capabilities.map((c) => <Badge key={c}>{c}</Badge>)}</div>
                        {pick === r.resource.id && <ul className="mt-2 list-disc space-y-0.5 pl-4 text-[11px] text-muted">{r.reasons.map((x) => <li key={x}>{x}</li>)}</ul>}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              <Textarea className="mt-3 min-h-16" placeholder="Optional instructions for the responder" value={notes} onChange={(e) => setNotes(e.target.value)} aria-label="Dispatch notes" />
              {critical && (
                <label className="mt-3 flex items-start gap-2.5 rounded-lg border border-crit/30 bg-crit/8 p-3 text-xs">
                  <input type="checkbox" className="mt-0.5 h-4 w-4 accent-[var(--c-crit)]" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} />
                  <span><b className="flex items-center gap-1 text-crit"><ShieldAlert className="h-3.5 w-3.5" />Critical (P0) — human confirmation required</b>I have reviewed the AI assessment ({Math.round(incident.aiConfidence * 100)}% confidence){incident.verification !== "verified" ? " and understand this report is not yet verified" : ""}, and I authorise this dispatch.</span>
                </label>
              )}
              <p className="mt-2 text-[11px] text-muted">Confirming records an assignment in Sentinel and notifies the responder role. It does not contact any external emergency service.</p>
              <div className="mt-4 flex justify-end gap-2"><Button variant="ghost" onClick={onClose}>Cancel</Button><Button disabled={!pick || (critical && !confirmed)} loading={busy} onClick={confirmUnit}><Send className="h-4 w-4" />Confirm assignment</Button></div>
            </>
          ) : (
            <>
              {!vAllowed.ok ? <EmptyState icon={<ShieldAlert className="h-5 w-5" />} title="Volunteers not offered for this incident" body={vAllowed.reason} /> : vrecs.length === 0 ? <EmptyState icon={<Info className="h-5 w-5" />} title="No matching volunteers available" body="No available volunteers have the skills this incident needs." /> : (
                <>
                  <ul className="max-h-60 space-y-2 overflow-y-auto pr-1" role="radiogroup" aria-label="Recommended volunteers">
                    {vrecs.map((r, idx) => (
                      <li key={r.volunteer.id}>
                        <button role="radio" aria-checked={vpick === r.volunteer.id} onClick={() => setVpick(r.volunteer.id)} className={cn("w-full rounded-lg border p-3 text-left transition duration-200", vpick === r.volunteer.id ? "border-brand bg-brand/10" : "border-line bg-bg2 hover:border-fg/20")}>
                          <div className="flex items-center justify-between gap-2"><span className="text-sm font-medium">{r.volunteer.name}</span><span className="flex items-center gap-2">{idx === 0 && <Badge tone="blue">Top match</Badge>}<span className="font-mono text-xs text-muted">{Math.round(r.score * 100)}</span></span></div>
                          <p className="mt-1 flex items-center gap-1 text-[11px] text-muted"><MapPin className="h-3 w-3" />{r.volunteer.serviceArea} · ~{r.distanceKm} km (approximate)</p>
                          <div className="mt-1.5 flex flex-wrap gap-1">{r.volunteer.skills.map((s) => <Badge key={s} tone={r.matched.includes(s) ? "green" : "neutral"}>{s}</Badge>)}{r.volunteer.verified && <Badge tone="blue">Verified</Badge>}</div>
                          {vpick === r.volunteer.id && <ul className="mt-2 list-disc space-y-0.5 pl-4 text-[11px] text-muted">{r.reasons.map((x) => <li key={x}>{x}</li>)}</ul>}
                        </button>
                      </li>
                    ))}
                  </ul>
                  <label className="mt-3 block text-xs font-medium text-muted">Task description<Input className="mt-1.5" value={title} onChange={(e) => setTitle(e.target.value)} /></label>
                  <p className="mt-2 text-[11px] text-muted">The volunteer receives an offer and can accept or decline. Exact volunteer locations are never shown.</p>
                  <div className="mt-4 flex justify-end gap-2"><Button variant="ghost" onClick={onClose}>Cancel</Button><Button disabled={!vpick || title.trim().length < 5} loading={busy} onClick={offerVolunteer}><Send className="h-4 w-4" />Offer task</Button></div>
                </>
              )}
            </>
          )}
        </>
      )}
    </Dialog>
  );
}

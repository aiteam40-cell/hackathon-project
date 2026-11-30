"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { motion } from "motion/react";
import { Check, Sparkles, Truck, UserPlus, Wand2, X } from "lucide-react";
import { toast } from "sonner";
import { Dialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useOps } from "@/lib/client/ops";
import { api } from "@/lib/client/api";
import { burst } from "@/lib/client/burst";
import { planDispatch, type PlanRow } from "@/lib/assistant/optimizer";
import { CATEGORIES } from "@/lib/constants";
import { cn } from "@/lib/utils";

/** AI Dispatch Optimizer dialog: one plan for every uncovered incident; approve rows individually or all at once. */
export function DispatchOptimizer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { state, refresh } = useOps();
  const plan = useMemo(() => (state && open ? planDispatch(state) : { rows: [], uncovered: [] }), [state, open]);
  const [status, setStatus] = useState<Record<string, "done" | "skip" | "busy" | "error">>({});
  const key = (r: PlanRow) => `${r.incident.id}:${r.id}`;
  const approve = async (r: PlanRow) => {
    setStatus((s) => ({ ...s, [key(r)]: "busy" }));
    try {
      if (r.kind === "unit") await api("/api/dispatch/assign", { body: { incidentId: r.incident.id, resourceId: r.id, notes: "Planned by the AI Dispatch Optimizer, approved by dispatcher", confirmCritical: true } });
      else await api(`/api/incidents/${r.incident.id}/volunteer-tasks`, { body: { title: `Assist at ${CATEGORIES[r.incident.category].label.toLowerCase()} — ${r.incident.locality}`, requiredSkill: r.skill ?? "First Aid", risk: r.risk ?? "standard", volunteerId: r.id } });
      setStatus((s) => ({ ...s, [key(r)]: "done" })); return true;
    } catch (e) { toast.error(`${r.incident.ref}: ${(e as Error).message}`); setStatus((s) => ({ ...s, [key(r)]: "error" })); return false; }
  };
  const pending = plan.rows.filter((r) => !status[key(r)]);
  const approveAll = async (el: HTMLElement) => {
    let ok = 0; for (const r of pending) if (await approve(r)) ok++;
    toast.success(`${ok} dispatch${ok === 1 ? "" : "es"} approved`); if (ok) burst(el); void refresh();
  };
  const close = () => { setStatus({}); onClose(); };
  return (
    <Dialog open={open} onOpenChange={(o) => !o && close()} title="AI Dispatch Optimizer" description="One plan for every incident nobody is covering yet — most urgent first, no unit booked twice. Nothing is sent until you approve." className="max-w-3xl">
      {plan.rows.length === 0 && plan.uncovered.length === 0 ? <p className="rounded-xl bg-ok/10 p-4 text-sm text-ok">Every active incident already has someone on it. Nothing to plan.</p> : (
        <div className="max-h-[55vh] space-y-2 overflow-y-auto pr-1">
          {plan.rows.map((r, n) => { const st = status[key(r)]; return (
            <motion.div key={key(r)} initial={{ opacity: 0, x: -8 }} animate={{ opacity: st === "skip" ? 0.4 : 1, x: 0 }} transition={{ delay: n * 0.03 }}
              className={cn("flex flex-wrap items-center gap-3 rounded-xl border p-3", st === "done" ? "border-ok/40 bg-ok/5" : "border-line bg-bg2")}>
              <span className={cn("grid h-10 w-12 shrink-0 place-items-center rounded-lg font-mono text-xs font-bold", r.incident.urgency >= 8 ? "bg-crit/15 text-crit" : r.incident.urgency >= 6 ? "bg-warn/15 text-warn" : "bg-elev text-muted")}>{r.incident.urgency}/10</span>
              <div className="min-w-0 flex-1">
                <p className="text-sm"><Link href={`/incidents/${r.incident.ref}`} className="font-mono font-semibold text-brand">{r.incident.ref}</Link> <span className="text-muted">{CATEGORIES[r.incident.category].label} · {r.incident.locality}</span></p>
                <p className="mt-0.5 flex items-center gap-1.5 text-sm font-medium">{r.kind === "unit" ? <Truck className="h-4 w-4 text-brand" /> : <UserPlus className="h-4 w-4 text-ok" />}{r.name}<span className="text-xs font-normal text-muted">· {r.distanceKm} km{r.etaMin ? ` · ~${r.etaMin} min` : ""}</span></p>
                <p className="text-[11px] text-muted">{r.why}</p>
              </div>
              {st === "done" ? <span className="flex items-center gap-1 text-xs font-semibold text-ok"><Check className="h-4 w-4" />Sent</span>
                : st === "skip" ? <button onClick={() => setStatus((s) => { const n = { ...s }; delete n[key(r)]; return n; })} className="text-xs text-muted underline">Undo skip</button>
                : <div className="flex gap-1.5"><Button size="sm" loading={st === "busy"} onClick={() => approve(r).then(() => refresh())}>Approve</Button><Button size="sm" variant="ghost" aria-label="Skip" onClick={() => setStatus((s) => ({ ...s, [key(r)]: "skip" }))}><X className="h-4 w-4" /></Button></div>}
            </motion.div>); })}
          {plan.uncovered.map((u) => <p key={u.ref} className="rounded-xl border border-crit/30 bg-crit/5 p-3 text-sm"><b className="font-mono">{u.ref}</b> — {u.why}</p>)}
        </div>)}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
        <p className="flex items-center gap-1.5 text-[11px] text-muted"><Sparkles className="h-3.5 w-3.5" />Ranked by urgency, then distance, capability and availability.</p>
        <div className="flex gap-2"><Button variant="ghost" onClick={close}>Close</Button><Button disabled={!pending.length} onClick={(e) => approveAll(e.currentTarget)}><Wand2 className="h-4 w-4" />Approve all ({pending.length})</Button></div>
      </div>
    </Dialog>
  );
}

"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { Coffee, X } from "lucide-react";
import { useOps } from "@/lib/client/ops";
import { urgencyOf } from "@/lib/constants";

/**
 * "While you were away" — an AI catch-up for staff returning to the board: what's new, what's resolved, what escalated,
 * who messaged. Remembers when this person last looked (on this device only).
 */
export function AwayDigest() {
  const { state, user } = useOps();
  const key = `resq_seen_${user.id}`;
  const [since, setSince] = useState<number | null>(null);
  const [hidden, setHidden] = useState(false);
  useEffect(() => {
    let last = 0; try { last = Number(localStorage.getItem(key)) || 0; } catch { /* private mode */ }
    setSince(last && Date.now() - last > 10 * 60_000 ? last : last ? null : Date.now() - 60 * 60_000); // first visit: catch up on the last hour
    const mark = () => { try { localStorage.setItem(key, String(Date.now())); } catch { /* ignore */ } };
    const t = setInterval(mark, 60_000); window.addEventListener("beforeunload", mark);
    return () => { clearInterval(t); window.removeEventListener("beforeunload", mark); mark(); };
  }, [key]);
  const d = useMemo(() => {
    if (!state || !since) return null;
    const after = (iso?: string) => !!iso && +new Date(iso) > since;
    const fresh = state.incidents.filter((i) => after(i.createdAt) && i.status !== "merged").sort((a, b) => urgencyOf(b) - urgencyOf(a));
    return {
      fresh, resolved: state.incidents.filter((i) => after(i.resolvedAt)).length,
      escalated: state.incidents.filter((i) => after(i.escalatedAt)).length,
      merged: state.incidents.filter((i) => i.status === "merged" && after(i.updatedAt)).length,
      msgs: state.messages.filter((m) => after(m.createdAt) && m.authorId !== user.id).length,
      declined: state.assignments.filter((a) => a.declinedReason && after(a.updatedAt)).length,
    };
  }, [state, since, user.id]);
  if (!d || hidden || (!d.fresh.length && !d.resolved && !d.escalated && !d.msgs)) return null;
  const mins = Math.round((Date.now() - since!) / 60000);
  const away = mins >= 120 ? `${Math.round(mins / 60)} h` : `${mins} min`;
  return (
    <AnimatePresence>
      <motion.section initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="mb-4 rounded-2xl border border-brand/30 bg-brand/5 p-4" aria-label="While you were away">
        <div className="flex items-start gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand text-white"><Coffee className="h-5 w-5" /></span>
          <div className="min-w-0 flex-1">
            <p className="font-semibold">While you were away <span className="font-normal text-muted">· last {away}</span></p>
            <ul className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted">
              <li><b className="text-fg">{d.fresh.length}</b> new incident{d.fresh.length === 1 ? "" : "s"}</li>
              <li><b className="text-fg">{d.resolved}</b> resolved</li>
              {d.escalated > 0 && <li><b className="text-crit">{d.escalated}</b> escalated</li>}
              {d.merged > 0 && <li><b className="text-fg">{d.merged}</b> duplicates merged</li>}
              {d.msgs > 0 && <li><b className="text-fg">{d.msgs}</b> team message{d.msgs === 1 ? "" : "s"}</li>}
              {d.declined > 0 && <li><b className="text-warn">{d.declined}</b> assignment{d.declined === 1 ? "" : "s"} declined</li>}
            </ul>
            {d.fresh.length > 0 && <p className="mt-2 text-sm">Most urgent new: {d.fresh.slice(0, 3).map((i, n) => <span key={i.id}>{n ? ", " : ""}<Link href={`/incidents/${i.ref}`} className="font-mono font-semibold text-brand">{i.ref}</Link> <span className="text-muted">({urgencyOf(i)}/10)</span></span>)}</p>}
          </div>
          <button onClick={() => { setHidden(true); try { localStorage.setItem(key, String(Date.now())); } catch { /* ignore */ } }} aria-label="Dismiss" className="rounded-lg p-1.5 text-muted hover:bg-fg/5 hover:text-fg"><X className="h-4 w-4" /></button>
        </div>
      </motion.section>
    </AnimatePresence>
  );
}

"use client";
import { useMemo, useState } from "react";
import { motion } from "motion/react";
import { AlertTriangle, ArrowUp, BellRing, Brain, Clock, FileText, MessageSquare, Radar, Sparkles, Truck, UserPlus, Wand2, Zap } from "lucide-react";
import { useOps } from "@/lib/client/ops";
import { urgencyOf } from "@/lib/constants";
import { cn } from "@/lib/utils";
import { askAI } from "./CommandAssistant";

/**
 * AI Command Bar — the hero of the Command Center. A live AI situation briefing plus one place to ask questions
 * or give commands. Commands are prepared by the AI and only run after the dispatcher presses Confirm.
 */
export function CommandBar() {
  const { state, isDispatcher } = useOps();
  const [q, setQ] = useState("");
  const brief = useMemo(() => {
    if (!state) return null;
    const act = state.incidents.filter((i) => ["reported", "triaged", "dispatched", "en_route", "in_progress"].includes(i.status));
    const helping = (id: string) => state.assignments.some((a) => a.incidentId === id && ["assigned", "en_route", "on_scene"].includes(a.status)) || state.volunteerAssignments.some((t) => t.incidentId === id && ["offered", "accepted", "in_progress", "on_scene"].includes(t.status));
    const open = act.filter((i) => !helping(i.id)).sort((a, b) => urgencyOf(b) - urgencyOf(a));
    return {
      open: open.length, top: open[0],
      sos: act.filter((i) => i.inputMode === "sos" && !helping(i.id)).length,
      escalated: act.filter((i) => i.escalatedAt && !helping(i.id)).length,
      unaccepted: state.assignments.filter((a) => a.status === "assigned" && !a.acceptedAt).length,
      patterns: state.areaClusters.filter((c) => !c.extendsEventId).length,
      critical: act.filter((i) => urgencyOf(i) >= 8).length,
    };
  }, [state]);
  if (!brief) return null;

  const ASK: [typeof Brain, string][] = [[Brain, "What's most urgent?"], [AlertTriangle, "Any escalations?"], [Radar, "Show hotspots"], [Truck, "Available units"], [Clock, "Response times"], [FileText, "Write the shift handover"]];
  const ACT: [typeof Zap, string][] = brief.top ? [[Zap, `Assign best unit to ${brief.top.ref}`], [UserPlus, `Ask volunteer for ${brief.top.ref}`], [MessageSquare, `Summarise ${brief.top.ref}`], [Clock, `Similar past cases for ${brief.top.ref}`]] : [];
  const go = (text: string) => { if (text.trim()) { askAI(text.trim()); setQ(""); } };

  return (
    <motion.section initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="relative mb-5 overflow-hidden rounded-2xl p-[1.5px]" aria-label="AI Command Bar">
      <span aria-hidden className="absolute inset-0 rounded-2xl bg-gradient-to-r from-brand via-[#2f6bff] to-crit opacity-80" />
      <div className="relative rounded-[15px] bg-card p-4 sm:p-5">
        <div className="flex flex-wrap items-center gap-3">
          <span className="relative grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-brand to-[#2f6bff] text-white"><span className="absolute inset-0 animate-ping rounded-xl bg-[#2f6bff]/30 [animation-duration:3s]" /><Sparkles className="relative h-5 w-5" /></span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold">Sentinel AI · Command Copilot</p>
            <p className="text-xs text-muted">Live briefing from the board. Ask anything or give a command — you confirm every action.</p>
          </div>
          <kbd className="hidden rounded-md border border-line px-2 py-1 text-[11px] text-muted sm:block">⌘K</kbd>
        </div>

        {/* Live AI situation briefing */}
        <div className="mt-4 flex flex-wrap gap-2">
          <Pill tone={brief.open ? "crit" : "ok"} icon={BellRing} onClick={() => go("What's most urgent?")}>{brief.open ? `${brief.open} incidents need an owner` : "Every incident is covered"}</Pill>
          {brief.sos > 0 && <Pill tone="crit" icon={AlertTriangle} onClick={() => go("What's most urgent?")}>{brief.sos} silent SOS</Pill>}
          {brief.escalated > 0 && <Pill tone="warn" icon={Clock} onClick={() => go("Any escalations?")}>{brief.escalated} escalated</Pill>}
          {brief.unaccepted > 0 && <Pill tone="warn" icon={Truck} onClick={() => go("Any escalations?")}>{brief.unaccepted} awaiting unit acceptance</Pill>}
          {brief.patterns > 0 && <Pill tone="brand" icon={Radar} onClick={() => go("Show hotspots")}>{brief.patterns} AI area pattern{brief.patterns > 1 ? "s" : ""} to review</Pill>}
          <Pill tone="neutral" icon={Brain}>{brief.critical} critical active</Pill>
        </div>
        {brief.top && (
          <p className="mt-3 text-sm text-muted"><b className="text-fg">AI suggests next:</b> <button onClick={() => go(`Summarise ${brief.top!.ref}`)} className="font-mono font-semibold text-brand hover:underline">{brief.top.ref}</button> — {brief.top.aiSummary.slice(0, 110)}{brief.top.aiSummary.length > 110 ? "…" : ""} <span className="font-semibold text-crit">({urgencyOf(brief.top)}/10)</span></p>)}

        {/* Ask / command */}
        <form onSubmit={(e) => { e.preventDefault(); go(q); }} className="mt-4 flex items-center gap-2">
          <div className="relative flex-1">
            <Wand2 className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-brand" />
            <input value={q} onChange={(e) => setQ(e.target.value)} aria-label="Ask the AI or give a command" placeholder={isDispatcher ? 'Ask or command — e.g. "assign best unit to RQ-1030" or "who should I send to RQ-1027?"' : "Ask about the live situation…"}
              className="h-12 w-full rounded-xl border border-line bg-bg2 pl-10 pr-3 text-sm placeholder:text-muted/70 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/30" />
          </div>
          <button type="submit" aria-label="Ask" className="grid h-12 w-12 place-items-center rounded-xl bg-gradient-to-br from-brand to-[#2f6bff] text-white active:scale-95"><ArrowUp className="h-5 w-5" /></button>
        </form>
        <div className="mt-3 flex flex-wrap gap-1.5">
          {isDispatcher && <Chip act onClick={() => window.dispatchEvent(new Event("resq:optimize"))} icon={Wand2}>Plan all dispatches (AI Optimizer)</Chip>}
          {isDispatcher && ACT.map(([I, l]) => <Chip key={l} act onClick={() => go(l)} icon={I}>{l}</Chip>)}
          {ASK.map(([I, l]) => <Chip key={l} onClick={() => go(l)} icon={I}>{l}</Chip>)}
          <Chip onClick={() => go("help")} icon={Sparkles}>All commands</Chip>
        </div>
      </div>
    </motion.section>
  );
}

function Pill({ children, icon: I, tone, onClick }: { children: React.ReactNode; icon: typeof Brain; tone: "crit" | "warn" | "brand" | "ok" | "neutral"; onClick?: () => void }) {
  const c = { crit: "border-crit/30 bg-crit/10 text-crit", warn: "border-warn/30 bg-warn/10 text-warn", brand: "border-brand/30 bg-brand/10 text-brand", ok: "border-ok/30 bg-ok/10 text-ok", neutral: "border-line bg-bg2 text-muted" }[tone];
  return <motion.button whileHover={{ y: -1 }} onClick={onClick} disabled={!onClick} className={cn("flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold", c, !onClick && "cursor-default")}><I className="h-3.5 w-3.5" />{children}</motion.button>;
}
function Chip({ children, icon: I, onClick, act }: { children: React.ReactNode; icon: typeof Brain; onClick: () => void; act?: boolean }) {
  return <button onClick={onClick} className={cn("flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs transition", act ? "border-brand/40 bg-brand/10 font-semibold text-brand hover:bg-brand/20" : "border-line text-muted hover:border-brand/40 hover:text-fg")}><I className="h-3.5 w-3.5" />{children}</button>;
}

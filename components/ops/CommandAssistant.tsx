"use client";
import { Fragment, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { ArrowUp, Bot, Check, Sparkles, X, Zap } from "lucide-react";
import { useOps } from "@/lib/client/ops";
import { burst } from "@/lib/client/burst";
import { toast } from "sonner";
import { api } from "@/lib/client/api";
import { cn } from "@/lib/utils";
import type { OpsAnswer, Proposal } from "@/lib/assistant/ops";

/** Open the Command Assistant from anywhere (Command Bar, top bar, incident pages) and ask a question or command. */
export const askAI = (q?: string) => window.dispatchEvent(new CustomEvent("resq:ask", { detail: q ?? "" }));

type Turn = { id: number; q?: string; a?: OpsAnswer & { source?: string }; pending?: boolean; done?: "confirmed" | "cancelled" };
const SUGGEST = ["What's most urgent?", "Assign best unit to the most urgent", "Any escalations?", "Show hotspots", "Ask volunteer for the most urgent", "Write the shift handover", "help"];

/** Renders the assistant's markdown-lite: **bold**, line breaks and "• " bullets. No HTML injection. */
export function RichText({ text }: { text: string }) {
  return <>{text.split("\n").map((line, i) => (
    <p key={i} className={cn(line.startsWith("• ") || /^\d+\./.test(line) ? "pl-3" : "", i && !line ? "h-2" : "")}>
      {line.split(/(\*\*[^*]+\*\*)/g).map((seg, j) => seg.startsWith("**") && seg.endsWith("**") ? <b key={j} className="font-semibold text-fg">{seg.slice(2, -2)}</b> : <Fragment key={j}>{seg}</Fragment>)}
    </p>))}</>;
}

/** AI Command Assistant: a slide-over chat that answers from live operations data. It suggests; dispatchers decide. */
export function CommandAssistant() {
  const [open, setOpen] = useState(false);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [q, setQ] = useState("");
  const { refresh } = useOps();
  const [running, setRunning] = useState<number | null>(null);
  const id = useRef(0); const end = useRef<HTMLDivElement>(null); const input = useRef<HTMLTextAreaElement>(null);
  useEffect(() => { end.current?.scrollIntoView({ behavior: "smooth", block: "end" }); }, [turns]);
  useEffect(() => { if (open) setTimeout(() => input.current?.focus(), 200); }, [open]);
  useEffect(() => { // Ctrl/⌘ + K opens the assistant
    const k = (e: KeyboardEvent) => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setOpen((o) => !o); } if (e.key === "Escape") setOpen(false); };
    window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k);
  }, []);

  const confirm = async (tid: number, p: Proposal, el: HTMLElement) => {
    setRunning(tid);
    try { await api(p.endpoint, { body: p.body }); toast.success(`${p.title} — done`); if (p.kind === "resolve" || p.kind === "assign") burst(el); setTurns((t) => t.map((x) => (x.id === tid ? { ...x, done: "confirmed" } : x))); void refresh(); }
    catch (e) { toast.error((e as Error).message); }
    setRunning(null);
  };
  useEffect(() => { // open + ask from anywhere
    const h = (e: Event) => { setOpen(true); const text = (e as CustomEvent<string>).detail; if (text) void ask(text); };
    window.addEventListener("resq:ask", h); return () => window.removeEventListener("resq:ask", h);
  });
  const ask = async (text: string) => {
    const question = text.trim(); if (!question) return;
    const tid = ++id.current; setQ("");
    setTurns((t) => [...t, { id: tid, q: question, pending: true }]);
    try { const a = await api<OpsAnswer & { source?: string }>("/api/assist/ops", { body: { q: question } }); setTurns((t) => t.map((x) => (x.id === tid ? { ...x, a, pending: false } : x))); }
    catch (e) { setTurns((t) => t.map((x) => (x.id === tid ? { ...x, a: { intent: "error", text: (e as Error).message }, pending: false } : x))); }
  };

  return (
    <>
      <motion.button onClick={() => setOpen(true)} whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }} aria-label="Open AI Command Assistant (Ctrl+K)"
        className="ai-fab fixed right-4 z-40 flex items-center gap-2 rounded-full bg-gradient-to-br from-brand to-[#e11d74] py-3 pl-3 pr-4 text-sm font-semibold text-white shadow-[0_14px_32px_-10px_rgba(244,93,14,.55)] bottom-[calc(5rem+var(--host-badge,0px))] lg:bottom-[calc(1.5rem+var(--host-badge,0px))]">
        <span className="relative grid h-7 w-7 place-items-center rounded-full bg-white/20"><span className="absolute inset-0 animate-ping rounded-full bg-white/25 [animation-duration:3s]" /><Sparkles className="relative h-4 w-4" /></span>
        <span className="hidden sm:inline">Ask AI</span><kbd className="hidden rounded bg-white/20 px-1.5 text-[10px] lg:inline">⌘K</kbd>
      </motion.button>

      <AnimatePresence>
        {open && (
          <>
            <motion.div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-[2px]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setOpen(false)} />
            <motion.aside role="dialog" aria-label="AI Command Assistant" initial={{ x: "100%" }} animate={{ x: 0 }} exit={{ x: "100%" }} transition={{ type: "spring", stiffness: 380, damping: 38 }}
              className="fixed inset-y-0 right-0 z-50 flex w-full max-w-md flex-col border-l border-line bg-bg2 shadow-2xl">
              <header className="flex items-center gap-3 border-b border-line px-4 py-3">
                <span className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-brand to-[#e11d74] text-white"><Bot className="h-5 w-5" /></span>
                <div className="flex-1"><p className="font-semibold leading-tight">AI Command Assistant</p><p className="text-[11px] text-muted">Reads the live board · suggests, never dispatches</p></div>
                <button onClick={() => setOpen(false)} aria-label="Close" className="rounded-lg p-2 text-muted hover:bg-fg/5 hover:text-fg"><X className="h-5 w-5" /></button>
              </header>
              <div className="flex-1 space-y-4 overflow-y-auto p-4">
                {turns.length === 0 && (
                  <div className="text-center">
                    <motion.div initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="mx-auto mt-6 grid h-16 w-16 place-items-center rounded-3xl bg-gradient-to-br from-brand to-[#e11d74] text-white"><Sparkles className="h-8 w-8" /></motion.div>
                    <p className="mt-4 font-semibold">How can I help you coordinate?</p>
                    <p className="mt-1 text-sm text-muted">Ask about priorities, responders and hotspots — or give a command like <b className="text-fg">assign best unit to RQ-1030</b>. You confirm every action.</p>
                  </div>)}
                {turns.map((t) => (
                  <div key={t.id} className="space-y-2">
                    <p className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-md bg-brand px-3.5 py-2 text-sm text-white">{t.q}</p>
                    {t.pending ? <div className="flex gap-1 pl-1">{[0, 1, 2].map((i) => <span key={i} className="h-2 w-2 animate-bounce rounded-full bg-muted" style={{ animationDelay: `${i * 0.12}s` }} />)}</div> : t.a && (
                      <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="space-y-2 rounded-2xl rounded-bl-md border border-line bg-card p-3.5 text-sm text-muted">
                        <RichText text={t.a.text} />
                        {t.a.incidents?.length ? <ul className="space-y-1.5 pt-1">{t.a.incidents.map((i) => (
                          <li key={i.ref}><Link href={`/incidents/${i.ref}`} onClick={() => setOpen(false)} className="flex items-center gap-2 rounded-xl border border-line bg-bg2 px-3 py-2 transition hover:border-brand/40">
                            <span className={cn("grid h-8 w-10 place-items-center rounded-lg font-mono text-xs font-bold", i.urgency >= 8 ? "bg-crit/15 text-crit" : i.urgency >= 6 ? "bg-warn/15 text-warn" : "bg-elev text-muted")}>{i.urgency}/10</span>
                            <span className="min-w-0 flex-1"><span className="block font-mono text-xs font-semibold text-fg">{i.ref}</span><span className="block truncate text-xs">{i.label}</span></span>
                            {i.flag && <span className="shrink-0 text-[10px] font-medium text-warn">{i.flag}</span>}
                          </Link></li>))}</ul> : null}
                        {t.a.actions?.length ? <div className="flex flex-wrap gap-2 pt-1">{t.a.actions.map((a) => <Link key={a.href + a.label} href={a.href} onClick={() => setOpen(false)} className="rounded-lg bg-brand/12 px-3 py-1.5 text-xs font-semibold text-brand hover:bg-brand/20">{a.label}</Link>)}</div> : null}
                        {t.a.proposal && (
                          <div className={cn("mt-1 rounded-xl border p-3", t.a.proposal.danger ? "border-crit/40 bg-crit/5" : "border-brand/40 bg-brand/5")}>
                            <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-fg"><Zap className="h-3.5 w-3.5 text-brand" />Prepared action</p>
                            <p className="mt-1 font-semibold text-fg">{t.a.proposal.title}</p><p className="text-xs">{t.a.proposal.detail}</p>
                            {t.done ? <p className={cn("mt-2 flex items-center gap-1.5 text-xs font-semibold", t.done === "confirmed" ? "text-ok" : "text-muted")}>{t.done === "confirmed" ? <><Check className="h-3.5 w-3.5" />Done — recorded in the audit log</> : "Cancelled"}</p> : (
                              <div className="mt-3 flex gap-2">
                                <button disabled={running === t.id} onClick={(e) => confirm(t.id, t.a!.proposal!, e.currentTarget)} className={cn("flex-1 rounded-lg px-3 py-2 text-sm font-semibold text-white disabled:opacity-60", t.a.proposal.danger ? "bg-crit" : "bg-brand")}>{running === t.id ? "Working…" : t.a.proposal.confirm}</button>
                                <button onClick={() => setTurns((x) => x.map((y) => (y.id === t.id ? { ...y, done: "cancelled" } : y)))} className="rounded-lg border border-line px-3 py-2 text-sm">Cancel</button>
                              </div>)}
                          </div>)}
                        {t.a.source === "claude" && <p className="text-[10px] text-muted/70">Answered by Claude from live data</p>}
                      </motion.div>)}
                  </div>))}
                <div ref={end} />
              </div>
              <div className="border-t border-line p-3">
                <div className="mb-2 flex gap-1.5 overflow-x-auto [scrollbar-width:none]">{SUGGEST.map((s) => <button key={s} onClick={() => ask(s)} className="shrink-0 rounded-full border border-line px-3 py-1.5 text-xs text-muted transition hover:border-brand/40 hover:text-fg">{s}</button>)}</div>
                <form onSubmit={(e) => { e.preventDefault(); void ask(q); }} className="flex items-end gap-2">
                  <textarea ref={input} value={q} onChange={(e) => setQ(e.target.value)} rows={1} placeholder="Ask about the live situation…" aria-label="Ask the Command Assistant"
                    onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); void ask(q); } }}
                    className="max-h-28 min-h-11 flex-1 resize-none rounded-xl border border-line bg-bg px-3 py-2.5 text-sm focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/30" />
                  <button type="submit" disabled={!q.trim()} aria-label="Ask" className="grid h-11 w-11 place-items-center rounded-xl bg-brand text-white disabled:opacity-40"><ArrowUp className="h-5 w-5" /></button>
                </form>
              </div>
            </motion.aside>
          </>)}
      </AnimatePresence>
    </>
  );
}

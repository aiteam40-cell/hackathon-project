"use client";
import { useEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import { MessageSquare, Send } from "lucide-react";
import { api, act } from "@/lib/client/api";
import { timeAgo } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { Message } from "@/lib/types";

/** Live dispatcher ⇄ responder thread for one incident. Messages arrive in real time through the normal state stream. */
export function TeamChat({ incidentId, messages, meId, onSent, disabled, className }: { incidentId: string; messages: Message[]; meId: string; onSent: () => void; disabled?: boolean; className?: string }) {
  const [text, setText] = useState(""); const [busy, setBusy] = useState(false);
  const list = useRef<HTMLDivElement>(null);
  useEffect(() => { list.current?.scrollTo({ top: list.current.scrollHeight, behavior: "smooth" }); }, [messages.length]);
  const send = async () => {
    if (!text.trim()) return; setBusy(true);
    const ok = await act(() => api(`/api/incidents/${incidentId}/messages`, { body: { body: text } }));
    setBusy(false); if (ok) { setText(""); onSent(); }
  };
  return (
    <div className={className}>
      <div ref={list} className="max-h-72 space-y-2 overflow-y-auto p-3">
        {messages.length === 0 && <p className="flex items-center gap-2 py-4 text-xs text-muted"><MessageSquare className="h-4 w-4" />No messages yet. Dispatchers and the assigned responders can talk here.</p>}
        {messages.map((m) => { const mine = m.authorId === meId; return (
          <motion.div key={m.id} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className={cn("flex", mine && "justify-end")}>
            <div className={cn("max-w-[85%] rounded-2xl px-3 py-2 text-sm", mine ? "rounded-br-md bg-brand text-white" : "rounded-bl-md bg-elev")}>
              {!mine && <p className="mb-0.5 text-[11px] font-semibold opacity-80">{m.authorName} · {m.role}</p>}
              <p className="whitespace-pre-line">{m.body}</p>
              <p className={cn("mt-0.5 text-[10px]", mine ? "text-white/70" : "text-muted")}>{timeAgo(m.createdAt)}</p>
            </div>
          </motion.div>); })}
      </div>
      {!disabled && <form onSubmit={(e) => { e.preventDefault(); void send(); }} className="flex gap-2 border-t border-line p-3">
        <input value={text} onChange={(e) => setText(e.target.value)} maxLength={1000} placeholder="Message the team…" aria-label="Message the team" className="h-10 flex-1 rounded-lg border border-line bg-bg2 px-3 text-sm focus:border-brand focus:outline-none" />
        <button disabled={busy || !text.trim()} aria-label="Send message" className="grid h-10 w-10 place-items-center rounded-lg bg-brand text-white disabled:opacity-40"><Send className="h-4 w-4" /></button>
      </form>}
    </div>
  );
}

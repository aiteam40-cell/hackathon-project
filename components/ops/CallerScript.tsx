"use client";
import { useState } from "react";
import { Check, Headset, PhoneCall } from "lucide-react";
import { api, act } from "@/lib/client/api";
import { scanHazards } from "@/lib/ai/hazards";
import { cn } from "@/lib/utils";
import type { Incident } from "@/lib/types";

/**
 * AI Caller Script: the questions a call-taker should ask next, generated from what the report is missing and the
 * hazards it mentions. Answers are saved to the incident's internal notes, so the whole team sees them.
 */
export function CallerScript({ inc, onSaved }: { inc: Incident; onSaved: () => void }) {
  const hazardQs = scanHazards(inc.description).slice(0, 2).map((h) => ({ gas: "Can you smell gas right now? Is anyone near the source?", electric: "Are any wires down or sparking? Is anyone touching them?", fire: "Is anyone still inside or trapped?", chemical: "Do you know what substance it is? Any labels or smell?", structure: "Is the building still moving or cracking?", water: "How deep is the water and is it still rising?", violence: "Is the attacker still there? Do they have a weapon?", traffic: "Is traffic still moving past the scene?", infection: "Is anyone bleeding heavily or vomiting?", crowd: "Roughly how many people are gathered?" }[h.key] ?? ""));
  // Turn the AI's "missing information" notes into questions a caller can actually answer.
  const asQuestion = (m: string): string => m.endsWith("?") ? m
    : /photo/i.test(m) ? "Can you send a photo of the scene?"
    : /short|detail/i.test(m) ? "Can you describe exactly what you can see right now?"
    : /people affected|number of people/i.test(m) ? "How many people are hurt or affected?"
    : /location is vague/i.test(m) ? "" : /callback|contact/i.test(m) ? "" : `${m.replace(/\.$/, "")}?`;
  const questions = [...new Set(["Can you confirm the exact location or a nearby landmark?", ...inc.aiMissing.map(asQuestion), ...hazardQs])].filter(Boolean).slice(0, 7);
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [saved, setSaved] = useState<Record<number, boolean>>({});
  const save = async (i: number) => {
    const a = (answers[i] ?? "").trim(); if (!a) return;
    const ok = await act(() => api(`/api/incidents/${inc.id}/notes`, { body: { body: `Caller — ${questions[i].replace(/\?$/, "")}: ${a}` } }), "Saved to notes");
    if (ok) { setSaved((s) => ({ ...s, [i]: true })); onSaved(); }
  };
  return (
    <div className="p-4">
      <p className="flex items-center gap-2 text-sm font-semibold"><Headset className="h-4 w-4 text-brand" />AI Caller Script</p>
      <p className="mt-0.5 text-xs text-muted">Ask these on the call-back. Answers go straight into the internal notes.</p>
      {inc.anonymous || !inc.reporterContact ? <p className="mt-2 rounded-lg bg-warn/10 px-3 py-2 text-xs text-warn">No call-back number — use these with the first responder on scene instead.</p>
        : <a href={`tel:${inc.reporterContact.replace(/[^\d+]/g, "")}`} className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-brand px-3 py-1.5 text-xs font-semibold text-white"><PhoneCall className="h-3.5 w-3.5" />Call reporter back</a>}
      <ol className="mt-3 space-y-2">
        {questions.map((q, i) => (
          <li key={q} className={cn("rounded-xl border p-2.5", saved[i] ? "border-ok/30 bg-ok/5" : "border-line bg-bg2")}>
            <p className="flex gap-2 text-sm"><span className="font-mono text-xs text-muted">{i + 1}.</span>{q}</p>
            {saved[i] ? <p className="mt-1 flex items-center gap-1 pl-5 text-xs text-ok"><Check className="h-3.5 w-3.5" />{answers[i]}</p> : (
              <form onSubmit={(e) => { e.preventDefault(); void save(i); }} className="mt-1.5 flex gap-1.5 pl-5">
                <input value={answers[i] ?? ""} onChange={(e) => setAnswers((a) => ({ ...a, [i]: e.target.value }))} placeholder="Caller's answer…" aria-label={`Answer: ${q}`} className="h-8 flex-1 rounded-lg border border-line bg-card px-2.5 text-xs focus:border-brand focus:outline-none" />
                <button disabled={!(answers[i] ?? "").trim()} className="rounded-lg bg-brand px-2.5 text-xs font-semibold text-white disabled:opacity-40">Save</button>
              </form>)}
          </li>))}
      </ol>
    </div>
  );
}

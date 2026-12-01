"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { ArrowUp, Bot, MapPin, Mic, Phone, Siren, Square } from "lucide-react";
import { useT } from "@/lib/i18n/provider";
import { SPEECH_LANG } from "@/lib/i18n";
import { detectLang } from "@/lib/i18n/detect";
import { inferCategory } from "@/lib/ai/rules";
import { GUIDES, HELPLINES, guideFor, pick, type Guide } from "@/lib/guides";
import { Icon } from "@/lib/icons";
import { api, ApiFail } from "@/lib/client/api";
import { useVoice } from "@/lib/client/useVoice";
import { LiveStatus } from "@/components/public/LiveStatus";
import { CATEGORIES } from "@/lib/constants";
import { cn } from "@/lib/utils";
import type { Category } from "@/lib/types";

type Msg =
  | { id: number; from: "user"; text: string }
  | { id: number; from: "bot"; text: string; chips?: Chip[]; draft?: { category?: Category; text: string }; guide?: Guide; numbers?: boolean; ref?: string; aidPick?: boolean; alerts?: { areaName: string; advisory?: string; guide?: string }[] };
type Chip = "report" | "track" | "aid" | "numbers" | "alerts";

const LAST_REF = "resq_last_ref";
const EMERGENCY = /help|emergency|urgent|hurt|injur|bleed|dying|attack|trapped|bachao|madad|मदद|बचाओ|ಸಹಾಯ|உதவி|సహాయం|সাহায্য|মদদ/i;

/**
 * Citizen AI assistant. Deterministic on purpose: in an emergency it must always do the right thing quickly,
 * so it recognises intent (report, track, first aid, numbers, alerts) and the emergency type in any supported
 * language, files reports through the normal reporting API and never pretends help is coming before it is.
 */
export function CitizenAssistant({ compact = false }: { compact?: boolean }) {
  const { t, lang } = useT();
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [draft, setDraft] = useState<{ text: string; category?: Category } | null>(null);
  const [awaiting, setAwaiting] = useState<"details" | "ref" | null>(null);
  const [loc, setLoc] = useState<{ lat: number; lng: number } | null | "none">(null);
  const id = useRef(0); const end = useRef<HTMLDivElement>(null);
  const voice = useVoice(SPEECH_LANG[lang], setInput);

  const bot = (m: Omit<Extract<Msg, { from: "bot" }>, "id" | "from">) => setMsgs((x) => [...x, { id: ++id.current, from: "bot", ...m }]);
  useEffect(() => { setMsgs([{ id: ++id.current, from: "bot", text: t("ca.hello"), chips: ["report", "track", "aid", "numbers", "alerts"] }]); /* reset greeting on language change */ }, [lang]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { end.current?.scrollIntoView({ behavior: "smooth", block: "end" }); }, [msgs]);

  const locate = () => {
    if (loc !== null) return;
    if (!navigator.geolocation) { setLoc("none"); return; }
    navigator.geolocation.getCurrentPosition((p) => setLoc({ lat: +p.coords.latitude.toFixed(6), lng: +p.coords.longitude.toFixed(6) }), () => setLoc("none"), { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 });
  };

  const startReport = (text: string) => {
    locate();
    const category = inferCategory(text);
    const d = { text, category };
    setDraft(d); setAwaiting(null);
    bot({ text: t("ca.understood").replace("{c}", category ? t(`cat.${category}` as const) : t("cat.other")), draft: d, guide: guideFor(category) });
  };

  const track = async (ref: string) => {
    setBusy(true);
    try { const r = await api<{ ref: string; status: string }>(`/api/track?ref=${encodeURIComponent(ref)}`); bot({ text: t("ca.status").replace("{r}", r.ref).replace("{s}", t(`status.${r.status}` as never)), ref: r.ref }); }
    catch (e) { bot({ text: (e as Error).message }); }
    setBusy(false);
  };

  const chip = async (c: Chip) => {
    if (c === "report") { setAwaiting("details"); locate(); bot({ text: t("ca.askDetails") }); }
    if (c === "track") { const last = typeof window !== "undefined" ? localStorage.getItem(LAST_REF) : null; if (last) void track(last); else { setAwaiting("ref"); bot({ text: t("ca.askRef") }); } }
    if (c === "aid") bot({ text: t("ca.aidPick"), aidPick: true });
    if (c === "numbers") bot({ text: t("ca.numbers"), numbers: true });
    if (c === "alerts") {
      const s = await fetch("/api/public/status").then((r) => r.json()).catch(() => null);
      if (s?.alerts?.length) bot({ text: t("alert.tag"), alerts: s.alerts }); else bot({ text: t("ca.noAlerts") });
    }
  };

  const handle = (raw: string) => {
    const text = raw.trim(); if (!text) return;
    if (voice.state === "listening") voice.stop();
    setMsgs((x) => [...x, { id: ++id.current, from: "user", text }]); setInput("");
    const ref = text.match(/RQ-?\s?(\d{3,6})/i);
    if (ref) { setAwaiting(null); void track(`RQ-${ref[1]}`); return; }
    if (awaiting === "ref") { bot({ text: t("ca.askRef") }); return; }
    if (awaiting === "details" || draft) { const merged = draft ? `${draft.text}. ${text}` : text; startReport(merged); return; }
    const low = text.toLowerCase();
    if (/track|status|where is|ट्रैक|स्थिति/.test(low)) { void chip("track"); return; }
    if (/number|helpline|call|नंबर|ಸಂಖ್ಯೆ|எண்|నంబర్/.test(low)) { void chip("numbers"); return; }
    if (/alert|warning|चेतावनी|ಎಚ್ಚರಿಕೆ|எச்சரிக்கை|హెచ్చరిక/.test(low)) { void chip("alerts"); return; }
    const cat = inferCategory(text);
    if (/what (should|do) i|first aid|how (do|to)|cpr|क्या करें|ಏನು ಮಾಡ|என்ன செய்|ఏమి చేయ/.test(low) && !EMERGENCY.test(low)) { const g = guideFor(cat); if (g) bot({ text: t("ca.whileWait"), guide: g }); else void chip("aid"); return; }
    if (cat || EMERGENCY.test(text)) { startReport(text); return; }
    void askAI(text);
  };

  /** Questions the rules don't recognise go to Claude (when configured on the server); otherwise the standard menu. */
  const askAI = async (text: string) => {
    setBusy(true);
    const r = await api<{ text: string | null }>("/api/assist/citizen", { body: { q: text, lang } }).catch(() => null);
    setBusy(false);
    if (r?.text) bot({ text: r.text, chips: ["report", "numbers"] });
    else bot({ text: t("ca.fallback"), chips: ["report", "numbers"] });
  };

  const send = async () => {
    if (!draft) return;
    setBusy(true);
    const point = loc && loc !== "none" ? loc : null;
    try {
      const r = await api<{ ref: string }>("/api/reports", { body: { description: draft.text, category: draft.category, lat: point?.lat ?? 12.9716, lng: point?.lng ?? 77.5946, locality: point ? undefined : "Location not shared — confirm with reporter", lang: detectLang(draft.text) ?? lang, anonymous: true, inputMode: "text" } });
      try { localStorage.setItem(LAST_REF, r.ref); } catch { /* private mode */ }
      setDraft(null);
      bot({ text: t("ca.sent").replace("{r}", r.ref) + (point ? "" : ` ${t("ca.noLocation")}`), ref: r.ref, guide: guideFor(draft.category) });
    } catch (e) { bot({ text: e instanceof ApiFail ? e.message : t("offline.banner") }); }
    setBusy(false);
  };

  return (
    <div className={cn("flex flex-col", compact ? "h-[560px]" : "min-h-0 flex-1")}>
      <div className="flex-1 space-y-3 overflow-y-auto px-1 py-4" aria-live="polite">
        <AnimatePresence initial={false}>
          {msgs.map((m) => (
            <motion.div key={m.id} initial={{ opacity: 0, y: 8, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ duration: 0.22 }} className={cn("flex gap-2", m.from === "user" && "justify-end")}>
              {m.from === "bot" && <span className="mt-1 grid h-8 w-8 shrink-0 place-items-center rounded-full bg-gradient-to-br from-brand to-[#2f6bff] text-white"><Bot className="h-4 w-4" /></span>}
              <div className={cn("max-w-[85%] space-y-2", m.from === "user" && "items-end")}>
                <p className={cn("whitespace-pre-line rounded-2xl px-4 py-2.5 text-[15px] leading-relaxed", m.from === "user" ? "rounded-br-md bg-brand text-white" : "rounded-bl-md border border-line bg-card")}>{m.text}</p>
                {m.from === "bot" && <BotExtras m={m} onChip={chip} onSend={send} onDetails={() => { setAwaiting("details"); bot({ text: t("ca.askDetails") }); }} busy={busy} loc={loc} />}
              </div>
            </motion.div>))}
        </AnimatePresence>
        {busy && <div className="flex gap-1 pl-10" aria-label="Working">{[0, 1, 2].map((i) => <span key={i} className="h-2 w-2 animate-bounce rounded-full bg-muted" style={{ animationDelay: `${i * 0.12}s` }} />)}</div>}
        <div ref={end} />
      </div>
      <form onSubmit={(e) => { e.preventDefault(); handle(input); }} className="flex items-end gap-2 border-t border-line bg-bg/90 px-1 pb-1 pt-3 backdrop-blur">
        <button type="button" onClick={voice.state === "listening" ? voice.stop : voice.start} aria-label={voice.state === "listening" ? t("rv.listening") : t("rv.tap")}
          className={cn("grid h-12 w-12 shrink-0 place-items-center rounded-full border transition", voice.state === "listening" ? "border-crit bg-crit text-white" : "border-line bg-card text-muted hover:text-fg")}>
          {voice.state === "listening" ? <Square className="h-4 w-4 fill-current" /> : <Mic className="h-5 w-5" />}</button>
        <textarea value={input} onChange={(e) => setInput(e.target.value)} rows={1} placeholder={t("ca.placeholder")} aria-label={t("ca.placeholder")}
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); handle(input); } }}
          className="max-h-32 min-h-12 flex-1 resize-none rounded-2xl border border-line bg-card px-4 py-3 text-[15px] focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/30" />
        <button type="submit" disabled={!input.trim()} aria-label="Send" className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-brand text-white transition disabled:opacity-40 active:scale-95"><ArrowUp className="h-5 w-5" /></button>
      </form>
    </div>
  );
}

function BotExtras({ m, onChip, onSend, onDetails, busy, loc }: { m: Extract<Msg, { from: "bot" }>; onChip: (c: Chip) => void; onSend: () => void; onDetails: () => void; busy: boolean; loc: { lat: number; lng: number } | null | "none" }) {
  const { t, lang } = useT();
  const CHIP: Record<Chip, string> = { report: t("ca.chipReport"), track: t("ca.chipTrack"), aid: t("ca.chipAid"), numbers: t("ca.chipNumbers"), alerts: t("ca.chipAlerts") };
  return (
    <>
      {m.chips && <div className="flex flex-wrap gap-2">{m.chips.map((c) => (
        <button key={c} onClick={() => onChip(c)} className={cn("rounded-full border px-3.5 py-2 text-sm font-medium transition active:scale-95", c === "report" ? "border-crit bg-crit text-white" : "border-line bg-card hover:border-brand/40")}>{CHIP[c]}</button>))}</div>}
      {m.draft && (
        <div className="rounded-2xl border border-crit/30 bg-crit/5 p-3">
          <div className="flex items-center gap-2 text-sm font-semibold">{m.draft.category && <span style={{ color: CATEGORIES[m.draft.category].color }}><Icon name={CATEGORIES[m.draft.category].icon} className="h-4 w-4" /></span>}{m.draft.category ? t(`cat.${m.draft.category}` as const) : t("cat.other")}</div>
          <p className="mt-1 line-clamp-3 text-sm text-muted">{m.draft.text}</p>
          <p className="mt-2 flex items-center gap-1.5 text-xs text-muted"><MapPin className="h-3.5 w-3.5" />{loc === null ? t("rv.locating") : loc === "none" ? t("ca.noLocation") : t("rv.locFound")}</p>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <button onClick={onSend} disabled={busy} className="flex items-center justify-center gap-1.5 rounded-xl bg-crit py-3 text-sm font-semibold text-white active:scale-95 disabled:opacity-60"><Siren className="h-4 w-4" />{t("ca.send")}</button>
            <button onClick={onDetails} className="rounded-xl border border-line bg-card py-3 text-sm font-medium">{t("ca.edit")}</button>
          </div>
        </div>)}
      {m.ref && <div className="w-[min(80vw,26rem)]"><LiveStatus refCode={m.ref} compact /></div>}
      {m.guide && (
        <div className="rounded-2xl border border-line bg-card p-3">
          <p className="flex items-center gap-2 text-sm font-semibold"><span style={{ color: m.guide.color }}><Icon name={m.guide.icon} className="h-4 w-4" /></span>{pick(m.guide.title, lang)}</p>
          <ol className="mt-2 space-y-1.5 text-sm">{pick(m.guide.steps, lang).slice(0, 3).map((s, i) => <li key={i} className="flex gap-2"><b className="text-muted">{i + 1}.</b>{s}</li>)}</ol>
          <div className="mt-3 flex flex-wrap gap-2">
            {m.guide.call.map((n) => <a key={n} href={`tel:${n}`} className="flex items-center gap-1 rounded-lg bg-crit px-3 py-1.5 text-sm font-semibold text-white"><Phone className="h-3.5 w-3.5" />{n}</a>)}
            <Link href={`/help/${m.guide.slug}`} className="rounded-lg border border-line px-3 py-1.5 text-sm">{t("ca.open")}</Link>
          </div>
        </div>)}
      {m.aidPick && <div className="flex flex-wrap gap-2">{GUIDES.map((g) => (
        <Link key={g.slug} href={`/help/${g.slug}`} className="flex items-center gap-1.5 rounded-full border border-line bg-card px-3 py-2 text-sm"><span style={{ color: g.color }}><Icon name={g.icon} className="h-4 w-4" /></span>{pick(g.title, lang)}</Link>))}</div>}
      {m.numbers && <div className="grid grid-cols-2 gap-2">{HELPLINES.slice(0, 6).map((h) => (
        <a key={h.n} href={`tel:${h.n}`} className="rounded-xl border border-line bg-card p-2.5 text-sm"><b className="font-mono text-crit">{h.n}</b><span className="block text-xs text-muted">{pick(h.label, lang)}</span></a>))}</div>}
      {m.alerts && m.alerts.map((a, i) => <p key={i} className="rounded-xl border border-crit/30 bg-crit/8 p-3 text-sm"><b>{a.areaName}:</b> {a.advisory}</p>)}
    </>
  );
}

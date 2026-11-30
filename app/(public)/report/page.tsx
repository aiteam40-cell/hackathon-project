"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { BellOff, Check, ChevronDown, Crosshair, ImagePlus, Keyboard, Loader, MapPin, Mic, RotateCcw, Siren, Square, X } from "lucide-react";
import { toast } from "sonner";
import { CATEGORIES, CATEGORY_KEYS, BENGALURU } from "@/lib/constants";
import { useT } from "@/lib/i18n/provider";
import { LANGS, SPEECH_LANG } from "@/lib/i18n";
import { detectLang } from "@/lib/i18n/detect";
import { inferCategory } from "@/lib/ai/rules";
import { nearestArea } from "@/lib/areas";
import { Icon } from "@/lib/icons";
import { Button } from "@/components/ui/button";
import { Field, Input, Textarea } from "@/components/ui/fields";
import { Skeleton } from "@/components/ui/misc";
import { Dialog } from "@/components/ui/dialog";
import { AreaAlerts } from "@/components/public/AreaAlerts";
import { api, ApiFail } from "@/lib/client/api";
import { clearDraft, loadDraft, queueReport, saveDraft } from "@/lib/client/offline";
import { useVoice } from "@/lib/client/useVoice";
import { cn } from "@/lib/utils";
import type { Category } from "@/lib/types";

const LocationPicker = dynamic(() => import("@/components/map/LocationPicker"), { ssr: false, loading: () => <Skeleton className="h-56 w-full" /> });
type Loc = { lat: number; lng: number; state: "locating" | "found" | "manual" | "failed" };

async function uploadFile(f: Blob, name: string): Promise<string> {
  const fd = new FormData(); fd.append("file", f, name);
  const res = await fetch("/api/upload", { method: "POST", body: fd }); const d = await res.json();
  if (!res.ok) throw new Error(d.error ?? "Upload failed");
  return d.id as string;
}

/** PRD §6.1: one tap, speak, send. Typing, the map, photo and contact are optional fallbacks. */
export default function ReportPage() {
  const router = useRouter();
  const { t, lang } = useT();
  const [text, setText] = useState("");
  const [typing, setTyping] = useState(false);
  const [picked, setPicked] = useState<Category | null>(null); // a manual choice always wins over detection
  const [loc, setLoc] = useState<Loc>({ lat: BENGALURU.lat, lng: BENGALURU.lng, state: "locating" });
  const [landmark, setLandmark] = useState("");
  const [showMap, setShowMap] = useState(false);
  const [more, setMore] = useState(false);
  const [photos, setPhotos] = useState<{ id: string; name: string }[]>([]);
  const [uploading, setUploading] = useState(false);
  const [contact, setContact] = useState(""); const [name, setName] = useState(""); const [affected, setAffected] = useState(1);
  const [submitting, setSubmitting] = useState(false);
  const [online, setOnline] = useState(true);
  const [hp, setHp] = useState(""); // honeypot
  const file = useRef<HTMLInputElement>(null);
  const voice = useVoice(SPEECH_LANG[lang], setText);

  const detected = useMemo(() => inferCategory(text), [text]);
  const category = picked ?? detected;
  const spoken = useMemo(() => detectLang(text), [text]);
  const spokenName = LANGS.find((l) => l.code === spoken)?.label;

  // Location is captured automatically on arrival; the map is only a fallback.
  const locate = () => {
    if (!navigator.geolocation) { setLoc((l) => ({ ...l, state: "failed" })); return; }
    setLoc((l) => ({ ...l, state: "locating" }));
    navigator.geolocation.getCurrentPosition(
      (p) => { const la = +p.coords.latitude.toFixed(6), ln = +p.coords.longitude.toFixed(6); setLoc({ lat: la, lng: ln, state: "found" }); },
      () => { setLoc((l) => ({ ...l, state: "failed" })); setShowMap(true); },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 },
    );
  };
  useEffect(() => {
    locate();
    setOnline(navigator.onLine);
    const on = () => setOnline(true), off = () => setOnline(false);
    window.addEventListener("online", on); window.addEventListener("offline", off);
    const d = loadDraft() as { text?: string } | null;
    if (d?.text) { setText(d.text); setTyping(true); }
    return () => { window.removeEventListener("online", on); window.removeEventListener("offline", off); };
  }, []);
  useEffect(() => { if (text) saveDraft({ text }); }, [text]);

  const area = loc.state === "failed" || loc.state === "locating" ? undefined : nearestArea(loc.lat, loc.lng);
  const locLabel = landmark.trim() || (area ? `Near ${area}` : loc.state === "locating" ? t("rv.locating") : `${loc.lat.toFixed(4)}, ${loc.lng.toFixed(4)}`);
  const hasLocation = loc.state === "found" || loc.state === "manual";
  const hasContent = text.trim().length >= 3 || !!voice.audio;
  const listening = voice.state === "listening";

  const addPhotos = async (files: FileList | null) => {
    if (!files?.length) return;
    setUploading(true);
    for (const f of Array.from(files).slice(0, 3 - photos.length)) {
      try { setPhotos((p) => [...p, { id: "", name: f.name }]); const id = await uploadFile(f, f.name); setPhotos((p) => p.map((x) => (x.name === f.name && !x.id ? { ...x, id } : x))); }
      catch (e) { setPhotos((p) => p.filter((x) => x.id || x.name !== f.name)); toast.error((e as Error).message); }
    }
    setUploading(false); if (file.current) file.current.value = "";
  };

  // Silent SOS: location only, no speaking or typing needed (PRD risks: people who cannot talk safely).
  const [sosOpen, setSosOpen] = useState(false);
  useEffect(() => { if (new URLSearchParams(location.search).get("sos") === "1") setSosOpen(true); }, []);
  const sendSos = async () => {
    if (!hasLocation) { setSosOpen(false); setShowMap(true); return toast.error(t("rv.locFail")); }
    setSubmitting(true);
    const payload = { inputMode: "sos", lat: loc.lat, lng: loc.lng, locality: landmark.trim() || (area ? `Near ${area}` : undefined), lang, anonymous: true, website: hp };
    try {
      const r = await api<{ ref: string }>("/api/reports", { body: payload });
      router.push(`/report/confirmation?ref=${r.ref}`);
    } catch (e) {
      if (e instanceof ApiFail) { toast.error(e.message); setSubmitting(false); setSosOpen(false); return; }
      queueReport(payload); router.push("/report/confirmation?offline=1");
    }
  };

  const submit = async () => {
    if (listening) voice.stop();
    if (!hasContent) return toast.error(t("rv.needInput"));
    if (!hasLocation) { setShowMap(true); return toast.error(t("rv.locFail")); }
    setSubmitting(true);
    const payload = {
      description: text.trim() || undefined, category: category ?? undefined, locality: landmark.trim() || (area ? `Near ${area}` : undefined),
      lat: loc.lat, lng: loc.lng, affected, reportedSeverity: 3, anonymous: !contact.trim(), reporterName: name.trim() || undefined, reporterContact: contact.trim() || undefined,
      lang: spoken ?? lang, inputMode: voice.audio ? "voice" : "text", website: hp,
    };
    try {
      if (!navigator.onLine) throw new TypeError("offline");
      const attachmentIds = photos.filter((p) => p.id).map((p) => p.id);
      if (voice.audio) { try { attachmentIds.push(await uploadFile(voice.audio, `voice.${voice.audio.type.includes("mp4") ? "m4a" : voice.audio.type.includes("ogg") ? "ogg" : "webm"}`)); } catch { /* the text still goes through */ } }
      const r = await api<{ ref: string; mergedInto?: string }>("/api/reports", { body: { ...payload, attachmentIds } });
      clearDraft();
      router.push(`/report/confirmation?ref=${r.ref}${r.mergedInto ? `&merged=${r.mergedInto}` : ""}`);
    } catch (e) {
      if (e instanceof ApiFail) { toast.error(e.message); setSubmitting(false); return; }
      if (!payload.description) payload.description = "Voice report recorded offline — audio could not be sent.";
      queueReport(payload); clearDraft(); // no signal: keep the report on the device and send it automatically later
      router.push("/report/confirmation?offline=1");
    }
  };

  return (
    <main className="mx-auto max-w-xl px-4 pb-28 pt-6 sm:pt-10" style={{ paddingBottom: "calc(7rem + var(--host-badge, 0px))" }}>
      <h1 className="text-3xl font-bold tracking-tight">{t("rv.title")}</h1><p className="mt-1 text-sm text-muted">{t("home.reportHint")}</p>
      <a href="tel:112" className="mt-4 flex items-center justify-between gap-3 rounded-xl border border-crit/30 bg-crit/8 px-4 py-2.5 text-sm"><span className="text-crit">{t("notice").split(/[.।]\s/)[0]}.</span><span className="shrink-0 rounded-lg bg-crit px-3 py-1.5 font-semibold text-white">112</span></a>
      <AreaAlerts className="mt-3" />
      {!online && <p role="status" className="mt-3 rounded-lg border border-warn/30 bg-warn/10 px-3 py-2 text-xs text-warn">{t("offline.banner")}</p>}
      <input type="text" tabIndex={-1} autoComplete="off" aria-hidden className="hidden" value={hp} onChange={(e) => setHp(e.target.value)} />

      {/* 1 — Speak */}
      <section className="mt-6 flex flex-col items-center rounded-2xl border border-line bg-card px-4 py-7 text-center">
        <div className="relative grid h-36 w-36 place-items-center">
          {listening && <motion.span aria-hidden className="absolute inset-0 rounded-full bg-crit/20" animate={{ scale: 1 + Math.min(voice.level, 1) * 0.35 }} transition={{ duration: 0.08 }} />}
          <button type="button" onClick={listening ? voice.stop : voice.start} aria-pressed={listening}
            aria-label={listening ? t("rv.listening") : t("rv.tap")}
            className={cn("relative grid h-28 w-28 place-items-center rounded-full text-white shadow-xl transition active:scale-95", listening ? "bg-crit" : voice.state === "done" ? "bg-ok" : "bg-crit hover:scale-105")}>
            {listening ? <Square className="h-9 w-9 fill-current" /> : voice.state === "done" ? <Check className="h-11 w-11" /> : <Mic className="h-11 w-11" />}
          </button>
        </div>
        <p className="mt-3 text-base font-semibold">{listening ? `${t("rv.listening")} · ${voice.seconds}s` : voice.state === "done" ? t("rv.recorded") : t("rv.tap")}</p>
        <p className="mt-1 text-xs text-muted">{LANGS.find((l) => l.code === lang)?.label}{spokenName && spoken !== lang ? ` · ${t("rv.langDetected").replace("{l}", spokenName)}` : ""}</p>
        {voice.state === "denied" && <p role="alert" className="mt-3 text-xs text-warn">{t("rv.micDenied")}</p>}
        {(!voice.canTranscribe || voice.state === "unsupported") && <p className="mt-3 text-xs text-muted">{t("rv.noSpeech")}</p>}
        {voice.state === "done" && <button type="button" onClick={() => { voice.reset(); setText(""); }} className="mt-3 flex items-center gap-1.5 text-xs text-muted hover:text-fg"><RotateCcw className="h-3.5 w-3.5" />{t("rv.again")}</button>}

        {(text || typing || listening) ? (
          <Textarea value={text} onChange={(e) => setText(e.target.value)} placeholder={t("rv.typePh")} aria-label={t("rv.typePh")} className="mt-4 min-h-24 text-left" />
        ) : (
          <button type="button" onClick={() => setTyping(true)} className="mt-4 flex items-center gap-1.5 text-sm text-brand"><Keyboard className="h-4 w-4" />{t("rv.orType")}</button>
        )}
      </section>

      <button type="button" onClick={() => setSosOpen(true)} className="mx-auto mt-3 flex items-center gap-2 rounded-full border border-line bg-card px-4 py-2 text-sm text-muted transition hover:border-crit/40 hover:text-fg">
        <BellOff className="h-4 w-4 text-crit" aria-hidden />{t("sos.btn")}</button>
      <Dialog open={sosOpen} onOpenChange={setSosOpen} title={t("sos.title")} description={t("sos.body")}>
        <div className="flex items-center gap-2 rounded-lg bg-bg2 p-3 text-sm"><MapPin className="h-4 w-4 shrink-0 text-brand" />{loc.state === "failed" ? t("rv.locFail") : locLabel}</div>
        <div className="mt-4 grid grid-cols-2 gap-2"><Button variant="ghost" onClick={() => setSosOpen(false)}>{t("sos.cancel")}</Button><Button variant="danger" loading={submitting} onClick={sendSos}><Siren className="h-4 w-4" />{t("sos.send")}</Button></div>
      </Dialog>

      {/* 2 — Type (auto-detected) */}
      <AnimatePresence>
        {(category || hasContent) && (
          <motion.section initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="mt-5">
            <div className="mb-2 flex items-baseline justify-between"><h2 className="text-sm font-semibold">{t("rv.type")}</h2>{detected && !picked && <span className="text-[11px] text-muted">{t("rv.detected")}</span>}</div>
            <div role="radiogroup" aria-label={t("rv.type")} className="flex flex-wrap gap-2">
              {CATEGORY_KEYS.map((k) => { const on = category === k; return (
                <button type="button" role="radio" aria-checked={on} key={k} onClick={() => setPicked(on ? null : k)}
                  className={cn("flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition active:scale-95", on ? "border-brand bg-brand/12 text-fg" : "border-line text-muted hover:border-fg/20")}>
                  <span style={{ color: CATEGORIES[k].color }}><Icon name={CATEGORIES[k].icon} className="h-3.5 w-3.5" aria-hidden /></span>{t(`cat.${k}` as const)}</button>); })}
            </div>
          </motion.section>
        )}
      </AnimatePresence>

      {/* 3 — Location (automatic) */}
      <section className="mt-5 rounded-xl border border-line bg-card">
        <div className="flex items-center gap-3 px-4 py-3">
          <span className={cn("grid h-9 w-9 shrink-0 place-items-center rounded-full", hasLocation ? "bg-ok/15 text-ok" : loc.state === "failed" ? "bg-warn/15 text-warn" : "bg-elev text-muted")}>
            {loc.state === "locating" ? <Loader className="h-4 w-4 animate-spin" /> : <MapPin className="h-4 w-4" />}</span>
          <span className="min-w-0 flex-1"><span className="block text-xs text-muted">{t("rv.location")}</span><span className="block truncate text-sm font-medium">{loc.state === "failed" ? t("rv.locFail") : locLabel}</span></span>
          <button type="button" onClick={() => setShowMap(!showMap)} className="shrink-0 text-xs font-medium text-brand">{t("rv.adjust")}</button>
        </div>
        {showMap && (
          <div className="space-y-2 border-t border-line p-3">
            <LocationPicker lat={loc.lat} lng={loc.lng} set={hasLocation} onPick={(la, ln) => setLoc({ lat: +la.toFixed(6), lng: +ln.toFixed(6), state: "manual" })} />
            <div className="flex gap-2"><Input value={landmark} onChange={(e) => setLandmark(e.target.value)} placeholder={t("report.addressPh")} aria-label={t("report.address")} />
              <Button type="button" variant="secondary" size="icon" onClick={locate} aria-label={t("report.gps")}><Crosshair className="h-4 w-4" /></Button></div>
          </div>
        )}
      </section>

      {/* Optional extras */}
      <button type="button" aria-expanded={more} onClick={() => setMore(!more)} className="mt-4 flex w-full items-center justify-between rounded-lg px-1 py-2 text-sm text-muted hover:text-fg">
        {t("rv.more")}<ChevronDown className={cn("h-4 w-4 transition-transform", more && "rotate-180")} /></button>
      {more && (
        <div className="anim-menu space-y-3 rounded-xl border border-line bg-card p-4">
          <div className="flex flex-wrap items-center gap-2">
            {photos.map((p, i) => <span key={i} className="flex items-center gap-1.5 rounded-md border border-line px-2 py-1 text-xs">{p.id ? null : <Loader className="h-3 w-3 animate-spin" />}{p.name.slice(0, 20)}<button type="button" aria-label="Remove photo" onClick={() => setPhotos((x) => x.filter((_, j) => j !== i))}><X className="h-3 w-3" /></button></span>)}
            {photos.length < 3 && <Button type="button" variant="outline" size="sm" onClick={() => file.current?.click()} disabled={uploading}><ImagePlus className="h-4 w-4" />{t("report.addPhoto")}</Button>}
            <input ref={file} type="file" accept="image/jpeg,image/png,image/webp" capture="environment" multiple hidden onChange={(e) => addPhotos(e.target.files)} />
          </div>
          <Field label={t("report.affected")}><Input type="number" min={0} value={affected} onChange={(e) => setAffected(Math.max(0, Number(e.target.value) || 0))} className="max-w-32" /></Field>
          <div className="grid gap-3 sm:grid-cols-2"><Field label={t("report.name")}><Input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" /></Field>
            <Field label={t("report.contact")} hint={t("report.contactHint")}><Input value={contact} onChange={(e) => setContact(e.target.value)} autoComplete="tel" inputMode="tel" /></Field></div>
        </div>
      )}

      {/* Send — sticky so it is always one tap away on a phone */}
      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-bg/90 px-4 py-3 backdrop-blur-md" style={{ paddingBottom: "calc(0.75rem + var(--host-badge, 0px))" }}>
        <div className="mx-auto max-w-xl">
          <Button type="button" size="lg" variant="danger" className="h-14 w-full text-base" loading={submitting} disabled={!hasContent} onClick={submit}><Siren className="h-5 w-5" />{t("rv.send")}</Button>
        </div>
      </div>
    </main>
  );
}

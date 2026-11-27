"use client";
import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Crosshair, ImagePlus, Loader, X, Siren } from "lucide-react";
import { toast } from "sonner";
import { reportSchema } from "@/lib/schemas";
import { CATEGORIES, CATEGORY_KEYS } from "@/lib/constants";
import { useT } from "@/lib/i18n/provider";
import { Icon } from "@/lib/icons";
import { Button } from "@/components/ui/button";
import { Field, Input, Textarea } from "@/components/ui/fields";
import { Skeleton } from "@/components/ui/misc";
import { EmergencyNotice } from "@/components/public/PublicHeader";
import { api, ApiFail } from "@/lib/client/api";
import { clearDraft, loadDraft, queueReport, saveDraft } from "@/lib/client/offline";
import { cn } from "@/lib/utils";
import type { z } from "zod";

const LocationPicker = dynamic(() => import("@/components/map/LocationPicker"), { ssr: false, loading: () => <Skeleton className="h-64 w-full" /> });
type Form = z.input<typeof reportSchema>;

export default function ReportPage() {
  const router = useRouter();
  const { t, lang } = useT();
  const [online, setOnline] = useState(true); const [restored, setRestored] = useState(false);
  const SEV = ([1, 2, 3, 4] as const).map((v) => ({ v, l: t(`report.sev${v}` as const), d: t(`report.sev${v}d` as const) }));
  const [locSet, setLocSet] = useState(false);
  const [locating, setLocating] = useState(false);
  const [photos, setPhotos] = useState<{ id: string; name: string }[]>([]);
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const { register, handleSubmit, control, watch, setValue, setError, formState: { errors } } = useForm<Form>({
    resolver: zodResolver(reportSchema),
    defaultValues: { category: undefined, description: "", locality: "", lat: 12.9716, lng: 77.5946, affected: 1, reportedSeverity: 3, anonymous: false, reporterName: "", reporterContact: "", website: "" },
  });
  const lat = watch("lat"), lng = watch("lng"), anonymous = watch("anonymous");

  // Offline support: connection status, draft restore, and autosave of everything except photos.
  useEffect(() => {
    setOnline(navigator.onLine);
    const on = () => setOnline(true), off = () => setOnline(false);
    window.addEventListener("online", on); window.addEventListener("offline", off);
    const d = loadDraft();
    if (d && typeof d === "object") {
      const { locSet: ls, ...vals } = d as Record<string, unknown> & { locSet?: boolean };
      for (const [k, v] of Object.entries(vals)) if (v !== undefined && k !== "website") setValue(k as keyof Form, v as never);
      if (ls) setLocSet(true);
      if (vals.description || vals.locality) setRestored(true);
    }
    return () => { window.removeEventListener("online", on); window.removeEventListener("offline", off); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    const sub = watch((v) => { if (v.description || v.locality) saveDraft({ ...v, website: undefined, locSet }); });
    return () => sub.unsubscribe();
  }, [watch, locSet]);

  const pick = (la: number, ln: number) => { setValue("lat", Math.round(la * 1e6) / 1e6); setValue("lng", Math.round(ln * 1e6) / 1e6); setLocSet(true); };
  const gps = () => {
    if (!navigator.geolocation) return toast.error("Geolocation is not supported on this device");
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (p) => { pick(p.coords.latitude, p.coords.longitude); setLocating(false); toast.success("Location detected"); },
      (e) => { setLocating(false); toast.error(e.code === 1 ? "Location permission denied — tap the map to set it manually" : "Could not detect location — tap the map instead"); },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  };
  const upload = async (files: FileList | null) => {
    if (!files?.length) return;
    setUploading(true);
    for (const f of Array.from(files).slice(0, 3 - photos.length)) {
      const fd = new FormData(); fd.append("file", f);
      try {
        const res = await fetch("/api/upload", { method: "POST", body: fd }); const d = await res.json();
        if (!res.ok) throw new Error(d.error); setPhotos((p) => [...p, { id: d.id, name: f.name }]);
      } catch (e) { toast.error((e as Error).message); }
    }
    setUploading(false); if (file.current) file.current.value = "";
  };

  const onSubmit = handleSubmit(async (v) => {
    if (!locSet) return setError("locality", { message: "Set your location with GPS or by tapping the map." });
    setSubmitting(true);
    try {
      const payload = { ...v, affected: Number(v.affected), lat: Number(v.lat), lng: Number(v.lng), attachmentIds: photos.map((p) => p.id), lang };
      if (!navigator.onLine) { queueReport(payload); clearDraft(); router.push("/report/confirmation?offline=1"); return; }
      try {
        const r = await api<{ ref: string }>("/api/reports", { body: payload });
        clearDraft();
        router.push(`/report/confirmation?ref=${r.ref}`);
      } catch (e) {
        if (e instanceof ApiFail) throw e; // validation / rate limit: show the server message
        queueReport({ ...payload, attachmentIds: [] }); clearDraft(); // network failure: keep the report safe and retry automatically
        router.push("/report/confirmation?offline=1");
      }
    } catch (e) { toast.error((e as Error).message); setSubmitting(false); }
  });

  return (
    <main className="mx-auto max-w-3xl px-4 py-8 pb-24">
      <h1 className="text-3xl font-bold tracking-tight">{t("report.title")}</h1>
      <p className="mt-1 text-sm text-muted">{t("report.sub")}</p>
      <div className="mt-4"><EmergencyNotice /></div>
      {!online && <p role="status" className="mt-3 rounded-lg border border-warn/30 bg-warn/10 px-3 py-2 text-xs text-warn">{t("offline.banner")}</p>}
      {restored && <p role="status" className="mt-3 flex items-center justify-between gap-2 rounded-lg border border-brand/25 bg-brand/8 px-3 py-2 text-xs"><span>{t("draft.restored")}</span><button type="button" className="font-medium text-brand underline" onClick={() => { clearDraft(); setRestored(false); location.reload(); }}>{t("draft.discard")}</button></p>}
      <form onSubmit={onSubmit} className="mt-6 space-y-6" noValidate>
        <input type="text" tabIndex={-1} autoComplete="off" aria-hidden className="hidden" {...register("website")} />
        <section>
          <h2 className="mb-2 text-sm font-semibold">{t("report.s1")}</h2>
          <Controller control={control} name="category" render={({ field }) => (
            <div role="radiogroup" aria-label="Emergency category" className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {CATEGORY_KEYS.map((k) => { const c = CATEGORIES[k]; const on = field.value === k; return (
                <button type="button" role="radio" aria-checked={on} key={k} onClick={() => field.onChange(k)} className={cn("flex min-h-16 flex-col items-start gap-1.5 rounded-lg border p-3 text-left text-xs font-medium transition duration-200 active:scale-[.96]", on ? "border-brand bg-brand/10" : "border-line bg-card hover:border-fg/20")}>
                  <span style={{ color: c.color }}><Icon name={c.icon} className="h-5 w-5" aria-hidden /></span>{t(`cat.${k}` as const)}</button>); })}
            </div>)} />
          {errors.category && <p role="alert" className="mt-1 text-[11px] text-crit">Choose the category that fits best.</p>}
          <Field label={t("report.describe")} error={errors.description?.message} className="mt-4"><Textarea {...register("description")} placeholder={t("report.describePh")} /></Field>
        </section>
        <section className="space-y-3">
          <h2 className="text-sm font-semibold">{t("report.s2")}</h2>
          <div className="flex flex-wrap gap-2"><Button type="button" variant="secondary" onClick={gps} loading={locating}><Crosshair className="h-4 w-4" />{t("report.gps")}</Button><span className="self-center text-xs text-muted">{t("report.mapHint")}</span></div>
          <LocationPicker lat={Number(lat)} lng={Number(lng)} set={locSet} onPick={pick} />
          <Field label={t("report.address")} error={errors.locality?.message}><Input {...register("locality")} placeholder={t("report.addressPh")} /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label={t("report.lat")}><Input type="number" step="any" {...register("lat", { valueAsNumber: true, onChange: () => setLocSet(true) })} /></Field>
            <Field label={t("report.lng")}><Input type="number" step="any" {...register("lng", { valueAsNumber: true, onChange: () => setLocSet(true) })} /></Field>
          </div>
        </section>
        <section className="space-y-3">
          <h2 className="text-sm font-semibold">{t("report.s3")}</h2>
          <Controller control={control} name="reportedSeverity" render={({ field }) => (
            <div role="radiogroup" aria-label="Severity" className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {SEV.map((s) => (<button type="button" role="radio" aria-checked={field.value === s.v} key={s.v} onClick={() => field.onChange(s.v)} className={cn("rounded-lg border p-3 text-left transition duration-200 active:scale-[.96]", field.value === s.v ? (s.v === 4 ? "border-crit bg-crit/10" : "border-brand bg-brand/10") : "border-line bg-card hover:border-fg/20")}><span className="block text-xs font-semibold">{s.l}</span><span className="text-[11px] text-muted">{s.d}</span></button>))}
            </div>)} />
          <Field label={t("report.affected")} error={errors.affected?.message} className="max-w-48"><Input type="number" min={0} {...register("affected", { valueAsNumber: true })} /></Field>
        </section>
        <section className="space-y-3">
          <h2 className="text-sm font-semibold">{t("report.s4")} <span className="font-normal text-muted">{t("report.photoOpt")}</span></h2>
          <div className="flex flex-wrap items-center gap-2">
            {photos.map((p) => (<span key={p.id} className="flex items-center gap-1.5 rounded-md border border-line bg-card px-2 py-1 text-xs">{p.name.slice(0, 22)}<button type="button" aria-label={`Remove ${p.name}`} onClick={() => setPhotos((x) => x.filter((y) => y.id !== p.id))}><X className="h-3 w-3" /></button></span>))}
            {photos.length < 3 && <Button type="button" variant="outline" size="sm" onClick={() => file.current?.click()} disabled={uploading}>{uploading ? <Loader className="h-4 w-4 animate-spin" /> : <ImagePlus className="h-4 w-4" />}{t("report.addPhoto")}</Button>}
            <input ref={file} type="file" accept="image/jpeg,image/png,image/webp" multiple hidden onChange={(e) => upload(e.target.files)} />
          </div>
        </section>
        <section className="space-y-3">
          <h2 className="text-sm font-semibold">{t("report.s5")}</h2>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="h-4 w-4 accent-[#4389FF]" {...register("anonymous")} />{t("report.anon")} <span className="text-xs text-muted">{t("report.anonNote")}</span></label>
          {!anonymous && <div className="grid gap-3 sm:grid-cols-2"><Field label={t("report.name")}><Input {...register("reporterName")} autoComplete="name" /></Field><Field label={t("report.contact")} hint={t("report.contactHint")}><Input {...register("reporterContact")} autoComplete="tel" /></Field></div>}
        </section>
        <Button type="submit" size="lg" variant="danger" className="w-full" loading={submitting}><Siren className="h-5 w-5" />{t("report.submit")}</Button>
      </form>
    </main>
  );
}

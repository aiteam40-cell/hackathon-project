"use client";
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/fields";
import { Badge } from "@/components/ui/badge";
import { api } from "@/lib/client/api";
import { INCIDENT_STATUSES } from "@/lib/constants";
import { formatDateTime } from "@/lib/format";
import { useT } from "@/lib/i18n/provider";
import type { IncidentStatus } from "@/lib/types";

interface Result { ref: string; category: string; locality: string; status: IncidentStatus; createdAt: string; updatedAt: string; events: { at: string; text: string }[] }

function Body() {
  const sp = useSearchParams();
  const { t } = useT();
  const [ref, setRef] = useState(sp.get("ref") ?? "");
  const [res, setRes] = useState<Result | null>(null);
  const [err, setErr] = useState(""); const [loading, setLoading] = useState(false);
  const lookup = async (r: string) => {
    setLoading(true); setErr("");
    try { setRes(await api<Result>(`/api/track?ref=${encodeURIComponent(r)}`)); } catch (e) { setRes(null); setErr((e as Error).message); }
    setLoading(false);
  };
  useEffect(() => { const r = sp.get("ref"); if (r) void lookup(r); }, [sp]);
  return (
    <main className="mx-auto max-w-xl px-4 py-10">
      <h1 className="text-3xl font-bold tracking-tight">{t("track.title")}</h1>
      <p className="mt-1 text-sm text-muted">{t("track.sub")}</p>
      <form className="mt-5 flex gap-2" onSubmit={(e) => { e.preventDefault(); void lookup(ref); }}>
        <Input value={ref} onChange={(e) => setRef(e.target.value.toUpperCase())} placeholder="RQ-1042" aria-label="Report reference" className="font-mono" />
        <Button type="submit" loading={loading}><Search className="h-4 w-4" />{t("track.btn")}</Button>
      </form>
      {err && <p role="alert" className="mt-4 rounded-lg border border-crit/30 bg-crit/10 p-3 text-sm text-crit">{err}</p>}
      {res && (
        <div className="mt-6 rounded-xl border border-line bg-card p-5">
          <div className="flex items-center justify-between"><span className="font-mono text-lg font-bold">{res.ref}</span><Badge tone={INCIDENT_STATUSES[res.status].tone}>{t(`status.${res.status}` as const)}</Badge></div>
          <p className="mt-1 text-sm text-muted">{res.category} · {res.locality}</p>
          <ol className="mt-4 space-y-3 border-l border-line pl-4">
            {res.events.map((e, i) => (<li key={i} className="relative text-sm"><span className="absolute -left-[21px] top-1.5 h-2 w-2 rounded-full bg-brand" />{e.text}<span className="block font-mono text-[11px] text-muted">{formatDateTime(e.at)}</span></li>))}
          </ol>
          <p className="mt-4 text-[11px] text-muted">{t("track.note")}</p>
        </div>
      )}
    </main>
  );
}
export default function Track() { return <Suspense><Body /></Suspense>; }

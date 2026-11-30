"use client";
import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/fields";
import { LiveStatus } from "@/components/public/LiveStatus";
import { useT } from "@/lib/i18n/provider";

function Body() {
  const sp = useSearchParams(); const router = useRouter();
  const { t } = useT();
  const [ref, setRef] = useState(sp.get("ref") ?? "");
  const [active, setActive] = useState(sp.get("ref") ?? "");
  const [err, setErr] = useState("");
  useEffect(() => { setActive(sp.get("ref") ?? ""); }, [sp]);
  return (
    <main className="mx-auto max-w-xl px-4 py-10">
      <h1 className="text-3xl font-bold tracking-tight">{t("track.title")}</h1>
      <p className="mt-1 text-sm text-muted">{t("track.sub")}</p>
      <form className="mt-5 flex gap-2" onSubmit={(e) => { e.preventDefault(); const r = ref.trim().toUpperCase(); if (!/^RQ-\d{3,6}$/.test(r)) { setErr("Enter a reference like RQ-1042"); return; } setErr(""); setActive(r); router.replace(`/track?ref=${r}`); }}>
        <Input value={ref} onChange={(e) => setRef(e.target.value.toUpperCase())} placeholder="RQ-1042" aria-label="Report reference" className="font-mono" />
        <Button type="submit"><Search className="h-4 w-4" />{t("track.btn")}</Button>
      </form>
      {err && <p role="alert" className="mt-3 text-sm text-crit">{err}</p>}
      {active && <div className="mt-6"><LiveStatus key={active} refCode={active} /></div>}
      <p className="mt-4 text-[11px] text-muted">{t("track.note")}</p>
    </main>
  );
}
export default function Track() { return <Suspense><Body /></Suspense>; }

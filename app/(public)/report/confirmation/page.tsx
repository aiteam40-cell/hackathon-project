"use client";
import { Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { CircleCheck, Copy } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { EmergencyNotice } from "@/components/public/PublicHeader";
import { LiveStatus } from "@/components/public/LiveStatus";
import { useT } from "@/lib/i18n/provider";

function Body() {
  const sp = useSearchParams(); const ref = sp.get("ref") ?? ""; const offline = sp.get("offline") === "1";
  const { t } = useT();
  if (offline) return (
    <main className="mx-auto max-w-xl px-4 py-14 text-center">
      <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-warn/15 text-warn"><CircleCheck className="h-8 w-8" /></span>
      <h1 className="mt-4 text-2xl font-bold">{t("offline.title")}</h1><p className="mt-2 text-sm text-muted">{t("offline.body")}</p>
      <div className="mt-6 flex flex-wrap justify-center gap-2"><a href="tel:112" className="inline-flex h-11 items-center rounded-lg bg-crit px-5 text-sm font-medium text-white">112</a><Link href="/user" className="inline-flex h-11 items-center rounded-lg border border-line px-4 text-sm transition hover:bg-fg/5">{t("conf.home")}</Link></div>
    </main>
  );
  return (
    <main className="mx-auto max-w-xl px-4 py-10">
      <div className="text-center">
        <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-ok/15 text-ok"><CircleCheck className="h-8 w-8" /></span>
        <h1 className="mt-4 text-2xl font-bold">{t("conf.title")}</h1>
        <p className="mt-2 flex items-center justify-center gap-2 text-sm text-muted">{t("conf.ref")}: <span className="font-mono text-base font-bold text-fg">{ref}</span>
          <Button size="sm" variant="ghost" onClick={() => { void navigator.clipboard?.writeText(ref); toast.success("Copied"); }} aria-label={t("conf.copy")}><Copy className="h-3.5 w-3.5" /></Button></p>
      </div>
      {ref && <div className="mt-6"><LiveStatus refCode={ref} /></div>}
      <div className="mt-6 flex justify-center"><Link href="/user" className="inline-flex h-10 items-center rounded-lg border border-line px-4 text-sm transition hover:bg-fg/5">{t("conf.home")}</Link></div>
      <div className="mt-8"><EmergencyNotice /></div>
    </main>
  );
}
export default function Confirmation() { return <Suspense><Body /></Suspense>; }

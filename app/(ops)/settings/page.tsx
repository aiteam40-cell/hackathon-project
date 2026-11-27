"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Database, Brain, Radio, RotateCcw, Lock } from "lucide-react";
import { useOps } from "@/lib/client/ops";
import { api, act } from "@/lib/client/api";
import { PageHeader, Card, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Field, Input, Select } from "@/components/ui/fields";
import { Skeleton } from "@/components/ui/misc";
import { Dialog } from "@/components/ui/dialog";
import { ROLES } from "@/lib/constants";

export default function Settings() {
  const { state, isAdmin, user, refresh } = useOps(); const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null); const [reset, setReset] = useState(false);
  if (!state) return <Skeleton className="h-96" />;
  const s = state.settings;
  const patch = async (p: Record<string, unknown>, k: string) => { setBusy(k); await act(() => api("/api/admin/settings", { method: "PATCH", body: p }), "Setting saved"); setBusy(null); void refresh(); };
  const dis = !isAdmin;
  return (
    <div>
      <PageHeader title="Settings" subtitle={isAdmin ? "Integrations and operational thresholds." : "Read-only — administrators can change these settings."} />
      <div className="grid gap-4 lg:grid-cols-2">
        <Card><CardHeader title="Integrations" subtitle="What is live vs. simulated in this deployment" />
          <ul className="divide-y divide-line">
            {[{ icon: Brain, name: "Claude AI analysis", on: state.integrations.ai === "claude", onT: "Active (server-side)", offT: "Not configured — rule-based fallback in use" },
              { icon: Database, name: "Supabase (PostgreSQL / Auth)", on: state.integrations.supabase, onT: "Environment configured", offT: "Not configured — demo data store in use. Run supabase/migrations to enable." },
              { icon: Radio, name: "Realtime transport", on: true, onT: "Server-Sent Events with polling fallback", offT: "" }].map((x) => (
              <li key={x.name} className="flex items-start gap-3 p-4"><span className="grid h-9 w-9 place-items-center rounded-lg bg-elev text-muted"><x.icon className="h-4 w-4" /></span><div className="flex-1"><p className="text-sm font-medium">{x.name}</p><p className="text-xs text-muted">{x.on ? x.onT : x.offT}</p></div><Badge tone={x.on ? "green" : "amber"}>{x.on ? "Live" : "Demo"}</Badge></li>))}
          </ul><p className="border-t border-line p-4 text-[11px] text-muted">Mode: <b className="text-warn">{state.integrations.mode.toUpperCase()}</b>. Incidents, resources and volunteers are simulated records. No external emergency service is contacted.</p></Card>
        <Card><CardHeader title="AI behaviour" />
          <div className="space-y-4 p-4"><Field label="Analysis mode" hint="Rules-only never calls an external AI service"><Select disabled={dis} value={s.aiMode} onChange={(e) => patch({ aiMode: e.target.value }, "mode")}><option value="auto">Claude when available, rules as fallback</option><option value="rules_only">Rule-based only</option></Select></Field>
            <label className="flex items-center justify-between gap-4 text-sm"><span>Analyse new reports automatically<span className="block text-xs text-muted">Runs after the report is saved; never delays submission.</span></span><input type="checkbox" className="h-5 w-5 accent-[#4389FF]" disabled={dis} checked={s.autoAnalyze} onChange={(e) => patch({ autoAnalyze: e.target.checked }, "auto")} /></label></div></Card>
        <Card><CardHeader title="Duplicate detection thresholds" />
          <div className="grid gap-4 p-4 sm:grid-cols-3">
            <Field label="Radius (m)"><Input type="number" disabled={dis} defaultValue={s.duplicateRadiusM} min={100} max={5000} onBlur={(e) => Number(e.target.value) !== s.duplicateRadiusM && patch({ duplicateRadiusM: Number(e.target.value) }, "r")} /></Field>
            <Field label="Window (min)"><Input type="number" disabled={dis} defaultValue={s.duplicateWindowMin} min={10} max={1440} onBlur={(e) => Number(e.target.value) !== s.duplicateWindowMin && patch({ duplicateWindowMin: Number(e.target.value) }, "w")} /></Field>
            <Field label="Min. similarity"><Input type="number" step="0.05" disabled={dis} defaultValue={s.duplicateThreshold} min={0.3} max={0.95} onBlur={(e) => Number(e.target.value) !== s.duplicateThreshold && patch({ duplicateThreshold: Number(e.target.value) }, "t")} /></Field></div>
          <p className="px-4 pb-4 text-[11px] text-muted">Applies to newly submitted reports. Pairs above the threshold are only suggested — merging always needs a dispatcher.</p></Card>
        <Card><CardHeader title="Your session" />
          <div className="space-y-3 p-4 text-sm"><p className="flex items-center gap-2"><Lock className="h-4 w-4 text-muted" />{user.name} · {ROLES[user.role].label}</p>
            {isAdmin && <Button variant="outline" onClick={() => setReset(true)}><RotateCcw className="h-4 w-4" />Reset demo data</Button>}<span className="hidden">{busy}</span></div></Card>
      </div>
      <Dialog open={reset} onOpenChange={setReset} title="Reset demo data?" description="Replaces all incidents, assignments, volunteers and notes with a fresh seed. User-submitted reports are deleted.">
        <div className="flex justify-end gap-2"><Button variant="ghost" onClick={() => setReset(false)}>Cancel</Button><Button variant="danger" onClick={async () => { await act(() => api("/api/admin/reset", { body: {} }), "Demo data reset"); setReset(false); void refresh(); router.refresh(); }}>Reset</Button></div></Dialog>
    </div>
  );
}

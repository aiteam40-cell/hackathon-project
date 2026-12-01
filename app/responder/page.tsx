"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { Ambulance, Check, CheckCircle2, LayoutDashboard, LogOut, MapPin, MessageSquare, Navigation, Siren, X } from "lucide-react";
import { LogoLink } from "@/components/LogoLink";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { A11yMenu } from "@/components/A11yMenu";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Button } from "@/components/ui/button";
import { Badge, CategoryChip, PriorityBadge } from "@/components/ui/badge";
import { Dialog } from "@/components/ui/dialog";
import { Field, Textarea } from "@/components/ui/fields";
import { EmptyState, Skeleton } from "@/components/ui/misc";
import { TeamChat } from "@/components/ops/TeamChat";
import { HazardPanel } from "@/components/ops/HazardPanel";
import { api, act } from "@/lib/client/api";
import { burst } from "@/lib/client/burst";
import { applyRoleTheme } from "@/lib/roles-ui";
import { timeAgo } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { Assignment, Category, Message, Notification, Priority, Resource } from "@/lib/types";

interface RInc { id: string; ref: string; category: Category; priority: Priority; urgency: number; status: string; description: string; aiSummary: string; locality: string; address: string; lat: number; lng: number; affected: number; aiActions: string[]; aiMissing: string[]; createdAt: string; distanceKm: number }
interface RState { resource: Resource & { typeLabel: string }; assignments: Assignment[]; incidents: RInc[]; messages: Message[]; notifications: Notification[] }

const STEP: Record<string, { next?: "en_route" | "on_scene" | "complete"; label: string; tone: string }> = {
  assigned: { label: "Waiting for you", tone: "amber" }, en_route: { next: "on_scene", label: "En route", tone: "blue" },
  on_scene: { next: "complete", label: "On scene", tone: "violet" }, completed: { label: "Completed", tone: "green" }, cancelled: { label: "Declined / cancelled", tone: "neutral" },
};

/** Responder interface (PRD §5C): assignment alerts, accept/decline, navigation, dispatcher chat, status and completion report. */
export default function ResponderHome() {
  const router = useRouter();
  const [s, setS] = useState<RState | null>(null); const [err, setErr] = useState(""); const [me, setMe] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [decline, setDecline] = useState<Assignment | null>(null); const [reason, setReason] = useState("");
  const [finish, setFinish] = useState<Assignment | null>(null); const [report, setReport] = useState("");
  useEffect(() => { applyRoleTheme("responder"); return () => applyRoleTheme(null); }, []);
  const load = useCallback(async () => { try { setS(await api<RState>("/api/responder/state")); setErr(""); } catch (e) { setErr((e as Error).message); } }, []);
  useEffect(() => {
    void load(); void api<{ user: { id: string } | null }>("/api/auth/me").then((r) => setMe(r.user?.id ?? "")).catch(() => {});
    const es = new EventSource("/api/stream"); es.addEventListener("change", () => void load());
    const t = setInterval(load, 15000); return () => { es.close(); clearInterval(t); };
  }, [load]);

  const doAction = async (a: Assignment, action: string, note?: string, el?: HTMLElement | null) => {
    setBusy(a.id + action);
    const ok = await act(() => api(`/api/responder/assignments/${a.id}`, { body: { action, note } }), { accept: "Accepted — dispatcher notified", decline: "Declined — dispatcher will reassign", en_route: "Status: en route", on_scene: "Status: on scene", complete: "Completed — thank you!" }[action]);
    setBusy(null); if (ok && action === "complete") burst(el ?? null); void load(); return ok;
  };

  const active = s?.assignments.filter((a) => ["assigned", "en_route", "on_scene"].includes(a.status)) ?? [];
  const past = s?.assignments.filter((a) => ["completed", "cancelled"].includes(a.status)).slice(0, 8) ?? [];
  const inc = (id: string) => s?.incidents.find((i) => i.id === id);

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-2 border-b border-line bg-bg/85 px-4 backdrop-blur-md">
        <LogoLink href="/responder" className="flex items-center gap-2.5 font-bold"><span className="grid h-9 w-9 place-items-center rounded-lg bg-brand"><Siren className="h-5 w-5 text-white" /></span><span className="leading-tight">Sentinel<span className="block text-[10px] font-semibold uppercase tracking-[.14em] text-brand">Field Unit</span></span></LogoLink>
        <div className="flex items-center gap-1.5"><LanguageSwitcher compact /><A11yMenu /><span className="hidden sm:contents"><ThemeToggle /></span>
          <Link href="/command-center" aria-label="Command Center" className="hidden h-10 items-center gap-1.5 rounded-lg border border-line px-3 text-sm sm:flex"><LayoutDashboard className="h-4 w-4" />Board</Link>
          <button aria-label="Sign out" onClick={async () => { await api("/api/auth/logout", { body: {} }); router.push("/"); router.refresh(); }} className="grid h-10 w-10 place-items-center rounded-lg border border-line text-muted"><LogOut className="h-4 w-4" /></button></div>
      </header>
      <main className="mx-auto max-w-xl px-4 pb-24 pt-5">
        {err && !s && <EmptyState icon={<Ambulance className="h-5 w-5" />} title="No unit linked" body={err} />}
        {!s && !err && <div className="space-y-3"><Skeleton className="h-24" /><Skeleton className="h-72" /></div>}
        {s && (
          <>
            <div className="flex items-center gap-3 rounded-2xl border border-line bg-card p-4">
              <span className="grid h-12 w-12 place-items-center rounded-xl bg-brand/12 text-brand"><Ambulance className="h-6 w-6" /></span>
              <div className="flex-1"><p className="font-semibold">{s.resource.name}</p><p className="text-xs text-muted">{s.resource.typeLabel} · {s.resource.capabilities.join(", ")}</p></div>
              <Badge tone={s.resource.status === "available" ? "green" : "blue"}>{s.resource.status.replace("_", " ")}</Badge>
            </div>

            <h2 className="mb-2 mt-6 text-xs font-semibold uppercase tracking-wider text-muted">Your assignments</h2>
            {active.length === 0 && <div className="rounded-2xl border border-dashed border-line p-8 text-center text-sm text-muted"><CheckCircle2 className="mx-auto mb-2 h-6 w-6 text-ok" />No active assignment. New ones appear here instantly.</div>}
            <AnimatePresence>
              {active.map((a) => { const i = inc(a.incidentId); if (!i) return null; const pending = a.status === "assigned" && !a.acceptedAt; return (
                <motion.article key={a.id} layout initial={{ opacity: 0, y: 12, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, scale: 0.96 }}
                  className={cn("mb-4 overflow-hidden rounded-2xl border bg-card", pending ? "border-crit/50 shadow-[0_0_0_4px_rgba(255,71,87,.08)]" : "border-line")}>
                  {pending && <p className="flex items-center gap-2 bg-crit px-4 py-2 text-sm font-semibold text-white"><span className="h-2 w-2 animate-ping rounded-full bg-white" />New assignment — please respond</p>}
                  <div className="space-y-3 p-4">
                    <div className="flex flex-wrap items-center gap-2"><span className="font-mono font-bold">{i.ref}</span><PriorityBadge priority={i.priority} urgency={i.urgency} /><CategoryChip category={i.category} /><Badge tone={STEP[a.status].tone as never}>{pending ? "Not accepted" : STEP[a.status].label}</Badge></div>
                    <p className="text-[15px] leading-relaxed">{i.aiSummary}</p>
                    <p className="flex items-center gap-1.5 text-sm text-muted"><MapPin className="h-4 w-4 shrink-0 text-brand" />{i.address || i.locality} · ~{i.distanceKm} km · {timeAgo(i.createdAt)}</p>
                    {a.notes && <p className="rounded-lg bg-bg2 p-2.5 text-sm"><b>Dispatcher:</b> {a.notes}</p>}
                    <HazardPanel text={i.description} compact />
                    {i.aiActions.length > 0 && <details className="rounded-lg bg-bg2 p-2.5 text-sm"><summary className="cursor-pointer font-medium">AI briefing</summary><ul className="mt-2 list-disc space-y-1 pl-4 text-muted">{i.aiActions.map((x) => <li key={x}>{x}</li>)}{i.aiMissing.slice(0, 2).map((x) => <li key={x}>Unknown: {x}</li>)}</ul></details>}
                    <div className="grid grid-cols-2 gap-2">
                      <a href={`https://www.google.com/maps/dir/?api=1&destination=${i.lat},${i.lng}`} target="_blank" rel="noreferrer" className="col-span-2 flex h-12 items-center justify-center gap-2 rounded-xl border border-line bg-bg2 font-semibold"><Navigation className="h-4 w-4 text-brand" />Navigate</a>
                      {pending ? <>
                        <Button size="lg" variant="success" className="h-12" loading={busy === a.id + "accept"} onClick={() => doAction(a, "accept")}><Check className="h-5 w-5" />Accept</Button>
                        <Button size="lg" variant="secondary" className="h-12" onClick={() => { setDecline(a); setReason(""); }}><X className="h-5 w-5" />Decline</Button>
                      </> : a.status === "assigned" ? <Button size="lg" className="col-span-2 h-12" loading={busy === a.id + "en_route"} onClick={() => doAction(a, "en_route")}><Navigation className="h-5 w-5" />I&apos;m on my way</Button>
                        : STEP[a.status].next === "on_scene" ? <Button size="lg" className="col-span-2 h-12" loading={busy === a.id + "on_scene"} onClick={() => doAction(a, "on_scene")}><MapPin className="h-5 w-5" />I&apos;ve arrived</Button>
                        : <Button size="lg" variant="success" className="col-span-2 h-12" onClick={() => { setFinish(a); setReport(""); }}><CheckCircle2 className="h-5 w-5" />Complete &amp; report</Button>}
                    </div>
                  </div>
                  <details className="border-t border-line" open={s.messages.some((m) => m.incidentId === i.id)}>
                    <summary className="flex cursor-pointer items-center gap-2 px-4 py-3 text-sm font-medium"><MessageSquare className="h-4 w-4 text-brand" />Dispatcher chat ({s.messages.filter((m) => m.incidentId === i.id).length})</summary>
                    <TeamChat incidentId={i.id} messages={s.messages.filter((m) => m.incidentId === i.id)} meId={me} onSent={load} />
                  </details>
                </motion.article>); })}
            </AnimatePresence>

            {past.length > 0 && <><h2 className="mb-2 mt-6 text-xs font-semibold uppercase tracking-wider text-muted">Recent</h2>
              <ul className="divide-y divide-line rounded-2xl border border-line bg-card">{past.map((a) => { const i = inc(a.incidentId); return i && (
                <li key={a.id} className="flex items-center justify-between gap-3 px-4 py-3 text-sm"><span><b className="font-mono">{i.ref}</b> · {i.locality}{a.declinedReason ? <span className="block text-xs text-muted">Declined: {a.declinedReason}</span> : a.completionNote ? <span className="block text-xs text-muted">{a.completionNote}</span> : null}</span><Badge tone={STEP[a.status].tone as never}>{STEP[a.status].label}</Badge></li>); })}</ul></>}
          </>)}
      </main>

      <Dialog open={!!decline} onOpenChange={(o) => !o && setDecline(null)} title="Decline this assignment?" description="The dispatcher is alerted immediately to reassign it.">
        <Field label="Reason"><Textarea value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Still on scene at another incident" /></Field>
        <div className="mt-3 flex justify-end gap-2"><Button variant="ghost" onClick={() => setDecline(null)}>Cancel</Button><Button variant="danger" disabled={reason.trim().length < 3} onClick={async () => { if (decline && (await doAction(decline, "decline", reason))) setDecline(null); }}>Decline</Button></div>
      </Dialog>
      <Dialog open={!!finish} onOpenChange={(o) => !o && setFinish(null)} title="Completion report" description="What was done? The dispatcher and the incident timeline get this report.">
        <Field label="Report"><Textarea value={report} onChange={(e) => setReport(e.target.value)} placeholder="e.g. Patient stabilised and transported to Victoria Hospital." /></Field>
        <div className="mt-3 flex justify-end gap-2"><Button variant="ghost" onClick={() => setFinish(null)}>Cancel</Button><Button variant="success" onClick={async (e) => { const el = e.currentTarget; if (finish && (await doAction(finish, "complete", report, el))) setFinish(null); }}>Submit &amp; complete</Button></div>
      </Dialog>
    </div>
  );
}

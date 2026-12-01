"use client";
import { useEffect, useMemo, useState } from "react";
import { Collapsible } from "@/components/ui/collapsible";
import Link from "next/link";
import dynamic from "next/dynamic";
import { useParams } from "next/navigation";
import { Radar, Mic, Split, ArrowLeft, BadgeCheck, Brain, HelpCircle, Siren, Users2, CheckCircle2, ChevronRight, GitMerge, ImageIcon, Lock, MessageSquarePlus, RefreshCw, Send, Sparkles, Truck, UserPlus, Users, TriangleAlert } from "lucide-react";
import { useOps } from "@/lib/client/ops";
import { api, act } from "@/lib/client/api";
import { Card, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge, CategoryChip, DemoTag, PriorityBadge, StatusBadge, VerificationBadge } from "@/components/ui/badge";
import { LANGS } from "@/lib/i18n";
import { Dialog } from "@/components/ui/dialog";
import { Field, Select, Textarea, Input } from "@/components/ui/fields";
import { EmptyState, Mono, Skeleton } from "@/components/ui/misc";
import { DispatchDialog } from "@/components/ops/dispatch-dialog";
import { DuplicateReview } from "@/components/ops/duplicate-review";
import { TeamChat } from "@/components/ops/TeamChat";
import { HazardPanel } from "@/components/ops/HazardPanel";
import { CallerScript } from "@/components/ops/CallerScript";
import { SimilarCases } from "@/components/ops/SimilarCases";
import { askAI } from "@/components/ops/CommandAssistant";
import { burst } from "@/lib/client/burst";
import { MessageSquare } from "lucide-react";
import { ASSIGNMENT_STATUSES, CATEGORIES, INCIDENT_STATUSES, PRIORITIES, RESOURCE_TYPES, SKILLS, URGENCY_COLOR, priorityFromUrgency, urgencyOf } from "@/lib/constants";
import { recommendVolunteers, volunteersAllowed } from "@/lib/ai/recommend";
import { formatDateTime, formatDistance, timeAgo } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { AssignmentStatus, IncidentStatus, Priority } from "@/lib/types";

const IncidentMap = dynamic(() => import("@/components/map/IncidentMap"), { ssr: false, loading: () => <Skeleton className="h-full w-full rounded-none" /> });
export const TASK_LABEL: Record<string, string> = { open: "Open", offered: "Waiting for reply", accepted: "Accepted", declined: "Declined", in_progress: "En route", on_scene: "On scene", completed: "Resolved" };
const NEXT: Record<string, { to: AssignmentStatus; label: string }> = { assigned: { to: "en_route", label: "Mark en route" }, en_route: { to: "on_scene", label: "Mark on scene" }, on_scene: { to: "completed", label: "Mark completed" } };

export default function IncidentDetail() {
  const { id } = useParams<{ id: string }>();
  const { state, loading, incident, isDispatcher, user, refresh } = useOps();
  const [assignOpen, setAssignOpen] = useState(false);
  const [prioOpen, setPrioOpen] = useState(false);
  const [taskOpen, setTaskOpen] = useState(false);
  const [resolveOpen, setResolveOpen] = useState(false);
  const [verifyOpen, setVerifyOpen] = useState(false);
  const [note, setNote] = useState(""); const [busy, setBusy] = useState<string | null>(null);
  const inc = incident(decodeURIComponent(id));

  const data = useMemo(() => {
    if (!state || !inc) return null;
    return {
      assignments: state.assignments.filter((a) => a.incidentId === inc.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
      timeline: state.timeline.filter((t) => t.incidentId === inc.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
      notes: state.notes.filter((n) => n.incidentId === inc.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
      files: state.attachments.filter((a) => a.incidentId === inc.id),
      tasks: state.volunteerAssignments.filter((t) => t.incidentId === inc.id),
      dups: state.duplicates.filter((d) => d.status !== "merged" && (d.incidentId === inc.id || d.otherId === inc.id)),
      merged: state.incidents.filter((i) => i.mergedInto === inc.id),
      vrecs: recommendVolunteers(inc, state.volunteers, 3),
    };
  }, [state, inc]);

  if (loading) return <div className="space-y-4"><Skeleton className="h-10 w-80" /><Skeleton className="h-96" /></div>;
  if (!inc || !state || !data) return <Card><EmptyState icon={<TriangleAlert className="h-5 w-5" />} title="Incident not found" action={<Link href="/incidents" className="text-sm text-brand">Back to incidents</Link>} /></Card>;
  const closed = inc.status === "resolved" || inc.status === "merged";
  const run = async (key: string, fn: () => Promise<unknown>, msg: string) => { setBusy(key); await act(fn, msg); await refresh(); setBusy(null); };
  const resName = (rid: string) => state.resources.find((r) => r.id === rid)?.name ?? rid;
  const volName = (vid?: string) => (vid ? state.volunteers.find((v) => v.id === vid)?.name ?? "Volunteer" : "Unclaimed");
  const primary = inc.mergedInto ? state.incidents.find((i) => i.id === inc.mergedInto) : null;

  return (
    <div>
      <Link href="/incidents" className="mb-3 inline-flex items-center gap-1 text-xs text-muted hover:text-fg"><ArrowLeft className="h-3 w-3" />All incidents</Link>
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2"><h1 className="font-mono text-2xl font-bold sm:text-3xl">{inc.ref}</h1><PriorityBadge priority={inc.priority} urgency={urgencyOf(inc)} /><StatusBadge status={inc.status} /><VerificationBadge status={inc.verification} />{inc.escalatedAt && !closed && <Badge tone="red"><Siren className="h-3 w-3" />Escalated</Badge>}{inc.demo && <DemoTag />}{inc.priorityOverridden && <Badge tone="violet">Score set by coordinator</Badge>}{inc.inputMode === "voice" && <Badge tone="blue"><Mic className="h-3 w-3" />Voice report</Badge>}{inc.inputMode === "sos" && <Badge tone="red"><Siren className="h-3 w-3" />Silent SOS</Badge>}</div>
          <div className="mt-2 flex flex-wrap items-center gap-3 text-sm text-muted"><CategoryChip category={inc.category} /><span>·</span><span>{inc.locality}</span><span>·</span><span className="font-mono text-xs">Reported {formatDateTime(inc.createdAt)} ({timeAgo(inc.createdAt)})</span></div>
        </div>
        {isDispatcher && !closed && (
          <div className="flex flex-wrap items-center gap-2">
            <Select aria-label="Update status" className="h-10 w-40" value={inc.status} disabled={busy === "status"} onChange={(e) => run("status", () => api(`/api/incidents/${inc.id}/status`, { body: { status: e.target.value as IncidentStatus } }), "Status updated")}>
              {(Object.keys(INCIDENT_STATUSES) as IncidentStatus[]).filter((s) => s !== "merged" && s !== "resolved").map((s) => <option key={s} value={s}>{INCIDENT_STATUSES[s].label}</option>)}
            </Select>
            <Button variant="secondary" onClick={() => setPrioOpen(true)}>Change urgency</Button>
            <Button onClick={() => setAssignOpen(true)}><Truck className="h-4 w-4" />Assign resource</Button>
            <Button variant="success" onClick={() => setResolveOpen(true)}><CheckCircle2 className="h-4 w-4" />Resolve</Button>
          </div>
        )}
      </div>

      {!closed && (
        <div className="mb-4 flex flex-wrap items-center gap-2 rounded-xl border border-brand/30 bg-brand/5 px-3 py-2.5">
          <span className="flex items-center gap-1.5 text-xs font-semibold text-brand"><Sparkles className="h-3.5 w-3.5" />AI Copilot</span>
          {[`Summarise ${inc.ref}`, `Who should I send to ${inc.ref}?`, ...(isDispatcher ? [`Assign best unit to ${inc.ref}`, `Ask volunteer for ${inc.ref}`] : [])].map((c) => (
            <button key={c} onClick={() => askAI(c)} className="rounded-lg border border-line bg-card px-2.5 py-1.5 text-xs font-medium transition hover:border-brand/40">{c.replace(` ${inc.ref}`, "").replace(/ (to|for)(\?)?$/, "$2")}</button>))}
        </div>)}
      {primary && <div className="mb-4 flex flex-wrap items-center gap-2 rounded-lg border border-line bg-elev px-4 py-3 text-sm"><GitMerge className="h-4 w-4 text-brand" /><span className="flex-1">This report was merged into <Link className="font-mono text-brand hover:underline" href={`/incidents/${primary.ref}`}>{primary.ref}</Link> as a duplicate.</span>
        {isDispatcher && <Button size="sm" variant="outline" loading={busy === "split"} onClick={() => run("split", () => api(`/api/incidents/${inc.id}/split`, { method: "POST", body: {} }), `${inc.ref} is a separate incident again`)}><Split className="h-3.5 w-3.5" />Not a duplicate — split</Button>}</div>}

      {(() => {
        const ev = state.areaEvents.find((e) => e.status === "confirmed" && e.incidentIds.includes(inc.id));
        const cl = !ev && state.areaClusters.find((c) => c.incidentIds.includes(inc.id));
        if (ev) return <div className="mb-4 flex flex-wrap items-center gap-2 rounded-lg border border-crit/30 bg-crit/8 px-4 py-3 text-sm"><Radar className="h-4 w-4 text-crit" /><span className="flex-1">Part of area-wide event <b className="font-mono">{ev.ref}</b> — {ev.label} around {ev.areaName}, {ev.incidentIds.length} linked reports. Confirmed by {ev.decidedBy}.</span><Link href="/command-center" className="text-xs font-medium text-brand">View on dashboard</Link></div>;
        if (cl) return <div className="mb-4 flex flex-wrap items-center gap-2 rounded-lg border border-warn/30 bg-warn/8 px-4 py-3 text-sm"><Radar className="h-4 w-4 text-warn" /><span className="flex-1"><b>AI:</b> this may be part of an area-wide {cl.label} pattern around {cl.areaName} ({cl.incidentIds.length} reports from {cl.sources} reporters, {Math.round(cl.confidence * 100)}% confidence). Not confirmed yet.</span><Link href="/command-center" className="text-xs font-medium text-brand">Review evidence</Link></div>;
        return null;
      })()}
      {inc.inputMode === "sos" && !closed && (
        <div role="alert" className="mb-4 flex items-start gap-2 rounded-lg border border-crit/30 bg-crit/8 px-4 py-3 text-sm"><Siren className="mt-0.5 h-4 w-4 shrink-0 text-crit" /><p><b className="text-crit">Silent SOS:</b> the reporter sent only their location because they could not talk. Don&apos;t call them back unless you know it is safe — send the nearest police or responder to the location.</p></div>
      )}
      {inc.escalatedAt && !closed && !data.assignments.some((a) => a.status !== "cancelled") && (
        <div role="alert" className="mb-4 flex items-start gap-2 rounded-lg border border-crit/30 bg-crit/8 px-4 py-3 text-sm"><Siren className="mt-0.5 h-4 w-4 shrink-0 text-crit" /><p><b className="text-crit">Escalated:</b> this {inc.priority} incident passed its response target with no resource assigned. A coordinator must review and dispatch — Sentinel never dispatches automatically.</p></div>
      )}
      <div className="grid gap-4 xl:grid-cols-[1fr_400px]">
        <div className="space-y-4">
          <Card><CardHeader title="Report" subtitle={`${inc.affected} people affected · reporter severity ${inc.reportedSeverity}/4`} />
            <div className="space-y-3 p-4"><p className="text-sm leading-relaxed">{inc.description}</p>
              <p className="text-xs text-muted">Location: {inc.address} · <span className="font-mono">{inc.lat.toFixed(5)}, {inc.lng.toFixed(5)}</span></p>
              {inc.reportLang && inc.reportLang !== "en" && <p className="text-xs text-muted">Submitted in {LANGS.find((l) => l.code === inc.reportLang)?.english ?? inc.reportLang}. The original text is shown as written; AI summaries are generated in English when the AI service is connected.</p>}
              {data.files.filter((f) => f.mime.startsWith("audio/")).map((f) => <div key={f.id} className="rounded-lg border border-line bg-bg2 p-2.5"><p className="mb-1.5 flex items-center gap-1.5 text-xs text-muted"><Mic className="h-3.5 w-3.5 text-brand" />Original voice recording</p><audio controls preload="none" src={f.url} className="h-9 w-full" /></div>)}
              {isDispatcher ? <p className="flex items-center gap-1.5 text-xs text-muted"><Lock className="h-3 w-3" />Reporter: {inc.anonymous ? "Anonymous" : `${inc.reporterName ?? "—"} · ${inc.reporterContact ?? "no contact given"}`}</p> : <p className="flex items-center gap-1.5 text-xs text-muted"><Lock className="h-3 w-3" />Reporter details are restricted to dispatchers.</p>}
            </div>
          </Card>

          {data.merged.length > 0 && <Card><CardHeader title={<span className="flex items-center gap-2"><GitMerge className="h-4 w-4 text-brand" />Merged duplicate reports</span>} subtitle={`${data.merged.length} more ${data.merged.length === 1 ? "person" : "people"} reported this incident`} />
            <ul className="divide-y divide-line">{data.merged.map((m) => (
              <li key={m.id} className="flex flex-wrap items-center gap-3 px-4 py-3"><Link href={`/incidents/${m.ref}`} className="font-mono text-xs font-semibold text-brand">{m.ref}</Link><span className="min-w-0 flex-1 truncate text-xs text-muted">{m.description}</span><span className="text-[11px] text-muted">{timeAgo(m.createdAt)}</span>
                {isDispatcher && <Button size="sm" variant="ghost" loading={busy === "split" + m.id} onClick={() => run("split" + m.id, () => api(`/api/incidents/${m.id}/split`, { method: "POST", body: {} }), `${m.ref} split into its own incident`)}><Split className="h-3.5 w-3.5" />Split</Button>}</li>))}</ul></Card>}

          <Card>
            <CardHeader title={<span className="flex items-center gap-2"><BadgeCheck className="h-4 w-4 text-brand" />Verification</span>} subtitle="Has a person confirmed this report is genuine and accurate?"
              action={isDispatcher && !closed ? <Button size="sm" variant="outline" onClick={() => setVerifyOpen(true)}>Update</Button> : undefined} />
            <div className="space-y-1.5 p-4 text-sm"><div className="flex items-center gap-2"><VerificationBadge status={inc.verification} />{inc.verifiedBy && <span className="text-xs text-muted">by {inc.verifiedBy}{inc.verifiedAt ? ` · ${timeAgo(inc.verifiedAt)}` : ""}</span>}</div>
              {inc.verificationNote && <p className="text-xs text-muted">“{inc.verificationNote}”</p>}
              {inc.verification === "unverified" && <p className="text-xs text-muted">Unverified reports can still be dispatched by a coordinator, but the decision is recorded in the audit log{inc.priority === "P0" ? " and critical incidents need explicit confirmation" : ""}.</p>}</div>
          </Card>

          <Card>
            <CardHeader title={<span className="flex items-center gap-2"><Brain className="h-4 w-4 text-brand" />AI analysis</span>} subtitle="Decision support — a coordinator must confirm priority and dispatch"
              action={<span className="flex items-center gap-2"><Badge tone={inc.aiSource === "claude" ? "blue" : "neutral"}>{inc.aiSource === "claude" ? "Claude" : "Rule-based"}</Badge>{isDispatcher && <Button size="sm" variant="outline" loading={busy === "ai"} onClick={() => run("ai", () => api(`/api/incidents/${inc.id}/ai`, { method: "POST", body: {} }), "Analysis refreshed")}><RefreshCw className="h-3 w-3" />Re-run</Button>}</span>} />
            <div className="grid gap-4 p-4 md:grid-cols-[160px_1fr]">
              <div className="rounded-lg border border-line bg-bg2 p-4 text-center"><p className="text-[11px] text-muted">Urgency</p><p className="mt-1 font-mono text-3xl font-bold" style={{ color: URGENCY_COLOR(urgencyOf(inc)) }}>{urgencyOf(inc)}<span className="text-base text-muted">/10</span></p><p className="text-xs text-muted">{PRIORITIES[inc.priority].short} · {inc.priority}</p>
                <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-elev"><div className="h-full rounded-full bg-brand" style={{ width: `${inc.aiConfidence * 100}%` }} /></div><p className="mt-1 font-mono text-[11px] text-muted">{Math.round(inc.aiConfidence * 100)}% confidence</p></div>
              <div className="space-y-3 text-sm">
                <p className="flex gap-2"><Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-brand" /><span>{inc.aiSummary}</span></p>
                <Collapsible title="Why this priority?" hint="reasoning & factors"><p className="text-xs leading-relaxed text-muted">{inc.aiReasoning}</p><ul className="mt-2 list-disc space-y-0.5 pl-4 text-xs text-muted">{inc.aiFactors.map((f) => <li key={f}>{f}</li>)}</ul></Collapsible>
                                <div><p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-muted">Recommended review actions</p><ul className="list-disc space-y-0.5 pl-4 text-xs">{inc.aiActions.map((f) => <li key={f}>{f}</li>)}</ul></div>
                {inc.aiTeams.length > 0 && <div><p className="mb-1 flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide text-muted"><Users2 className="h-3 w-3" />Recommended response teams</p><div className="flex flex-wrap gap-1.5">{inc.aiTeams.map((t) => <Badge key={t} tone="blue">{RESOURCE_TYPES[t].label}</Badge>)}</div></div>}
                {inc.aiMissing.length > 0 && <div><p className="mb-1 flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide text-warn"><HelpCircle className="h-3 w-3" />Missing information — ask the reporter</p><ul className="list-disc space-y-0.5 pl-4 text-xs">{inc.aiMissing.map((f) => <li key={f}>{f}</li>)}</ul></div>}
                {inc.aiSuggestedCategory && <p className="rounded-lg border border-warn/30 bg-warn/8 p-2.5 text-xs"><b className="text-warn">Category check:</b> reported as {CATEGORIES[inc.category].label}, but {inc.aiSuggestedCategory.reason.toLowerCase()} ({CATEGORIES[inc.aiSuggestedCategory.category].label}). Review before dispatch — the category was not changed.</p>}
                <p className="text-[11px] text-muted">AI only suggests — it never dispatches, merges or reclassifies on its own.</p>
              </div>
            </div>
          </Card>

          <Card><div className="p-4"><HazardPanel text={`${inc.description} ${inc.aiSummary}`} /></div></Card>

          <Card><div className="p-4"><SimilarCases inc={inc} incidents={state.incidents} assignments={state.assignments} resources={state.resources} /></div></Card>

          {data.dups.length > 0 && <DuplicateReview dups={data.dups} currentId={inc.id} />}

          <Card className="overflow-hidden"><CardHeader title="Location" />
            <div className="h-72"><IncidentMap className="h-full" incidents={[inc]} resources={state.resources.filter((r) => r.assignedIncidentId === inc.id)} assignments={data.assignments} selectedId={inc.id} focus={{ lat: inc.lat, lng: inc.lng, zoom: 14 }} /></div>
            <p className="border-t border-line px-4 py-2 text-[11px] text-muted">Dashed lines are straight-line visualisations of assigned unit → incident. Unit positions are simulated in demo mode.</p></Card>

          <Card><div className="px-4 py-1"><Collapsible title={<span className="text-sm font-semibold text-fg">Incident timeline</span>} hint={`${data.timeline.length} events`}>
            <ol className="pb-3">{data.timeline.map((t) => (
              <li key={t.id} className="relative border-l border-line pb-4 pl-5 last:pb-0"><span className={cn("absolute -left-[5px] top-1.5 h-2.5 w-2.5 rounded-full ring-4 ring-card", t.type === "resolved" ? "bg-ok" : t.type === "priority" ? "bg-warn" : t.type === "duplicate" ? "bg-[#a78bfa]" : "bg-brand")} />
                <p className="text-sm">{t.message}</p><p className="font-mono text-[11px] text-muted">{formatDateTime(t.createdAt)} · {t.actor}</p></li>))}</ol></Collapsible></div></Card>
        </div>

        <div className="space-y-4">
          <Card><CardHeader title="Volunteers" subtitle={data.tasks.length ? undefined : "Nearest suitable volunteers, ranked by skill and distance"} action={isDispatcher && !closed ? <Button size="sm" variant="ghost" onClick={() => setTaskOpen(true)}><UserPlus className="h-3 w-3" />Custom task</Button> : undefined} />
            {isDispatcher && !closed && !data.tasks.some((t) => ["offered", "accepted", "in_progress", "on_scene"].includes(t.status)) && (
              !volunteersAllowed(inc).ok ? <p className="px-4 py-3 text-xs text-muted">{volunteersAllowed(inc).reason}</p>
              : data.vrecs.length === 0 ? <p className="px-4 py-3 text-xs text-muted">No available volunteers with matching skills right now.</p>
              : <ul className="divide-y divide-line border-b border-line">{data.vrecs.map((r, n) => (
                <li key={r.volunteer.id} className="flex items-center gap-3 px-4 py-3">
                  <span className={cn("grid h-7 w-7 shrink-0 place-items-center rounded-full font-mono text-xs font-bold", n === 0 ? "bg-brand text-white" : "bg-elev text-muted")}>{n + 1}</span>
                  <span className="min-w-0 flex-1"><span className="flex items-center gap-1.5 text-sm font-medium">{r.volunteer.name}{r.volunteer.verified && <BadgeCheck className="h-3.5 w-3.5 text-brand" aria-label="Verified" />}</span><span className="block truncate text-[11px] text-muted">~{r.distanceKm} km · {r.matched.join(", ")}</span></span>
                  <Button size="sm" variant={n === 0 ? "primary" : "outline"} loading={busy === "offer" + r.volunteer.id} onClick={() => run("offer" + r.volunteer.id, () => api(`/api/incidents/${inc.id}/volunteer-tasks`, { body: { title: `Assist at ${CATEGORIES[inc.category].label.toLowerCase()} — ${inc.locality}`, requiredSkill: r.matched[0], risk: r.risk, volunteerId: r.volunteer.id } }), `Request sent to ${r.volunteer.name.split(" ")[0]}`)}><Send className="h-3 w-3" />Ask</Button>
                </li>))}</ul>)}
            {data.tasks.length === 0 ? null : <ul className="divide-y divide-line">{data.tasks.map((t) => (
              <li key={t.id} className="p-4"><div className="flex items-start justify-between gap-2"><span className="text-sm">{t.title}</span><Badge tone={t.status === "completed" ? "green" : t.status === "open" || t.status === "declined" ? "neutral" : "blue"}>{TASK_LABEL[t.status]}</Badge></div>
                <p className="mt-1 text-[11px] text-muted">{volName(t.volunteerId)} · needs {t.requiredSkill}{t.risk === "high" && <span className="ml-1 text-crit">· high-risk (restricted)</span>}</p></li>))}</ul>}</Card>

          <Card><CardHeader title="Assigned response teams" action={isDispatcher && !closed ? <Button size="sm" variant="outline" onClick={() => setAssignOpen(true)}><Truck className="h-3 w-3" />Assign</Button> : undefined} />
            {data.assignments.length === 0 ? <p className="px-4 pb-4 text-xs text-muted">No ambulance, fire or police unit assigned yet.</p> : (
              <ul className="divide-y divide-line">{data.assignments.map((a) => { const r = state.resources.find((x) => x.id === a.resourceId); const dist = r ? formatDistance(Math.hypot((r.lat - inc.lat) * 111000, (r.lng - inc.lng) * 108000)) : ""; const nxt = NEXT[a.status]; return (
                <li key={a.id} className="space-y-2 p-4"><div className="flex items-center justify-between"><span className="text-sm font-medium">{resName(a.resourceId)}</span><Badge tone={ASSIGNMENT_STATUSES[a.status].tone}>{ASSIGNMENT_STATUSES[a.status].label}</Badge></div>
                  <p className="font-mono text-[11px] text-muted">{a.resourceId} · by {a.assignedBy} · {timeAgo(a.createdAt)}{["assigned", "en_route"].includes(a.status) && dist ? ` · ~${dist} (sim)` : ""}</p>
                  {a.notes && <p className="text-xs text-muted">“{a.notes}”</p>}
                  <div className="flex gap-2">{nxt && <Button size="sm" loading={busy === a.id} onClick={() => run(a.id, () => api(`/api/dispatch/${a.id}/status`, { body: { status: nxt.to } }), `${resName(a.resourceId)} ${nxt.to.replace("_", " ")}`)}>{nxt.label}</Button>}
                    {isDispatcher && nxt && <Button size="sm" variant="ghost" onClick={() => run(a.id + "x", () => api(`/api/dispatch/${a.id}/status`, { body: { status: "cancelled" } }), "Assignment cancelled")}>Cancel</Button>}</div></li>); })}</ul>)}</Card>

          {isDispatcher && !closed && <Card><CallerScript inc={inc} onSaved={refresh} /></Card>}

          <Card className="overflow-hidden"><CardHeader title={<span className="flex items-center gap-2"><MessageSquare className="h-4 w-4 text-brand" />Team chat</span>} subtitle="Live with assigned responders" />
            <TeamChat incidentId={inc.id} messages={state.messages.filter((m) => m.incidentId === inc.id)} meId={user.id} onSent={refresh} disabled={closed} /></Card>

          <Card><CardHeader title="Internal notes" subtitle="Visible to staff only" />
            <div className="space-y-3 p-4"><div className="flex gap-2"><Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Add a note…" aria-label="New internal note" onKeyDown={(e) => e.key === "Enter" && note.trim().length > 1 && run("note", async () => { await api(`/api/incidents/${inc.id}/notes`, { body: { body: note } }); setNote(""); }, "Note added")} />
              <Button size="icon" variant="secondary" aria-label="Add note" disabled={note.trim().length < 2} loading={busy === "note"} onClick={() => run("note", async () => { await api(`/api/incidents/${inc.id}/notes`, { body: { body: note } }); setNote(""); }, "Note added")}><MessageSquarePlus className="h-4 w-4" /></Button></div>
              {data.notes.length === 0 && <p className="text-xs text-muted">No notes yet.</p>}
              {data.notes.map((n) => <div key={n.id} className="rounded-lg bg-bg2 p-3"><p className="text-sm">{n.body}</p><p className="mt-1 font-mono text-[11px] text-muted">{n.author} · {timeAgo(n.createdAt)}</p></div>)}</div></Card>

          <Card className={data.files.some((f) => f.mime.startsWith("image/")) ? undefined : "hidden"}><CardHeader title="Photos" />
            {data.files.length === 0 ? <EmptyState icon={<ImageIcon className="h-5 w-5" />} title="No attachments" body="Photos added by the reporter appear here." /> : <div className="grid grid-cols-2 gap-2 p-4">{data.files.filter((f) => f.mime.startsWith("image/")).map((f) => (
              <a key={f.id} href={f.url} target="_blank" rel="noreferrer" className="group block overflow-hidden rounded-lg border border-line"><img src={f.url} alt={f.name} className="h-28 w-full object-cover transition group-hover:scale-105" /><span className="block truncate px-2 py-1 text-[11px] text-muted">{f.name}</span></a>))}</div>}</Card>
        </div>
      </div>

      <VerifyDialog open={verifyOpen} onClose={() => setVerifyOpen(false)} incidentId={inc.id} current={inc.verification} onDone={refresh} />
      <DispatchDialog incident={inc} open={assignOpen} onClose={() => setAssignOpen(false)} />
      <PriorityDialog open={prioOpen} onClose={() => setPrioOpen(false)} incidentId={inc.id} current={urgencyOf(inc)} onDone={refresh} />
      <TaskDialog open={taskOpen} onClose={() => setTaskOpen(false)} incidentId={inc.id} onDone={refresh} />
      <ResolveDialog open={resolveOpen} onClose={() => setResolveOpen(false)} incidentId={inc.id} onDone={refresh} openTasks={data.tasks.filter((t) => t.status === "open").length} activeAssignments={data.assignments.filter((a) => ["assigned", "en_route", "on_scene"].includes(a.status)).length} />
      <span className="hidden">{user.id}</span>
    </div>
  );
}

function VerifyDialog({ open, onClose, incidentId, current, onDone }: { open: boolean; onClose: () => void; incidentId: string; current: "unverified" | "verified" | "disputed"; onDone: () => void }) {
  const [status, setStatus] = useState<"verified" | "disputed" | "unverified">(current); const [note, setNote] = useState(""); const [busy, setBusy] = useState(false);
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()} title="Update verification" description="Recorded in the timeline and audit log.">
      <div className="space-y-3"><Field label="Status"><Select value={status} onChange={(e) => setStatus(e.target.value as typeof status)}><option value="verified">Verified — confirmed genuine</option><option value="disputed">Disputed — likely false or inaccurate</option><option value="unverified">Unverified</option></Select></Field>
        <Field label="Note" hint={status === "disputed" ? "Required: explain why" : "Optional, e.g. confirmed by callback"}><Textarea value={note} onChange={(e) => setNote(e.target.value)} /></Field>
        <div className="flex justify-end gap-2"><Button variant="ghost" onClick={onClose}>Cancel</Button><Button loading={busy} onClick={async () => { setBusy(true); const ok = await act(() => api(`/api/incidents/${incidentId}/verify`, { body: { status, note: note || undefined } }), "Verification updated"); setBusy(false); if (ok) { onDone(); onClose(); setNote(""); } }}>Save</Button></div></div>
    </Dialog>
  );
}

function PriorityDialog({ open, onClose, incidentId, current, onDone }: { open: boolean; onClose: () => void; incidentId: string; current: number; onDone: () => void }) {
  const [u, setU] = useState(current); const [reason, setReason] = useState(""); const [busy, setBusy] = useState(false);
  useEffect(() => { if (open) setU(current); }, [open, current]);
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()} title="Change urgency score" description="Your score overrides the AI. A reason is required and recorded in the audit log.">
      <div className="space-y-4">
        <div><div className="mb-2 flex items-baseline justify-between"><span className="text-sm font-medium">Urgency</span><span className="font-mono text-2xl font-bold" style={{ color: URGENCY_COLOR(u) }}>{u}<span className="text-sm text-muted">/10</span> <span className="text-xs font-normal text-muted">{PRIORITIES[priorityFromUrgency(u)].short}</span></span></div>
          <input type="range" min={1} max={10} step={1} value={u} onChange={(e) => setU(Number(e.target.value))} aria-label="Urgency score" className="w-full accent-[#0aa2c2]" />
          <div className="mt-1 flex justify-between text-[10px] text-muted"><span>1 · minor</span><span>AI said {current}</span><span>10 · life-threatening</span></div></div>
        <Field label="Reason" hint="At least 5 characters"><Textarea value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Confirmed by caller: patient now unconscious" /></Field>
        <div className="flex justify-end gap-2"><Button variant="ghost" onClick={onClose}>Cancel</Button><Button loading={busy} disabled={u === current || reason.trim().length < 5} onClick={async () => { setBusy(true); const ok = await act(() => api(`/api/incidents/${incidentId}/priority`, { body: { urgency: u, reason } }), "Urgency updated"); setBusy(false); if (ok) { onDone(); onClose(); setReason(""); } }}>Save score</Button></div></div>
    </Dialog>
  );
}

function TaskDialog({ open, onClose, incidentId, onDone }: { open: boolean; onClose: () => void; incidentId: string; onDone: () => void }) {
  const { state } = useOps();
  const [title, setTitle] = useState(""); const [skill, setSkill] = useState(SKILLS[0]); const [risk, setRisk] = useState<"standard" | "high">("standard"); const [vol, setVol] = useState(""); const [busy, setBusy] = useState(false);
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()} title="Post volunteer task" description="High-risk tasks are visible only to verified, certified volunteers.">
      <div className="space-y-3"><Field label="Task"><Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Assist evacuation of ground-floor residents" /></Field>
        <div className="grid grid-cols-2 gap-3"><Field label="Required skill"><Select value={skill} onChange={(e) => setSkill(e.target.value)}>{SKILLS.map((s) => <option key={s}>{s}</option>)}</Select></Field><Field label="Risk level"><Select value={risk} onChange={(e) => setRisk(e.target.value as "standard" | "high")}><option value="standard">Standard</option><option value="high">High risk (restricted)</option></Select></Field></div>
        <Field label="Offer to a specific volunteer (optional)"><Select value={vol} onChange={(e) => setVol(e.target.value)}><option value="">Post to all eligible volunteers</option>{state?.volunteers.filter((v) => v.availability === "available" && (risk === "standard" || (v.verified && v.certifications.length))).map((v) => <option key={v.id} value={v.id}>{v.name} — {v.serviceArea}</option>)}</Select></Field>
        <div className="flex justify-end gap-2"><Button variant="ghost" onClick={onClose}>Cancel</Button><Button loading={busy} disabled={title.trim().length < 5} onClick={async () => { setBusy(true); const ok = await act(() => api(`/api/incidents/${incidentId}/volunteer-tasks`, { body: { title, requiredSkill: skill, risk, volunteerId: vol || undefined } }), "Volunteer task posted"); setBusy(false); if (ok) { onDone(); onClose(); setTitle(""); } }}><Send className="h-4 w-4" />Post task</Button></div></div>
    </Dialog>
  );
}

function ResolveDialog({ open, onClose, incidentId, onDone, openTasks, activeAssignments }: { open: boolean; onClose: () => void; incidentId: string; onDone: () => void; openTasks: number; activeAssignments: number }) {
  const [note, setNote] = useState(""); const [busy, setBusy] = useState(false);
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()} title="Resolve incident" description="This closes the incident, releases assigned resources and is recorded in the audit log.">
      <div className="space-y-3">{(openTasks > 0 || activeAssignments > 0) && <p className="rounded-lg border border-warn/30 bg-warn/10 p-3 text-xs text-warn">{activeAssignments} active assignment(s) will be completed and {openTasks} open volunteer task(s) closed.</p>}
        <Field label="Resolution note (optional)"><Textarea value={note} onChange={(e) => setNote(e.target.value)} /></Field>
        <div className="flex justify-end gap-2"><Button variant="ghost" onClick={onClose}>Cancel</Button><Button variant="success" loading={busy} onClick={async (e) => { const el = e.currentTarget; setBusy(true); const ok = await act(() => api(`/api/incidents/${incidentId}/resolve`, { body: { note: note || undefined } }), "Incident resolved"); setBusy(false); if (ok) { burst(el); onDone(); onClose(); } }}>Resolve incident</Button></div></div>
    </Dialog>
  );
}
void ChevronRight;

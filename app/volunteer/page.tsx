"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, CheckCircle2, Navigation, BadgeCheck, Bell, ClipboardList, History, LogOut, MapPin, ShieldAlert, ShieldCheck, Siren, UserCog } from "lucide-react";
import { MotionConfig } from "motion/react";
import { LogoLink } from "@/components/LogoLink";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { ThemeToggle } from "@/components/ThemeToggle";
import { A11yMenu } from "@/components/A11yMenu";
import { api, act } from "@/lib/client/api";
import { Card, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge, CategoryChip, PriorityBadge } from "@/components/ui/badge";
import { Segmented, Field, Input, Select } from "@/components/ui/fields";
import { Dialog } from "@/components/ui/dialog";
import { EmptyState, Skeleton } from "@/components/ui/misc";
import { CERTIFICATIONS, SERVICE_AREAS, SKILLS } from "@/lib/constants";
import { timeAgo } from "@/lib/format";
import { cn } from "@/lib/utils";
import { burst } from "@/lib/client/burst";
import { applyRoleTheme } from "@/lib/roles-ui";
import type { Notification, Volunteer, VolunteerAssignment, Incident } from "@/lib/types";

type Task = VolunteerAssignment & { eligible: boolean; ineligibleReason?: string; incident: Pick<Incident, "ref" | "category" | "priority" | "urgency" | "locality" | "status" | "lat" | "lng"> & { distanceKm: number } };
interface VState { profile: Volunteer; available: Task[]; assigned: Task[]; completed: Task[]; notifications: Notification[] }

export default function VolunteerHome() {
  const router = useRouter();
  const [s, setS] = useState<VState | null>(null); const [err, setErr] = useState(""); const [tab, setTab] = useState<"available" | "assigned" | "completed">("assigned");
  const [busy, setBusy] = useState<string | null>(null); const [complete, setComplete] = useState<Task | null>(null); const [note, setNote] = useState(""); const [edit, setEdit] = useState(false); const [live, setLive] = useState(false);
  useEffect(() => { applyRoleTheme("volunteer"); return () => applyRoleTheme(null); }, []);
  const first = useRef(true);
  const load = useCallback(async () => { try { const d = await api<VState>("/api/volunteer/state"); setS(d); setErr(""); if (first.current) { first.current = false; if (!d.assigned.length) setTab("available"); } } catch (e) { setErr((e as Error).message); } }, []);
  useEffect(() => { void load(); const es = new EventSource("/api/stream"); es.addEventListener("hello", () => setLive(true)); es.addEventListener("change", () => void load()); es.onerror = () => setLive(false); const t = setInterval(load, 20000); return () => { es.close(); clearInterval(t); }; }, [load]);

  const act_ = async (t: Task, action: string, msg: string, n?: string) => { setBusy(t.id + action); const ok = await act(() => api(`/api/volunteer/tasks/${t.id}`, { body: { action, note: n } }), msg); setBusy(null); if (ok) void load(); else void load(); return ok; };
  const share = () => navigator.geolocation?.getCurrentPosition(async (p) => { await act(() => api("/api/volunteer/me", { method: "PATCH", body: { lat: p.coords.latitude, lng: p.coords.longitude } }), "Location updated (shown to staff at ~1 km precision only)"); void load(); }, () => act(async () => { throw new Error("Location permission denied"); }));

  const p = s?.profile; const unread = s?.notifications.length ?? 0;
  return (
    <MotionConfig reducedMotion="user">
      <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-line bg-bg/85 px-4 backdrop-blur-md lg:px-8">
        <LogoLink href="/volunteer" className="flex items-center gap-2.5 text-[15px] font-bold tracking-wide"><span className="grid h-9 w-9 place-items-center rounded-lg bg-brand"><Siren className="h-5 w-5 text-white" /></span><span className="leading-tight">Sentinel<span className="block whitespace-nowrap text-[10px] font-semibold uppercase tracking-[.14em] text-brand">Volunteer Hub</span></span></LogoLink>
        <div className="flex items-center gap-1.5"><LanguageSwitcher compact /><A11yMenu /><span className="hidden sm:contents"><ThemeToggle /><Badge tone={live ? "green" : "amber"}>{live ? "Live" : "Reconnecting"}</Badge></span><Button size="sm" variant="ghost" aria-label="Sign out" onClick={async () => { await api("/api/auth/logout", { body: {} }); router.push("/"); router.refresh(); }}><LogOut className="h-4 w-4" /><span className="hidden sm:inline">Sign out</span></Button></div>
      </header>
      <main className="mx-auto max-w-5xl px-4 py-6 pb-20">
        {err && !s && <Card><EmptyState icon={<ShieldAlert className="h-5 w-5" />} title="Could not load your portal" body={err} action={<Button onClick={() => void load()}>Retry</Button>} /></Card>}
        {!s && !err && <div className="space-y-3"><Skeleton className="h-28" /><Skeleton className="h-64" /></div>}
        {s && p && (
          <>
            <div className="mb-6 flex flex-wrap items-end justify-between gap-3"><div><h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Hello, {p.name.split(" ")[0]}</h1><p className="mt-1 text-sm text-muted">{p.serviceArea} · {p.skills.join(", ")}</p></div>
              <div className="flex flex-wrap gap-2"><Button variant="secondary" onClick={() => setEdit(true)}><UserCog className="h-4 w-4" />Edit profile</Button></div></div>
            {!p.verified && <div className="mb-4 flex items-start gap-3 rounded-lg border border-warn/30 bg-warn/10 p-3 text-sm text-warn"><ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" /><p>Your profile is awaiting verification by a dispatcher. High-risk tasks are only visible to verified, certified volunteers.</p></div>}
            <div className="mb-6 grid gap-3 sm:grid-cols-3">
              <Card className="p-4"><p className="text-xs text-muted">Availability</p><div className="mt-2 flex items-center justify-between gap-2"><Badge tone={p.availability === "available" ? "green" : p.availability === "on_task" ? "blue" : "neutral"}>{p.availability.replace("_", " ")}</Badge>
                {p.availability !== "on_task" ? <Button size="sm" variant={p.availability === "available" ? "secondary" : "success"} onClick={async () => { await act(() => api("/api/volunteer/me", { method: "PATCH", body: { availability: p.availability === "available" ? "unavailable" : "available" } }), "Availability updated"); void load(); }}>{p.availability === "available" ? "Go unavailable" : "Go available"}</Button> : <span className="text-[11px] text-muted">Finish current task</span>}</div></Card>
              <Card className="p-4"><p className="text-xs text-muted">Location status</p><div className="mt-2 flex items-center justify-between gap-2"><span className="flex items-center gap-1.5 text-sm"><MapPin className="h-4 w-4 text-brand" />Approx. {p.lat.toFixed(2)}, {p.lng.toFixed(2)}</span><Button size="sm" variant="secondary" onClick={share}>Update</Button></div><p className="mt-1.5 text-[11px] text-muted">Staff only see a ~1 km area, never your exact position.</p></Card>
              <Card className="p-4"><p className="text-xs text-muted">Verification</p><div className="mt-2">{p.verified ? <Badge tone="green"><BadgeCheck className="h-3 w-3" />Verified</Badge> : <Badge tone="amber">Pending</Badge>}</div><p className="mt-1.5 text-[11px] text-muted">{p.certifications.join(", ") || "No certifications on file"}</p></Card>
            </div>
            <Card>
              <div className="border-b border-line p-3"><Segmented value={tab} onChange={setTab} options={[{ value: "available", label: "Available tasks", count: s.available.length }, { value: "assigned", label: "My tasks", count: s.assigned.length }, { value: "completed", label: "History", count: s.completed.length }]} /></div>
              {tab === "available" && (s.available.length === 0 ? <EmptyState icon={<ClipboardList className="h-5 w-5" />} title="No open tasks right now" body="New tasks appear here live when coordinators post them." /> :
                <ul className="divide-y divide-line">{s.available.map((t) => <TaskRow key={t.id} t={t} actions={<Button size="sm" disabled={!t.eligible} loading={busy === t.id + "accept"} onClick={() => act_(t, "accept", "Task accepted")} title={t.ineligibleReason}>Accept</Button>} />)}</ul>)}
              {tab === "assigned" && (s.assigned.length === 0 ? <EmptyState icon={<ClipboardList className="h-5 w-5" />} title="No tasks assigned" body="Accept a task from the Available tab." /> :
                <ul className="divide-y divide-line">{s.assigned.map((t) => <TaskRow key={t.id} t={t} actions={<>
                  {t.status === "offered" && <><Button loading={busy === t.id + "accept"} onClick={() => act_(t, "accept", "Accepted — the coordinator has been told")}><Check className="h-4 w-4" />Accept</Button><Button variant="ghost" loading={busy === t.id + "decline"} onClick={() => act_(t, "decline", "Declined — the task goes to the next volunteer")}>Decline</Button></>}
                  {t.status === "accepted" && <Button loading={busy === t.id + "start"} onClick={() => act_(t, "start", "Status: en route")}><Navigation className="h-4 w-4" />I'm on my way</Button>}
                  {t.status === "in_progress" && <Button loading={busy === t.id + "arrive"} onClick={() => act_(t, "arrive", "Status: on scene")}><MapPin className="h-4 w-4" />I've arrived</Button>}
                  {t.status === "on_scene" && <Button variant="success" onClick={() => { setComplete(t); setNote(""); }}><CheckCircle2 className="h-4 w-4" />Mark resolved</Button>}</>} />)}</ul>)}
              {tab === "completed" && (s.completed.length === 0 ? <EmptyState icon={<History className="h-5 w-5" />} title="No completed tasks yet" /> : <ul className="divide-y divide-line">{s.completed.map((t) => <TaskRow key={t.id} t={t} note={t.completedNote} />)}</ul>)}
            </Card>
            <Card className="mt-4"><CardHeader title={<span className="flex items-center gap-2"><Bell className="h-4 w-4" />Notifications</span>} />
              {unread === 0 ? <p className="p-4 text-xs text-muted">Nothing new.</p> : <ul className="divide-y divide-line">{[...s.notifications].reverse().map((n) => <li key={n.id} className="p-3 text-sm"><p className="font-medium">{n.title}</p><p className="text-xs text-muted">{n.body} · {timeAgo(n.createdAt)}</p></li>)}</ul>}</Card>
          </>
        )}
      </main>
      <Dialog open={!!complete} onOpenChange={(o) => !o && setComplete(null)} title="Mark resolved" description={complete?.title}>
        <Field label="Completion note (optional)"><Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="What was done? Anything coordinators should know?" /></Field>
        <div className="mt-4 flex justify-end gap-2"><Button variant="ghost" onClick={() => setComplete(null)}>Cancel</Button><Button variant="success" onClick={async (e) => { const el = e.currentTarget; if (complete && (await act_(complete, "complete", "Task completed — thank you!", note))) { burst(el); setComplete(null); } }}>Submit</Button></div>
      </Dialog>
      {p && <ProfileDialog open={edit} onClose={() => setEdit(false)} p={p} onSaved={load} />}
      <span className="hidden"><Link href="/" /></span>
    </MotionConfig>
  );
}

/** Category-specific safety brief shown on every volunteer task (volunteers never see the raw report, so it's by type). */
const VOL_SAFETY: Record<string, string> = {
  medical: "Wear gloves, check the scene is safe, keep the person still and talk to them. Don't give food, water or medicines.",
  fire: "Never enter smoke. Keep people back 30 m, keep exits and the road clear for fire crews.",
  accident: "Park well away, switch on hazard lights, don't move injured people unless there is fire. Watch traffic.",
  flood: "Don't walk or drive through moving water. Stay away from electric poles and open drains.",
  disaster: "Don't enter damaged buildings. Help people to open ground and count who is missing.",
  crime: "Don't confront anyone. Stay at a distance, observe and update the dispatcher.",
  missing: "Search in pairs, keep your phone charged, report sightings — don't approach strangers alone.",
  other: "Assess before you act, stay with your buddy and keep the dispatcher updated.",
};

function TaskRow({ t, actions, note }: { t: Task; actions?: React.ReactNode; note?: string }) {
  return (
    <li className={cn("flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between", !t.eligible && t.status === "open" && "opacity-70")}>
      <div className="min-w-0 flex-1 space-y-1.5"><div className="flex flex-wrap items-center gap-2"><span className="font-mono text-xs font-semibold">{t.incident.ref}</span><PriorityBadge priority={t.incident.priority} urgency={t.incident.urgency} />{t.risk === "high" && <Badge tone="red">High risk</Badge>}<Badge tone={t.status === "completed" ? "green" : t.status === "open" ? "neutral" : t.status === "offered" ? "amber" : "blue"}>{({ open: "Open", offered: "Asked to help", accepted: "Accepted", declined: "Declined", in_progress: "En route", on_scene: "On scene", completed: "Resolved" } as Record<string, string>)[t.status]}</Badge></div>
        <p className="text-sm">{t.title}</p><div className="flex flex-wrap items-center gap-3 text-xs text-muted"><CategoryChip category={t.incident.category} /><span>{t.incident.locality} · ~{t.incident.distanceKm} km</span><span>Needs: {t.requiredSkill}</span></div>
        {t.status !== "completed" && <p className="flex items-start gap-1.5 rounded-lg bg-[#f59e0b]/10 px-2.5 py-1.5 text-[11px] text-fg"><ShieldCheck className="mt-px h-3.5 w-3.5 shrink-0 text-[#f59e0b]" /><span><b>AI safety brief:</b> {VOL_SAFETY[t.incident.category] ?? VOL_SAFETY.other}{t.risk === "high" ? " High-risk task — wait for professional responders before entering." : ""}</span></p>}
        {!t.eligible && t.ineligibleReason && <p className="text-[11px] text-warn">{t.ineligibleReason}</p>}{note && <p className="text-xs text-muted">“{note}”</p>}</div>
      {actions && <div className="flex gap-2 [&>button]:flex-1 sm:[&>button]:flex-none">{actions}</div>}
    </li>
  );
}

function ProfileDialog({ open, onClose, p, onSaved }: { open: boolean; onClose: () => void; p: Volunteer; onSaved: () => void }) {
  const [phone, setPhone] = useState(p.phone); const [area, setArea] = useState(p.serviceArea); const [skills, setSkills] = useState(p.skills); const [certs, setCerts] = useState(p.certifications); const [ec, setEc] = useState(p.emergencyContact); const [busy, setBusy] = useState(false);
  useEffect(() => { if (open) { setPhone(p.phone); setArea(p.serviceArea); setSkills(p.skills); setCerts(p.certifications); setEc(p.emergencyContact); } }, [open, p]);
  const tog = (a: string[], v: string, set: (x: string[]) => void) => set(a.includes(v) ? a.filter((x) => x !== v) : [...a, v]);
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()} title="Edit profile" className="max-w-xl">
      <div className="space-y-3"><div className="grid gap-3 sm:grid-cols-2"><Field label="Phone"><Input value={phone} onChange={(e) => setPhone(e.target.value)} /></Field><Field label="Service area"><Select value={area} onChange={(e) => setArea(e.target.value)}>{SERVICE_AREAS.map((a) => <option key={a}>{a}</option>)}</Select></Field></div>
        <Field label="Emergency contact"><Input value={ec} onChange={(e) => setEc(e.target.value)} /></Field>
        <div><p className="mb-1.5 text-xs font-medium text-muted">Skills</p><div className="flex flex-wrap gap-1.5">{SKILLS.map((x) => <button key={x} type="button" aria-pressed={skills.includes(x)} onClick={() => tog(skills, x, setSkills)} className={cn("rounded-md border px-2 py-1 text-xs", skills.includes(x) ? "border-brand bg-brand/10" : "border-line text-muted")}>{x}</button>)}</div></div>
        <div><p className="mb-1.5 text-xs font-medium text-muted">Certifications (verified by staff)</p><div className="flex flex-wrap gap-1.5">{CERTIFICATIONS.map((x) => <button key={x} type="button" aria-pressed={certs.includes(x)} onClick={() => tog(certs, x, setCerts)} className={cn("rounded-md border px-2 py-1 text-xs", certs.includes(x) ? "border-brand bg-brand/10" : "border-line text-muted")}>{x}</button>)}</div></div>
        <div className="flex justify-end gap-2"><Button variant="ghost" onClick={onClose}>Cancel</Button><Button loading={busy} disabled={skills.length === 0} onClick={async () => { setBusy(true); const ok = await act(() => api("/api/volunteer/me", { method: "PATCH", body: { phone, serviceArea: area, skills, certifications: certs, emergencyContact: ec } }), "Profile updated"); setBusy(false); if (ok) { onSaved(); onClose(); } }}>Save</Button></div></div>
    </Dialog>
  );
}

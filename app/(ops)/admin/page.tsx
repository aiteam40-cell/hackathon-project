"use client";
import { useMemo } from "react";
import Link from "next/link";
import { motion } from "motion/react";
import { Sparkles, Activity, BadgeCheck, BarChart3, CheckCircle2, ClipboardList, History, ShieldAlert, ShieldCheck, Truck, UserCog, Users } from "lucide-react";
import { useOps } from "@/lib/client/ops";
import { api, act } from "@/lib/client/api";
import { Card, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { EmptyState, Skeleton } from "@/components/ui/misc";
import { ROLES, urgencyOf } from "@/lib/constants";
import { timeAgo } from "@/lib/format";
import type { OpsState, Role } from "@/lib/types";
import { cn } from "@/lib/utils";

/** Admin interface (PRD §5D): users & roles, responder verification, system-wide monitoring, analytics and access. */
export default function AdminPage() {
  const { state, user, refresh } = useOps();
  const data = useMemo(() => {
    if (!state) return null;
    const active = state.incidents.filter((i) => !["resolved", "merged"].includes(i.status));
    const byRole = (Object.keys(ROLES) as Role[]).map((r) => [r, state.users.filter((u) => u.role === r && u.active).length] as const).filter(([r]) => r !== "reporter");
    return {
      active, critical: active.filter((i) => urgencyOf(i) >= 8).length,
      resolved24: state.incidents.filter((i) => i.resolvedAt && Date.now() - +new Date(i.resolvedAt) < 86400_000).length,
      byRole, pending: state.volunteers.filter((v) => !v.verified),
      units: state.resources.filter((r) => r.status !== "offline").length,
      audit: [...state.audit].reverse().slice(0, 8),
      insights: insightsFor(state),
    };
  }, [state]);
  if (user.role !== "admin") return <Card className="p-6"><EmptyState icon={<ShieldAlert className="h-5 w-5" />} title="Admins only" body="This page is available to administrators." /></Card>;
  if (!state || !data) return <div className="space-y-4"><Skeleton className="h-24" /><Skeleton className="h-80" /></div>;

  return (
    <div>
      <div className="mb-6"><h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Admin overview</h1><p className="mt-1 text-sm text-muted">People, verification, system health and the audit trail — in one place.</p></div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {([[data.active.length, "Active incidents", Activity], [data.critical, "Critical now", ShieldAlert], [data.resolved24, "Resolved (24 h)", CheckCircle2], [data.units, "Units online", Truck]] as const).map(([v, l, I], i) => (
          <motion.div key={l} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.06 }} className="rounded-xl border border-line bg-card p-4">
            <div className="flex items-center justify-between text-xs text-muted">{l}<I className="h-4 w-4" /></div><p className="mt-3 font-mono text-3xl font-bold">{v}</p></motion.div>))}
      </div>
      <Card className="mt-4"><CardHeader title={<span className="flex items-center gap-2"><Sparkles className="h-4 w-4 text-brand" />AI operations insights</span>} subtitle="Automatic health checks across the whole system" />
        <ul className="grid gap-2 p-4 md:grid-cols-2">{data.insights.map((x, i) => (
          <motion.li key={x.title} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }} className={cn("rounded-xl border p-3", x.level === "bad" ? "border-crit/30 bg-crit/5" : x.level === "warn" ? "border-warn/30 bg-warn/5" : "border-ok/30 bg-ok/5")}>
            <p className={cn("text-sm font-semibold", x.level === "bad" ? "text-crit" : x.level === "warn" ? "text-warn" : "text-ok")}>{x.title}</p>
            <p className="mt-0.5 text-xs text-muted">{x.body}</p>
            {x.href && <Link href={x.href} className="mt-1.5 inline-block text-xs font-semibold text-brand">{x.cta} →</Link>}
          </motion.li>))}</ul></Card>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Card><CardHeader title={<span className="flex items-center gap-2"><BadgeCheck className="h-4 w-4 text-brand" />Responder verification</span>} subtitle="Unverified volunteers can't see high-risk tasks" action={<Link href="/volunteers" className="text-xs text-brand">All volunteers</Link>} />
          {data.pending.length === 0 ? <p className="p-4 text-sm text-muted">Everyone is verified.</p> : <ul className="divide-y divide-line">{data.pending.slice(0, 6).map((v) => (
            <li key={v.id} className="flex items-center gap-3 px-4 py-3"><span className="min-w-0 flex-1"><span className="block text-sm font-medium">{v.name}</span><span className="block truncate text-xs text-muted">{v.serviceArea} · {v.skills.join(", ") || "no skills listed"}{v.certifications.length ? ` · ${v.certifications.join(", ")}` : ""}</span></span>
              <Button size="sm" variant="success" onClick={async () => { await act(() => api(`/api/volunteers/${v.id}/verify`, { body: { verified: true } }), `${v.name.split(" ")[0]} verified`); void refresh(); }}><ShieldCheck className="h-3.5 w-3.5" />Verify</Button></li>))}</ul>}
        </Card>
        <Card><CardHeader title={<span className="flex items-center gap-2"><Users className="h-4 w-4 text-brand" />Users &amp; roles</span>} action={<Link href="/users" className="text-xs text-brand">Manage users</Link>} />
          <ul className="grid grid-cols-2 gap-2 p-4">{data.byRole.map(([r, n]) => <li key={r} className="rounded-lg bg-bg2 p-3"><p className="font-mono text-xl font-bold">{n}</p><p className="text-xs text-muted">{ROLES[r].label}</p></li>)}</ul>
          <p className="px-4 pb-4 text-[11px] text-muted">Role changes are audited. Supabase accounts start as volunteers until an admin promotes them.</p>
        </Card>
        <Card className="lg:col-span-2"><CardHeader title={<span className="flex items-center gap-2"><History className="h-4 w-4 text-brand" />Latest audited actions</span>} action={<Link href="/activity" className="text-xs text-brand">Full audit log</Link>} />
          <ul className="divide-y divide-line">{data.audit.map((a) => <li key={a.id} className="flex flex-wrap items-center gap-2 px-4 py-2.5 text-sm"><Badge tone="neutral">{a.action}</Badge><span className="font-mono text-xs">{a.entityId}</span><span className="min-w-0 flex-1 truncate text-xs text-muted">{a.detail}</span><span className="text-xs text-muted">{a.actor} · {timeAgo(a.createdAt)}</span></li>)}</ul>
        </Card>
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        {([["/analytics", BarChart3, "Analytics & reports"], ["/settings", UserCog, "Access & AI settings"], ["/supplies", ClipboardList, "Supplies"]] as const).map(([h, I, l]) => <Link key={h} href={h} className="flex items-center gap-2 rounded-xl border border-line bg-card px-4 py-3 text-sm font-medium hover:border-brand/40"><I className="h-4 w-4 text-brand" />{l}</Link>)}
      </div>
    </div>
  );
}

/** Rule-based "AI" health checks for administrators: each one is explainable and links to where it can be fixed. */
function insightsFor(s: OpsState) {
  const now = Date.now(); const out: { level: "bad" | "warn" | "good"; title: string; body: string; href?: string; cta?: string }[] = [];
  const resp = (from: number, to: number) => { const xs = s.incidents.filter((i) => i.firstResponseAt && +new Date(i.createdAt) >= from && +new Date(i.createdAt) < to).map((i) => (+new Date(i.firstResponseAt!) - +new Date(i.createdAt)) / 60000); return xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : NaN; };
  const recent = resp(now - 86400_000, now), before = resp(now - 7 * 86400_000, now - 86400_000);
  if (isFinite(recent) && isFinite(before)) out.push(recent > before * 1.15 ? { level: "warn", title: `Response time up ${Math.round((recent / before - 1) * 100)}%`, body: `Last 24 h: ${recent.toFixed(1)} min vs ${before.toFixed(1)} min the week before.`, href: "/analytics", cta: "See analytics" } : { level: "good", title: "Response times are holding", body: `Last 24 h: ${recent.toFixed(1)} min (week before: ${before.toFixed(1)} min).` });
  const active = s.incidents.filter((i) => !["resolved", "merged"].includes(i.status));
  const esc = active.filter((i) => i.escalatedAt && !s.assignments.some((a) => a.incidentId === i.id && a.status !== "cancelled")).length;
  if (esc) out.push({ level: "bad", title: `${esc} incidents past their response target`, body: "Nobody is assigned and the SLA has passed. The dispatcher queue needs attention.", href: "/command-center", cta: "Open the board" });
  const declined = s.assignments.filter((a) => a.declinedReason && now - +new Date(a.updatedAt) < 86400_000).length;
  const unacc = s.assignments.filter((a) => a.status === "assigned" && !a.acceptedAt).length;
  if (declined || unacc) out.push({ level: "warn", title: `${unacc} awaiting acceptance · ${declined} declined today`, body: "Units are slow to acknowledge or are turning jobs down — check crew availability.", href: "/teams", cta: "Check teams" });
  const types = ["ambulance", "fire", "rescue"] as const;
  for (const t of types) { const all = s.resources.filter((r) => r.type === t); const free = all.filter((r) => r.status === "available").length; if (all.length && free === 0) out.push({ level: "bad", title: `No ${t === "fire" ? "fire units" : t + "s"} free`, body: `All ${all.length} are busy or offline. Consider mutual aid or adding capacity.`, href: "/teams", cta: "Manage resources" }); }
  const unverified = s.volunteers.filter((v) => !v.verified).length;
  if (unverified) out.push({ level: unverified > 3 ? "warn" : "good", title: `${unverified} volunteer${unverified > 1 ? "s" : ""} awaiting verification`, body: "Verified volunteers can take high-risk tasks — clearing this grows your capacity.", href: "/volunteers", cta: "Verify now" });
  const last2h = s.incidents.filter((i) => now - +new Date(i.createdAt) < 2 * 3600_000).length;
  const day = s.incidents.filter((i) => now - +new Date(i.createdAt) < 86400_000).length;
  if (day && last2h > (day / 12) * 2) out.push({ level: "warn", title: "Demand surge", body: `${last2h} reports in the last 2 h — more than twice the 24-hour average rate.`, href: "/map", cta: "View heatmap" });
  const patterns = s.areaClusters.filter((c) => !c.extendsEventId).length;
  if (patterns) out.push({ level: "warn", title: `${patterns} AI area pattern${patterns > 1 ? "s" : ""} waiting for review`, body: "Possible area-wide events with evidence attached. A dispatcher should confirm or dismiss.", href: "/command-center", cta: "Review" });
  if (!out.length) out.push({ level: "good", title: "All systems normal", body: "No issues detected right now." });
  return out.sort((a, b) => ["bad", "warn", "good"].indexOf(a.level) - ["bad", "warn", "good"].indexOf(b.level));
}

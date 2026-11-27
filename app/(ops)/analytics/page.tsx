"use client";
import { useMemo, useState } from "react";
import { Bar, BarChart, CartesianGrid, Cell, Area, AreaChart, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis, Legend } from "recharts";
import { Download } from "lucide-react";
import { useOps } from "@/lib/client/ops";
import { PageHeader, Card, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Segmented } from "@/components/ui/fields";
import { Badge } from "@/components/ui/badge";
import { ChartSkeleton } from "@/components/ops/skeletons";
import { downloadText } from "@/lib/client/download";
import { CATEGORIES, PRIORITIES, RESOURCE_TYPES } from "@/lib/constants";
import { formatMinutes } from "@/lib/format";
import type { Priority, ResourceType } from "@/lib/types";

const GRID = "color-mix(in srgb, var(--c-fg) 9%, transparent)"; const AX = { fill: "var(--c-muted)", fontSize: 11 };
const TIP = { contentStyle: { background: "var(--c-card)", border: "1px solid var(--c-line)", borderRadius: 10, fontSize: 12, color: "var(--c-fg)", boxShadow: "var(--shadow-card)" }, cursor: { fill: "color-mix(in srgb, var(--c-fg) 5%, transparent)" }, itemStyle: { color: "var(--c-fg)" }, labelStyle: { color: "var(--c-muted)" } };
const day = (d: Date) => d.toISOString().slice(0, 10);

function Chart({ title, subtitle, children, h = 260 }: { title: string; subtitle?: string; children: React.ReactElement; h?: number }) {
  return <Card><CardHeader title={title} subtitle={subtitle} /><div className="p-4" style={{ height: h + 32 }}><ResponsiveContainer width="100%" height={h}>{children}</ResponsiveContainer></div></Card>;
}

export default function Analytics() {
  const { state, loading } = useOps();
  const [range, setRange] = useState<"7" | "14" | "30">("14"); const [trend, setTrend] = useState<"daily" | "weekly">("daily");
  const a = useMemo(() => {
    if (!state) return null;
    const since = Date.now() - Number(range) * 86400000;
    const inc = state.incidents.filter((i) => i.status !== "merged" && new Date(i.createdAt).getTime() >= since);
    const byCat = Object.entries(CATEGORIES).map(([k, v]) => ({ name: v.label.split(" /")[0], value: inc.filter((i) => i.category === k).length, color: v.color })).filter((x) => x.value);
    const byPri = (Object.keys(PRIORITIES) as Priority[]).map((p) => ({ name: p, value: inc.filter((i) => i.priority === p).length, color: PRIORITIES[p].color }));
    const days: Record<string, { day: string; incidents: number; resolved: number; resp: number[] }> = {};
    for (let d = Number(range) - 1; d >= 0; d--) { const k = day(new Date(Date.now() - d * 86400000)); days[k] = { day: k.slice(5), incidents: 0, resolved: 0, resp: [] }; }
    for (const i of inc) { const k = day(new Date(i.createdAt)); if (days[k]) { days[k].incidents++; if (i.firstResponseAt) days[k].resp.push((+new Date(i.firstResponseAt) - +new Date(i.createdAt)) / 60000); } }
    for (const i of inc) if (i.resolvedAt) { const k = day(new Date(i.resolvedAt)); if (days[k]) days[k].resolved++; }
    const daily = Object.values(days).map((d) => ({ day: d.day, incidents: d.incidents, resolved: d.resolved, response: d.resp.length ? Math.round((d.resp.reduce((x, y) => x + y, 0) / d.resp.length) * 10) / 10 : null }));
    const weekly: { day: string; incidents: number; resolved: number }[] = [];
    for (let i = 0; i < daily.length; i += 7) { const w = daily.slice(i, i + 7); weekly.push({ day: `${w[0].day}→`, incidents: w.reduce((s, x) => s + x.incidents, 0), resolved: w.reduce((s, x) => s + x.resolved, 0) }); }
    const resTime = (Object.keys(PRIORITIES) as Priority[]).map((p) => { const r = inc.filter((i) => i.priority === p && i.resolvedAt).map((i) => (+new Date(i.resolvedAt!) - +new Date(i.createdAt)) / 60000); return { name: p, minutes: r.length ? Math.round(r.reduce((x, y) => x + y, 0) / r.length) : 0, color: PRIORITIES[p].color }; });
    const util = (Object.keys(RESOURCE_TYPES) as ResourceType[]).map((t) => { const rs = state.resources.filter((r) => r.type === t); const as = state.assignments.filter((x) => rs.some((r) => r.id === x.resourceId) && new Date(x.createdAt).getTime() >= since); return { name: RESOURCE_TYPES[t].short, assignments: as.length, busyNow: rs.filter((r) => !["available", "offline"].includes(r.status)).length, total: rs.length }; });
    const vt = state.volunteerAssignments; const volStatus = ["open", "offered", "accepted", "in_progress", "completed", "declined"].map((s) => ({ name: s.replace("_", " "), value: vt.filter((t) => t.status === s).length }));
    const geo = Object.entries(inc.reduce<Record<string, number>>((m, i) => ((m[i.locality] = (m[i.locality] ?? 0) + 1), m), {})).map(([name, value]) => ({ name, value })).sort((x, y) => y.value - x.value).slice(0, 10);
    const resp = inc.filter((i) => i.firstResponseAt).map((i) => (+new Date(i.firstResponseAt!) - +new Date(i.createdAt)) / 60000);
    const res = inc.filter((i) => i.resolvedAt).map((i) => (+new Date(i.resolvedAt!) - +new Date(i.createdAt)) / 60000);
    const avg = (x: number[]) => (x.length ? x.reduce((p, c) => p + c, 0) / x.length : NaN);
    return { inc, byCat, byPri, daily, weekly, resTime, util, volStatus, geo, avgResp: avg(resp), avgRes: avg(res), resolvedPct: inc.length ? Math.round((inc.filter((i) => i.status === "resolved").length / inc.length) * 100) : 0, demo: inc.some((i) => i.demo), volDone: vt.filter((t) => t.status === "completed").length };
  }, [state, range]);

  const exportReport = () => {
    if (!a) return;
    const rows = [["metric", "value"], ["range_days", range], ["incidents", a.inc.length], ["avg_response_min", a.avgResp.toFixed(1)], ["avg_resolution_min", a.avgRes.toFixed(1)], ["resolved_pct", a.resolvedPct], [], ["day", "incidents", "resolved", "avg_response_min"], ...a.daily.map((d) => [d.day, d.incidents, d.resolved, d.response ?? ""]), [], ["category", "count"], ...a.byCat.map((c) => [c.name, c.value]), [], ["priority", "count"], ...a.byPri.map((p) => [p.name, p.value])];
    downloadText(`resq-analytics-${range}d.csv`, rows.map((r) => r.join(",")).join("\n"));
  };

  return (
    <div>
      <PageHeader title="Analytics" subtitle="Aggregated operational performance." actions={<><Segmented value={range} onChange={setRange} options={[{ value: "7", label: "7 days" }, { value: "14", label: "14 days" }, { value: "30", label: "30 days" }]} /><Segmented value={trend} onChange={setTrend} options={[{ value: "daily", label: "Daily" }, { value: "weekly", label: "Weekly" }]} /><Button variant="secondary" onClick={exportReport} disabled={!a}><Download className="h-4 w-4" />Download report</Button></>} />
      {a?.demo && <div className="mb-4"><Badge tone="amber">Includes DEMO DATA — historical cases are simulated</Badge></div>}
      {loading || !a ? <ChartSkeleton /> : (
        <>
          <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[["Incidents", String(a.inc.length)], ["Avg response", formatMinutes(a.avgResp)], ["Avg resolution", formatMinutes(a.avgRes)], ["Resolved", `${a.resolvedPct}%`]].map(([l, v]) => <Card key={l} className="p-4"><p className="text-xs text-muted">{l}</p><p className="mt-1 font-mono text-2xl font-bold">{v}</p></Card>)}
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            <Chart title="Incident trend" subtitle={`${trend === "daily" ? "Daily" : "Weekly"} reported vs resolved`}><AreaChart data={trend === "daily" ? a.daily : a.weekly}><defs><linearGradient id="g1" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#4389FF" stopOpacity={0.5} /><stop offset="100%" stopColor="#4389FF" stopOpacity={0} /></linearGradient></defs><CartesianGrid stroke={GRID} vertical={false} /><XAxis dataKey="day" tick={AX} tickLine={false} axisLine={false} /><YAxis tick={AX} tickLine={false} axisLine={false} allowDecimals={false} width={28} /><Tooltip {...TIP} /><Legend wrapperStyle={{ fontSize: 11, color: "var(--c-muted)" }} /><Area dataKey="incidents" stroke="#4389FF" fill="url(#g1)" strokeWidth={2} /><Area dataKey="resolved" stroke="#25C995" fill="transparent" strokeWidth={2} /></AreaChart></Chart>
            <Chart title="Incidents by category"><PieChart><Pie data={a.byCat} dataKey="value" nameKey="name" innerRadius={55} outerRadius={95} paddingAngle={2} stroke="var(--c-card)">{a.byCat.map((c) => <Cell key={c.name} fill={c.color} />)}</Pie><Tooltip {...TIP} /><Legend wrapperStyle={{ fontSize: 11, color: "var(--c-muted)" }} /></PieChart></Chart>
            <Chart title="Incidents by priority"><BarChart data={a.byPri}><CartesianGrid stroke={GRID} vertical={false} /><XAxis dataKey="name" tick={AX} tickLine={false} axisLine={false} /><YAxis tick={AX} tickLine={false} axisLine={false} allowDecimals={false} width={28} /><Tooltip {...TIP} /><Bar dataKey="value" radius={[6, 6, 0, 0]}>{a.byPri.map((p) => <Cell key={p.name} fill={p.color} />)}</Bar></BarChart></Chart>
            <Chart title="Average response time (min)" subtitle="Report → first dispatch, by day"><LineChart data={a.daily}><CartesianGrid stroke={GRID} vertical={false} /><XAxis dataKey="day" tick={AX} tickLine={false} axisLine={false} /><YAxis tick={AX} tickLine={false} axisLine={false} width={28} /><Tooltip {...TIP} /><Line dataKey="response" stroke="#FFB547" strokeWidth={2} dot={false} connectNulls /></LineChart></Chart>
            <Chart title="Resolution time by priority (min)"><BarChart data={a.resTime}><CartesianGrid stroke={GRID} vertical={false} /><XAxis dataKey="name" tick={AX} tickLine={false} axisLine={false} /><YAxis tick={AX} tickLine={false} axisLine={false} width={36} /><Tooltip {...TIP} /><Bar dataKey="minutes" radius={[6, 6, 0, 0]}>{a.resTime.map((p) => <Cell key={p.name} fill={p.color} />)}</Bar></BarChart></Chart>
            <Chart title="Resource utilisation" subtitle="Assignments in range, units busy right now"><BarChart data={a.util}><CartesianGrid stroke={GRID} vertical={false} /><XAxis dataKey="name" tick={AX} tickLine={false} axisLine={false} /><YAxis tick={AX} tickLine={false} axisLine={false} allowDecimals={false} width={28} /><Tooltip {...TIP} /><Legend wrapperStyle={{ fontSize: 11, color: "var(--c-muted)" }} /><Bar dataKey="assignments" fill="#4389FF" radius={[6, 6, 0, 0]} /><Bar dataKey="busyNow" fill="#FFB547" radius={[6, 6, 0, 0]} /></BarChart></Chart>
            <Chart title="Volunteer participation" subtitle={`${a.volDone} tasks completed`}><BarChart data={a.volStatus}><CartesianGrid stroke={GRID} vertical={false} /><XAxis dataKey="name" tick={AX} tickLine={false} axisLine={false} /><YAxis tick={AX} tickLine={false} axisLine={false} allowDecimals={false} width={28} /><Tooltip {...TIP} /><Bar dataKey="value" fill="#25C995" radius={[6, 6, 0, 0]} /></BarChart></Chart>
            <Chart title="Geographic distribution" subtitle="Top localities by incident count"><BarChart data={a.geo} layout="vertical" margin={{ left: 20 }}><CartesianGrid stroke={GRID} horizontal={false} /><XAxis type="number" tick={AX} tickLine={false} axisLine={false} allowDecimals={false} /><YAxis type="category" dataKey="name" tick={AX} tickLine={false} axisLine={false} width={96} /><Tooltip {...TIP} /><Bar dataKey="value" fill="#A78BFA" radius={[0, 6, 6, 0]} /></BarChart></Chart>
          </div>
        </>
      )}
    </div>
  );
}

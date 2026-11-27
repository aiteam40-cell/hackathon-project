"use client";
import { useState } from "react";
import Link from "next/link";
import { Pencil, Plus } from "lucide-react";
import { useOps } from "@/lib/client/ops";
import { PageHeader, Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field, Input, Select } from "@/components/ui/fields";
import { api, act } from "@/lib/client/api";
import { BENGALURU } from "@/lib/constants";
import { Badge, DemoTag } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/misc";
import { Icon } from "@/lib/icons";
import { RESOURCE_STATUSES, RESOURCE_TYPES } from "@/lib/constants";
import { timeAgo } from "@/lib/format";
import type { ResourceType } from "@/lib/types";

export default function Teams() {
  const { state, loading, isDispatcher, refresh } = useOps();
  const [addOpen, setAddOpen] = useState(false); const [editing, setEditing] = useState<{ id: string; name: string; caps: string } | null>(null);
  const [f, setF] = useState({ name: "", type: "ambulance" as ResourceType, caps: "", lat: String(BENGALURU.lat), lng: String(BENGALURU.lng) }); const [busy, setBusy] = useState(false);
  const caps = (s: string) => s.split(",").map((x) => x.trim()).filter(Boolean);
  if (loading || !state) return <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-64" />)}</div>;
  return (
    <div>
      <PageHeader title="Response Teams" subtitle="Manage response resources by type. Demo teams are fictional and are not real emergency services." actions={isDispatcher ? <Button onClick={() => setAddOpen(true)}><Plus className="h-4 w-4" />Add resource</Button> : undefined} />
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {(Object.keys(RESOURCE_TYPES) as ResourceType[]).map((t) => {
          const list = state.resources.filter((r) => r.type === t); const avail = list.filter((r) => r.status === "available").length; const meta = RESOURCE_TYPES[t];
          return (
            <Card key={t} className="transition duration-200 hover:-translate-y-0.5 hover:border-fg/15">
              <div className="flex items-center justify-between border-b border-line p-4"><div className="flex items-center gap-3"><span className="grid h-10 w-10 place-items-center rounded-lg" style={{ background: `${meta.color}22`, color: meta.color }}><Icon name={meta.icon} className="h-5 w-5" /></span><div><p className="font-semibold">{meta.label}</p><p className="text-xs text-muted">{avail} of {list.length} available</p></div></div><DemoTag /></div>
              <ul className="divide-y divide-line">{list.map((r) => { const inc = state.incidents.find((i) => i.id === r.assignedIncidentId); return (
                <li key={r.id} className="p-3"><div className="flex items-center justify-between gap-2"><span className="text-sm font-medium">{r.name}</span><Badge tone={RESOURCE_STATUSES[r.status].tone}>{RESOURCE_STATUSES[r.status].label}</Badge></div>
                  <p className="mt-0.5 font-mono text-[11px] text-muted">{r.id} · updated {timeAgo(r.lastUpdate)}{inc && <> · <Link href={`/incidents/${inc.ref}`} className="text-brand">{inc.ref}</Link></>}</p>
                  <div className="mt-1.5 flex flex-wrap items-center gap-1">{r.capabilities.map((c) => <Badge key={c}>{c}</Badge>)}{isDispatcher && <button aria-label={`Edit capabilities of ${r.name}`} className="ml-1 rounded p-1 text-muted hover:bg-fg/5 hover:text-fg" onClick={() => setEditing({ id: r.id, name: r.name, caps: r.capabilities.join(", ") })}><Pencil className="h-3 w-3" /></button>}</div></li>); })}</ul>
            </Card>);
        })}
      </div>
      <Dialog open={addOpen} onOpenChange={setAddOpen} title="Add response resource" description="New resources start as Available and appear in dispatch recommendations immediately.">
        <div className="space-y-3">
          <Field label="Team name"><Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="e.g. Ambulance A-106" /></Field>
          <Field label="Type"><Select value={f.type} onChange={(e) => setF({ ...f, type: e.target.value as ResourceType })}>{(Object.keys(RESOURCE_TYPES) as ResourceType[]).map((t) => <option key={t} value={t}>{RESOURCE_TYPES[t].label}</option>)}</Select></Field>
          <Field label="Capabilities" hint="Comma-separated, e.g. ALS, Oxygen, Defibrillator"><Input value={f.caps} onChange={(e) => setF({ ...f, caps: e.target.value })} /></Field>
          <div className="grid grid-cols-2 gap-3"><Field label="Base latitude"><Input type="number" step="any" value={f.lat} onChange={(e) => setF({ ...f, lat: e.target.value })} /></Field><Field label="Base longitude"><Input type="number" step="any" value={f.lng} onChange={(e) => setF({ ...f, lng: e.target.value })} /></Field></div>
          <div className="flex justify-end gap-2"><Button variant="ghost" onClick={() => setAddOpen(false)}>Cancel</Button><Button loading={busy} disabled={f.name.trim().length < 3 || caps(f.caps).length === 0} onClick={async () => { setBusy(true); const ok = await act(() => api("/api/resources", { body: { name: f.name, type: f.type, capabilities: caps(f.caps), lat: Number(f.lat), lng: Number(f.lng) } }), "Resource added"); setBusy(false); if (ok) { setAddOpen(false); setF({ ...f, name: "", caps: "" }); void refresh(); } }}>Add resource</Button></div>
        </div>
      </Dialog>
      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)} title={`Edit capabilities`} description={editing?.name}>
        {editing && <div className="space-y-3"><Field label="Capabilities" hint="Comma-separated"><Input value={editing.caps} onChange={(e) => setEditing({ ...editing, caps: e.target.value })} /></Field>
          <div className="flex justify-end gap-2"><Button variant="ghost" onClick={() => setEditing(null)}>Cancel</Button><Button disabled={caps(editing.caps).length === 0} onClick={async () => { const ok = await act(() => api(`/api/resources/${editing.id}`, { method: "PATCH", body: { capabilities: caps(editing.caps) } }), "Capabilities updated"); if (ok) { setEditing(null); void refresh(); } }}>Save</Button></div></div>}
      </Dialog>
    </div>
  );
}

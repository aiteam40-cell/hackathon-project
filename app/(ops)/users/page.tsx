"use client";
import { useRouter } from "next/navigation";
import { ShieldAlert } from "lucide-react";
import { useOps } from "@/lib/client/ops";
import { api, act } from "@/lib/client/api";
import { PageHeader, Card } from "@/components/ui/card";
import { Select } from "@/components/ui/fields";
import { Badge, DemoTag } from "@/components/ui/badge";
import { EmptyState, Skeleton } from "@/components/ui/misc";
import { ROLES } from "@/lib/constants";
import type { Role } from "@/lib/types";

export default function Users() {
  const { state, isAdmin, user, refresh } = useOps(); const router = useRouter();
  if (!isAdmin) return <Card><EmptyState icon={<ShieldAlert className="h-5 w-5" />} title="Administrators only" body="You do not have permission to manage users." action={<button className="text-sm text-brand" onClick={() => router.push("/command-center")}>Back</button>} /></Card>;
  if (!state) return <Skeleton className="h-80" />;
  return (
    <div>
      <PageHeader title="User Management" subtitle="Roles are enforced on the server on every request — changes take effect immediately." />
      <Card className="overflow-x-auto"><table className="w-full min-w-[640px] text-left text-sm"><thead className="border-b border-line text-[11px] uppercase tracking-wide text-muted"><tr><th className="px-4 py-2.5 font-medium">User</th><th className="px-2 font-medium">Role</th><th className="px-2 font-medium">Status</th><th className="px-4 text-right font-medium">Access</th></tr></thead>
        <tbody>{state.users.map((u) => { const self = u.id === user.id; return (
          <tr key={u.id} className="border-b border-line/60"><td className="px-4 py-3"><p className="font-medium">{u.name} {u.demo && <DemoTag />}</p><p className="font-mono text-[11px] text-muted">{u.email}</p></td>
            <td className="px-2"><Select aria-label={`Role for ${u.name}`} className="h-9 w-44" disabled={self} value={u.role} onChange={async (e) => { await act(() => api(`/api/admin/users/${u.id}`, { method: "PATCH", body: { role: e.target.value as Role } }), `${u.name} is now ${ROLES[e.target.value as Role].label}`); void refresh(); }}>{(["volunteer", "responder", "dispatcher", "admin"] as Role[]).map((r) => <option key={r} value={r}>{ROLES[r].label}</option>)}</Select></td>
            <td className="px-2"><Badge tone={u.active ? "green" : "neutral"}>{u.active ? "Active" : "Deactivated"}</Badge></td>
            <td className="px-4 text-right"><button disabled={self} className="rounded-md border border-line px-3 py-1.5 text-xs transition hover:bg-fg/5 disabled:opacity-40" onClick={async () => { await act(() => api(`/api/admin/users/${u.id}`, { method: "PATCH", body: { active: !u.active } }), u.active ? "User deactivated" : "User reactivated"); void refresh(); }}>{u.active ? "Deactivate" : "Reactivate"}</button></td></tr>); })}</tbody></table></Card>
    </div>
  );
}

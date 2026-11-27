import { route, ApiError, DISPATCH } from "@/lib/server/http";
import { getDb } from "@/lib/server/db";
import { CATEGORIES } from "@/lib/constants";

const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;

export const GET = route(DISPATCH, async ({ req, user }) => {
  const type = new URL(req.url).searchParams.get("type") ?? "incidents";
  const db = getDb();
  let rows: unknown[][]; let name: string;
  if (type === "incidents") {
    name = "resq-incidents.csv";
    rows = [["ref", "category", "priority", "status", "locality", "affected", "reported_at", "first_response_at", "resolved_at", "ai_source", "demo"],
      ...db.incidents.map((i) => [i.ref, CATEGORIES[i.category].label, i.priority, i.status, i.locality, i.affected, i.createdAt, i.firstResponseAt, i.resolvedAt, i.aiSource, i.demo])];
  } else if (type === "assignments") {
    name = "resq-assignments.csv";
    rows = [["incident", "resource", "status", "assigned_by", "created_at", "updated_at"],
      ...db.assignments.map((a) => [db.incidents.find((i) => i.id === a.incidentId)?.ref, a.resourceId, a.status, a.assignedBy, a.createdAt, a.updatedAt])];
  } else if (type === "audit" && user.role === "admin") {
    name = "resq-audit-log.csv";
    rows = [["time", "actor", "role", "action", "entity", "entity_id", "detail"], ...db.audit.map((a) => [a.createdAt, a.actor, a.role, a.action, a.entity, a.entityId, a.detail])];
  } else throw new ApiError(400, "Unknown or unauthorised export type");
  return new Response(rows.map((r) => r.map(esc).join(",")).join("\n"), { headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="${name}"` } });
});

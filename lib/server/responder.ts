import "server-only";
import { randomUUID } from "node:crypto";
import { getDb, commit } from "./db";
import { ApiError } from "./http";
import { setAssignmentStatus, timeline, notify, audit } from "./services";
import { urgencyOf, RESOURCE_TYPES } from "../constants";
import { haversineM } from "../geo";
import type { SessionUser } from "../types";

const now = () => new Date().toISOString();

/** Responder interface data: their unit, its assignments (no reporter contact details), messages and notifications. */
export function responderStateFor(user: SessionUser) {
  const db = getDb();
  const r = db.resources.find((x) => x.id === user.resourceId);
  if (!r) return null;
  const mine = db.assignments.filter((a) => a.resourceId === r.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const ids = new Set(mine.map((a) => a.incidentId));
  const incidents = db.incidents.filter((i) => ids.has(i.id)).map((i) => ({
    id: i.id, ref: i.ref, category: i.category, priority: i.priority, urgency: urgencyOf(i), status: i.status, description: i.description, aiSummary: i.aiSummary,
    locality: i.locality, address: i.address, lat: i.lat, lng: i.lng, affected: i.affected, aiActions: i.aiActions, aiMissing: i.aiMissing, createdAt: i.createdAt,
    distanceKm: Math.round(haversineM(r.lat, r.lng, i.lat, i.lng) / 100) / 10,
  }));
  return {
    resource: { ...r, typeLabel: RESOURCE_TYPES[r.type].label },
    assignments: mine, incidents,
    messages: db.messages.filter((m) => ids.has(m.incidentId)),
    notifications: db.notifications.filter((n) => n.audience === "responder" || n.audience === "all" || n.userId === user.id).slice(-30),
  };
}

/** Accept / decline / progress an assignment. A responder can only act on assignments for their own unit. */
export function responderAction(user: SessionUser, assignmentId: string, action: "accept" | "decline" | "en_route" | "on_scene" | "complete", note?: string) {
  const db = getDb();
  const a = db.assignments.find((x) => x.id === assignmentId);
  if (!a) throw new ApiError(404, "Assignment not found");
  const staff = user.role === "dispatcher" || user.role === "admin";
  if (!staff && a.resourceId !== user.resourceId) throw new ApiError(403, "This assignment belongs to another unit");
  const r = db.resources.find((x) => x.id === a.resourceId)!;
  const inc = db.incidents.find((i) => i.id === a.incidentId)!;
  const actor = { name: user.name, role: user.role, id: user.id };
  if (action === "accept") {
    if (a.status !== "assigned" || a.acceptedAt) throw new ApiError(409, "Already accepted or no longer pending");
    a.acceptedAt = now(); a.updatedAt = now();
    timeline(inc.id, "resource", `${r.name} accepted the assignment`, user.name);
    notify({ audience: "dispatcher", title: "Assignment accepted", body: `${r.name} accepted ${inc.ref}`, level: "success", incidentId: inc.id });
    audit(actor, "assignment.accept", "assignment", `${inc.ref}/${r.id}`, "");
    commit("assignment:accept", { incidentId: inc.id });
    return;
  }
  if (action === "decline") {
    if (a.status !== "assigned" || a.acceptedAt) throw new ApiError(409, "Only a pending assignment can be declined");
    const reason = (note ?? "").trim();
    if (reason.length < 3) throw new ApiError(400, "Tell the dispatcher why you can't take it");
    a.status = "cancelled"; a.declinedReason = reason.slice(0, 300); a.updatedAt = now();
    r.status = "available"; r.assignedIncidentId = undefined; r.lastUpdate = now();
    timeline(inc.id, "resource", `${r.name} declined the assignment: ${a.declinedReason}`, user.name);
    notify({ audience: "dispatcher", title: "Assignment declined", body: `${r.name} declined ${inc.ref}: ${a.declinedReason} — please reassign`, level: "critical", incidentId: inc.id });
    audit(actor, "assignment.decline", "assignment", `${inc.ref}/${r.id}`, a.declinedReason);
    commit("assignment:decline", { incidentId: inc.id });
    return;
  }
  if (!a.acceptedAt) a.acceptedAt = now(); // moving forward implies acceptance
  if (action === "complete") {
    if (note?.trim()) a.completionNote = note.trim().slice(0, 1000);
    setAssignmentStatus(a.id, "completed", actor);
    if (a.completionNote) timeline(inc.id, "note", `Completion report from ${r.name}: ${a.completionNote}`, user.name);
    return;
  }
  setAssignmentStatus(a.id, action, actor);
}

/** Post to an incident's team thread. Dispatchers/admins: any incident. Responders: their unit's incidents. Volunteers: incidents they're tasked on. */
export function postMessage(user: SessionUser, incidentId: string, body: string) {
  const db = getDb();
  const inc = db.incidents.find((i) => i.id === incidentId || i.ref === incidentId);
  if (!inc) throw new ApiError(404, "Incident not found");
  const text = body.trim();
  if (!text) throw new ApiError(400, "Message is empty");
  const staff = user.role === "dispatcher" || user.role === "admin";
  const allowed = staff
    || (user.role === "responder" && db.assignments.some((a) => a.incidentId === inc.id && a.resourceId === user.resourceId))
    || (user.role === "volunteer" && db.volunteerAssignments.some((t) => t.incidentId === inc.id && t.volunteerId === user.volunteerId));
  if (!allowed) throw new ApiError(403, "You're not part of this incident's team");
  const m = { id: randomUUID(), incidentId: inc.id, authorId: user.id, authorName: user.name, role: user.role, body: text.slice(0, 1000), createdAt: now() };
  db.messages.push(m);
  if (!staff) notify({ audience: "dispatcher", title: `Message on ${inc.ref}`, body: `${user.name.split(" ")[0]}: ${m.body.slice(0, 90)}`, level: "info", incidentId: inc.id });
  else notify({ audience: "responder", title: `Dispatcher message · ${inc.ref}`, body: m.body.slice(0, 90), level: "info", incidentId: inc.id });
  commit("message:new", { incidentId: inc.id });
  return m;
}

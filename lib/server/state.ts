import "server-only";
import { urgencyOf } from "../constants";
import { getDb } from "./db";
import { visibleTo, eligibility, simulateMovement, runEscalations } from "./services";
import { fuzz, haversineM } from "../geo";
import type { OpsState, SessionUser, Volunteer } from "../types";
import { aiConfigured } from "../ai/claude";
import { currentClusters } from "./areaEvents";
import { supabaseConfigured } from "../supabase/config";

/** Builds the role-scoped operational snapshot. All redaction happens here, on the server. */
export function opsStateFor(user: SessionUser): OpsState {
  simulateMovement();
  runEscalations();
  const db = getDb();
  const dispatcher = user.role === "dispatcher" || user.role === "admin";
  const volunteers: Volunteer[] = db.volunteers.map((v) => ({
    ...v,
    email: dispatcher ? v.email : "",
    phone: dispatcher ? v.phone : "",
    emergencyContact: user.role === "admin" ? v.emergencyContact : "",
    lat: fuzz(v.lat), lng: fuzz(v.lng), // never expose exact volunteer location
  }));
  return {
    version: db.version,
    serverTime: new Date().toISOString(),
    incidents: db.incidents.map((i) => (dispatcher ? i : { ...i, reporterName: undefined, reporterContact: undefined })),
    duplicates: db.duplicates,
    resources: db.resources,
    assignments: db.assignments,
    volunteers,
    volunteerAssignments: db.volunteerAssignments,
    notifications: db.notifications.filter((n) => visibleTo(n, user)).slice(-60),
    timeline: db.timeline,
    notes: db.notes,
    attachments: db.attachments.filter((a) => a.incidentId),
    audit: dispatcher ? db.audit.slice(-300) : [],
    users: user.role === "admin" ? db.users : [],
    settings: db.settings,
    areaClusters: currentClusters(),
    areaEvents: db.areaEvents ?? [],
    messages: db.messages ?? [],
    integrations: { ai: aiConfigured() && db.settings.aiMode === "auto" ? "claude" : "rules", supabase: supabaseConfigured, mode: "demo" },
  };
}

export function volunteerStateFor(user: SessionUser) {
  const db = getDb();
  const v = db.volunteers.find((x) => x.id === user.volunteerId);
  if (!v) return null;
  const view = (t: (typeof db.volunteerAssignments)[number]) => {
    const inc = db.incidents.find((i) => i.id === t.incidentId)!;
    const e = eligibility(v, t);
    return {
      ...t,
      eligible: e.ok, ineligibleReason: e.reason,
      incident: {
        ref: inc.ref, category: inc.category, priority: inc.priority, urgency: urgencyOf(inc), locality: inc.locality, status: inc.status,
        lat: fuzz(inc.lat), lng: fuzz(inc.lng), // area-level only; no reporter or exact address
        distanceKm: Math.round(haversineM(v.lat, v.lng, inc.lat, inc.lng) / 100) / 10,
      },
    };
  };
  const visibleOpen = db.volunteerAssignments.filter((t) => {
    if (t.status !== "open") return false;
    if (t.risk === "high" && !(v.verified && v.certifications.length)) return false; // hidden entirely
    const inc = db.incidents.find((i) => i.id === t.incidentId);
    return inc && inc.status !== "resolved" && inc.status !== "merged";
  });
  const mine = db.volunteerAssignments.filter((t) => t.volunteerId === v.id);
  return {
    profile: v,
    available: visibleOpen.map(view).sort((a, b) => a.incident.distanceKm - b.incident.distanceKm),
    assigned: mine.filter((t) => ["offered", "accepted", "in_progress", "on_scene"].includes(t.status)).map(view),
    completed: mine.filter((t) => t.status === "completed").map(view),
    notifications: db.notifications.filter((n) => visibleTo(n, user)).slice(-20),
    version: db.version,
  };
}

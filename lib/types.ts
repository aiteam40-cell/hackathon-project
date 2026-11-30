export type Role = "reporter" | "volunteer" | "responder" | "dispatcher" | "admin";
export type Category = "medical" | "fire" | "accident" | "flood" | "disaster" | "crime" | "missing" | "other";
export type Priority = "P0" | "P1" | "P2" | "P3";
export type IncidentStatus = "reported" | "triaged" | "dispatched" | "en_route" | "in_progress" | "resolved" | "merged";
export type ResourceType = "ambulance" | "fire" | "medical_volunteer" | "rescue" | "relief" | "police";
export type ResourceStatus = "available" | "assigned" | "en_route" | "on_scene" | "busy" | "offline";
export type AssignmentStatus = "assigned" | "en_route" | "on_scene" | "completed" | "cancelled";
export type VerificationStatus = "unverified" | "verified" | "disputed";
export type DuplicateStatus = "pending" | "merged" | "separate" | "investigating";
export type VolunteerAvailability = "available" | "unavailable" | "on_task";
export type VolunteerTaskStatus = "open" | "offered" | "accepted" | "declined" | "in_progress" | "on_scene" | "completed";

export interface Incident {
  id: string;
  ref: string; // RQ-1024
  category: Category;
  description: string;
  locality: string;
  address: string;
  lat: number;
  lng: number;
  affected: number;
  reportedSeverity: 1 | 2 | 3 | 4;
  status: IncidentStatus;
  priority: Priority;
  /** AI urgency score 1–10 (PRD §6.2). Older records may lack it; use urgencyOf(). */
  urgency?: number;
  aiConfidence: number; // 0..1
  aiReasoning: string;
  aiFactors: string[];
  aiActions: string[];
  aiSummary: string;
  aiSource: "claude" | "rules";
  aiMissing: string[]; // follow-up questions: information the report lacks
  aiTeams: ResourceType[]; // recommended response team types (decision support only)
  aiSuggestedCategory?: { category: Category; reason: string };
  verification: VerificationStatus;
  verifiedBy?: string;
  verifiedAt?: string;
  verificationNote?: string;
  escalatedAt?: string;
  reportLang?: string;
  /** "voice" when the reporter spoke the report; the original audio is attached. */
  inputMode?: "voice" | "text" | "sos";
  /** One-way hash of the reporting connection, used only to count independent reporters. Never shown. */
  sourceHash?: string;
  /** Confirmed area-wide event this incident belongs to. */
  areaEventId?: string;
  priorityOverridden?: boolean;
  anonymous: boolean;
  reporterName?: string;
  reporterContact?: string; // sensitive
  createdAt: string;
  updatedAt: string;
  firstResponseAt?: string;
  resolvedAt?: string;
  mergedInto?: string;
  demo: boolean;
}

export interface IncidentReportRow { id: string; incidentId: string; createdAt: string; ip?: string; source: "public_form" | "merged" }

export interface DuplicatePair {
  id: string;
  incidentId: string; // newer
  otherId: string; // older
  score: number; // 0..1
  distanceM: number;
  timeDiffMin: number;
  matches: string[];
  status: DuplicateStatus;
  reviewedBy?: string;
  reviewedAt?: string;
  auto?: boolean; // merged automatically by AI (coordinator can split)
  movedAttachments?: string[];
  createdAt: string;
}

export interface Resource {
  id: string; // AMB-01
  name: string;
  type: ResourceType;
  status: ResourceStatus;
  lat: number;
  lng: number;
  capabilities: string[];
  assignedIncidentId?: string;
  lastUpdate: string;
  demo: boolean;
}

export interface Assignment {
  id: string;
  incidentId: string;
  resourceId: string;
  status: AssignmentStatus;
  assignedBy: string;
  notes?: string;
  /** Responder acknowledged the assignment (PRD: accept/decline). Unaccepted assignments escalate. */
  acceptedAt?: string;
  declinedReason?: string;
  completionNote?: string;
  escalatedAt?: string;
  createdAt: string;
  updatedAt: string;
}

/** Live dispatcher ⇄ responder conversation, one thread per incident. */
export interface Message { id: string; incidentId: string; authorId: string; authorName: string; role: string; body: string; createdAt: string }

export interface Volunteer {
  id: string;
  userId?: string;
  name: string;
  email: string;
  phone: string;
  skills: string[];
  certifications: string[];
  serviceArea: string;
  availability: VolunteerAvailability;
  lat: number;
  lng: number;
  verified: boolean;
  emergencyContact: string;
  createdAt: string;
  demo: boolean;
}

export interface VolunteerAssignment {
  id: string;
  incidentId: string;
  volunteerId?: string;
  title: string;
  requiredSkill: string;
  risk: "standard" | "high";
  status: VolunteerTaskStatus;
  createdAt: string;
  updatedAt: string;
  completedNote?: string;
}

export interface Notification {
  id: string;
  audience: Role | "ops" | "all";
  userId?: string;
  title: string;
  body: string;
  level: "info" | "success" | "warning" | "critical";
  incidentId?: string;
  createdAt: string;
  readBy: string[];
}

export interface TimelineEvent {
  id: string;
  incidentId: string;
  type: "reported" | "ai" | "duplicate" | "status" | "priority" | "assignment" | "resource" | "volunteer" | "note" | "merge" | "resolved" | "verification" | "escalation" | "area";
  message: string;
  actor: string;
  createdAt: string;
}

export interface IncidentNote { id: string; incidentId: string; body: string; author: string; createdAt: string }
export interface Attachment { id: string; incidentId: string; url: string; name: string; size: number; mime: string; createdAt: string }
export interface AuditLog { id: string; actor: string; role: string; action: string; entity: string; entityId: string; detail: string; createdAt: string }

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  role: Role;
  active: boolean;
  volunteerId?: string;
  /** Responder accounts are linked to the response unit they crew. */
  resourceId?: string;
  demo: boolean;
}

export interface Settings {
  aiMode: "auto" | "rules_only";
  autoAnalyze: boolean;
  duplicateRadiusM: number;
  duplicateWindowMin: number;
  duplicateThreshold: number;
  /** Similarity at or above which a new report is attached to the existing incident automatically. */
  autoMergeThreshold?: number;
}

export interface SessionUser { id: string; name: string; email: string; role: Role; volunteerId?: string; resourceId?: string }

export interface OpsState {
  version: number;
  serverTime: string;
  incidents: Incident[];
  duplicates: DuplicatePair[];
  resources: Resource[];
  assignments: Assignment[];
  volunteers: Volunteer[]; // contact info masked unless dispatcher+
  volunteerAssignments: VolunteerAssignment[];
  notifications: Notification[];
  timeline: TimelineEvent[];
  notes: IncidentNote[];
  attachments: Attachment[];
  audit: AuditLog[]; // admin/dispatcher only
  users: UserProfile[]; // admin only
  settings: Settings;
  integrations: { ai: "claude" | "rules"; supabase: boolean; mode: "demo" | "live" };
  /** AI proposals not yet decided by a coordinator. */
  areaClusters: AreaCluster[];
  areaEvents: AreaEvent[];
  messages: Message[];
}

/** An AI-detected pattern: several independent reports of the same kind of problem in one area. A proposal, not a fact. */
export interface AreaCluster {
  key: string; family: string; label: string; category: Category; categories: Category[];
  incidentIds: string[]; center: { lat: number; lng: number }; radiusM: number; spanMin: number; firstAt: string; lastAt: string;
  reports: number; sources: number; verified: number; disputed: number; affected: number; sharedTerms: string[];
  factors: { sources: number; compact: number; time: number; text: number; verified: number };
  confidence: number; level: "emerging" | "likely" | "strong"; areaName: string; evidence: string[]; caveats: string[]; reasoning: string;
  /** Set when this cluster extends an already-confirmed event with new reports. */
  extendsEventId?: string; newIncidentIds?: string[];
}

/** A coordinator's decision about an area pattern. Only "confirmed" events with publicAlert are shown to the public. */
export interface AreaEvent {
  id: string; ref: string; status: "confirmed" | "dismissed" | "resolved"; category: Category; label: string; areaName: string;
  center: { lat: number; lng: number }; radiusM: number; incidentIds: string[];
  confidenceAtDecision: number; evidenceAtDecision: string[]; decidedBy: string; decidedAt: string; note?: string;
  publicAlert: boolean; advisory?: string; resolvedAt?: string;
}

export interface RecommendedResource {
  resource: Resource;
  score: number;
  distanceKm: number;
  etaMin: number;
  reasons: string[];
}

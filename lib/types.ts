export type Role = "reporter" | "volunteer" | "responder" | "dispatcher" | "admin";
export type Category = "medical" | "fire" | "accident" | "flood" | "disaster" | "crime" | "missing" | "other";
export type Priority = "P0" | "P1" | "P2" | "P3";
export type IncidentStatus = "reported" | "triaged" | "dispatched" | "in_progress" | "resolved" | "merged";
export type ResourceType = "ambulance" | "fire" | "medical_volunteer" | "rescue" | "relief" | "police";
export type ResourceStatus = "available" | "assigned" | "en_route" | "on_scene" | "busy" | "offline";
export type AssignmentStatus = "assigned" | "en_route" | "on_scene" | "completed" | "cancelled";
export type VerificationStatus = "unverified" | "verified" | "disputed";
export type DuplicateStatus = "pending" | "merged" | "separate" | "investigating";
export type VolunteerAvailability = "available" | "unavailable" | "on_task";
export type VolunteerTaskStatus = "open" | "offered" | "accepted" | "declined" | "in_progress" | "completed";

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
  createdAt: string;
  updatedAt: string;
}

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
  type: "reported" | "ai" | "duplicate" | "status" | "priority" | "assignment" | "resource" | "volunteer" | "note" | "merge" | "resolved" | "verification" | "escalation";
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
  demo: boolean;
}

export interface Settings {
  aiMode: "auto" | "rules_only";
  autoAnalyze: boolean;
  duplicateRadiusM: number;
  duplicateWindowMin: number;
  duplicateThreshold: number;
}

export interface SessionUser { id: string; name: string; email: string; role: Role; volunteerId?: string }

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
}

export interface RecommendedResource {
  resource: Resource;
  score: number;
  distanceKm: number;
  etaMin: number;
  reasons: string[];
}

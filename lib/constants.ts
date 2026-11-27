import type { Category, IncidentStatus, Priority, ResourceStatus, ResourceType, Role, AssignmentStatus } from "./types";

export const BENGALURU = { name: "Bengaluru, IN", lat: 12.9716, lng: 77.5946, zoom: 11.2 };

export const CATEGORIES: Record<Category, { label: string; color: string; icon: string }> = {
  medical: { label: "Medical Emergency", color: "#FF6B81", icon: "HeartPulse" },
  fire: { label: "Fire", color: "#FF8A3D", icon: "Flame" },
  accident: { label: "Road Accident", color: "#FFB547", icon: "CarFront" },
  flood: { label: "Flood", color: "#4389FF", icon: "Waves" },
  disaster: { label: "Natural Disaster", color: "#A78BFA", icon: "Mountain" },
  crime: { label: "Crime / Safety Threat", color: "#E879F9", icon: "ShieldAlert" },
  missing: { label: "Missing Person", color: "#2DD4BF", icon: "UserSearch" },
  other: { label: "Other", color: "#91A0B8", icon: "CircleHelp" },
};
export const CATEGORY_KEYS = Object.keys(CATEGORIES) as Category[];

export const PRIORITIES: Record<Priority, { label: string; short: string; color: string; rank: number }> = {
  P0: { label: "P0 — Critical", short: "Critical", color: "#FF4757", rank: 0 },
  P1: { label: "P1 — High", short: "High", color: "#FF8A3D", rank: 1 },
  P2: { label: "P2 — Medium", short: "Medium", color: "#FFB547", rank: 2 },
  P3: { label: "P3 — Low", short: "Low", color: "#25C995", rank: 3 },
};

export const INCIDENT_STATUSES: Record<IncidentStatus, { label: string; tone: "blue" | "amber" | "green" | "red" | "neutral" | "violet" }> = {
  reported: { label: "Reported", tone: "neutral" },
  triaged: { label: "Triaged", tone: "blue" },
  dispatched: { label: "Dispatched", tone: "amber" },
  in_progress: { label: "In Progress", tone: "violet" },
  resolved: { label: "Resolved", tone: "green" },
  merged: { label: "Merged", tone: "neutral" },
};
export const ACTIVE_STATUSES: IncidentStatus[] = ["reported", "triaged", "dispatched", "in_progress"];

export const RESOURCE_TYPES: Record<ResourceType, { label: string; short: string; icon: string; color: string }> = {
  ambulance: { label: "Ambulance", short: "AMB", icon: "Ambulance", color: "#FF6B81" },
  fire: { label: "Fire Response Unit", short: "FIRE", icon: "Flame", color: "#FF8A3D" },
  medical_volunteer: { label: "Medical Volunteers", short: "MED", icon: "Stethoscope", color: "#25C995" },
  rescue: { label: "Rescue Team", short: "RSC", icon: "LifeBuoy", color: "#4389FF" },
  relief: { label: "Disaster Relief Team", short: "REL", icon: "PackageOpen", color: "#A78BFA" },
  police: { label: "Police / Safety Team", short: "SAF", icon: "Shield", color: "#E879F9" },
};

export const RESOURCE_STATUSES: Record<ResourceStatus, { label: string; tone: "blue" | "amber" | "green" | "red" | "neutral" | "violet" }> = {
  available: { label: "Available", tone: "green" },
  assigned: { label: "Assigned", tone: "blue" },
  en_route: { label: "En Route", tone: "amber" },
  on_scene: { label: "On Scene", tone: "violet" },
  busy: { label: "Busy", tone: "red" },
  offline: { label: "Offline", tone: "neutral" },
};

export const ASSIGNMENT_STATUSES: Record<AssignmentStatus, { label: string; tone: "blue" | "amber" | "green" | "red" | "neutral" | "violet" }> = {
  assigned: { label: "Assigned", tone: "blue" },
  en_route: { label: "En Route", tone: "amber" },
  on_scene: { label: "On Scene", tone: "violet" },
  completed: { label: "Completed", tone: "green" },
  cancelled: { label: "Cancelled", tone: "neutral" },
};

export const ROLES: Record<Role, { label: string; rank: number }> = {
  reporter: { label: "Public Reporter", rank: 0 },
  volunteer: { label: "Volunteer", rank: 1 },
  responder: { label: "Responder", rank: 2 },
  dispatcher: { label: "Dispatcher", rank: 3 },
  admin: { label: "Administrator", rank: 4 },
};
export const OPS_ROLES: Role[] = ["responder", "dispatcher", "admin"];

export const SKILLS = ["First Aid", "CPR / BLS", "Firefighting Support", "Water Rescue", "Search & Rescue", "Logistics", "Crowd Management", "Counselling", "Driving (Heavy)", "Radio Operations"];
export const CERTIFICATIONS = ["Certified First Responder", "BLS Provider", "NDRF Training", "Red Cross Volunteer", "Fire Safety Certified", "Swift Water Rescue", "Nursing Licence"];
export const SERVICE_AREAS = ["Koramangala", "Indiranagar", "Whitefield", "Electronic City", "Jayanagar", "Malleshwaram", "Hebbal", "Yelahanka", "HSR Layout", "Marathahalli", "Bellandur", "Rajajinagar", "JP Nagar"];

export const DEMO_LABEL = "DEMO DATA";

import type { Role } from "./types";

/**
 * Each staff role gets its own identity so people instantly know which interface they're in:
 * its own accent colour, name, landing page and everyday menu.
 */
export interface RoleUI { name: string; tagline: string; accent: string; accentSoft: string; home: string; main: string[] }
export const ROLE_UI: Partial<Record<Role, RoleUI>> = {
  dispatcher: { name: "Dispatch Console", tagline: "Triage, assign and coordinate", accent: "#3b82f6", accentSoft: "rgba(59,130,246,.14)", home: "/command-center",
    main: ["/command-center", "/incidents", "/dispatch", "/map", "/volunteers", "/teams", "/supplies"] },
  responder: { name: "Field Unit", tagline: "Your assignments, on the move", accent: "#10b981", accentSoft: "rgba(16,185,129,.14)", home: "/responder",
    main: ["/responder", "/map", "/incidents", "/supplies"] },
  volunteer: { name: "Volunteer Hub", tagline: "Help your neighbours, safely", accent: "#f59e0b", accentSoft: "rgba(245,158,11,.14)", home: "/volunteer", main: ["/volunteer"] },
  admin: { name: "Admin Control", tagline: "People, verification and oversight", accent: "#8b5cf6", accentSoft: "rgba(139,92,246,.14)", home: "/admin",
    main: ["/admin", "/command-center", "/users", "/volunteers", "/analytics", "/activity", "/settings"] },
};
export const roleHome = (r: Role) => (r === "volunteer" ? "/volunteer" : ROLE_UI[r]?.home ?? "/command-center");

/** Applies a role's accent to the whole document (so dialogs and menus rendered in portals match too). */
export function applyRoleTheme(role: Role | null) {
  if (typeof document === "undefined") return;
  const root = document.documentElement; const ui = role ? ROLE_UI[role] : undefined;
  if (ui) { root.style.setProperty("--c-brand", ui.accent); root.dataset.role = role!; }
  else { root.style.removeProperty("--c-brand"); delete root.dataset.role; }
}

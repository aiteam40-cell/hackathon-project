import type { Role } from "./types";

/**
 * Each staff role gets its own identity so people instantly know which interface they're in:
 * its own accent colour, name, landing page and everyday menu.
 */
export interface RoleUI { name: string; tagline: string; accent: string; accentSoft: string; home: string; main: string[] }
export const ROLE_UI: Partial<Record<Role, RoleUI>> = {
  dispatcher: { name: "Dispatch Console", tagline: "Triage, assign and coordinate", accent: "#f45d0e", accentSoft: "rgba(244,93,14,.14)", home: "/command-center",
    main: ["/command-center", "/incidents", "/dispatch", "/map", "/volunteers", "/teams", "/supplies"] },
  responder: { name: "Field Unit", tagline: "Your assignments, on the move", accent: "#14b8a6", accentSoft: "rgba(20,184,166,.14)", home: "/responder",
    main: ["/responder", "/map", "/incidents", "/supplies"] },
  volunteer: { name: "Volunteer Hub", tagline: "Help your neighbours, safely", accent: "#eab308", accentSoft: "rgba(234,179,8,.14)", home: "/volunteer", main: ["/volunteer"] },
  admin: { name: "Admin Control", tagline: "People, verification and oversight", accent: "#d946ef", accentSoft: "rgba(217,70,239,.14)", home: "/admin",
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

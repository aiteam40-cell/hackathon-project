import { Ambulance, ShieldCheck, Package, LayoutDashboard, Map, List, Brain, Truck, UsersRound, HandHelping, BarChart3, History, Settings, UserCog } from "lucide-react";
import type { Role } from "@/lib/types";

import type { Key } from "@/lib/i18n";
export const NAV: { section: Key; items: { href: string; label: Key; icon: typeof Map; roles?: Role[] }[] }[] = [
  { section: "nav.overview", items: [{ href: "/command-center", label: "nav.commandCenter", icon: LayoutDashboard }, { href: "/responder", label: "nav.myUnit", icon: Ambulance, roles: ["responder"] }, { href: "/admin", label: "nav.admin", icon: ShieldCheck, roles: ["admin"] }, { href: "/map", label: "nav.liveMap", icon: Map }] },
  { section: "nav.operations", items: [
    { href: "/incidents", label: "nav.allIncidents", icon: List }, { href: "/ai", label: "nav.ai", icon: Brain }, { href: "/dispatch", label: "nav.dispatch", icon: Truck },
    { href: "/teams", label: "nav.teams", icon: UsersRound }, { href: "/volunteers", label: "nav.volunteers", icon: HandHelping }, { href: "/supplies", label: "nav.supplies", icon: Package } ] },
  { section: "nav.insights", items: [{ href: "/analytics", label: "nav.analytics", icon: BarChart3 }, { href: "/activity", label: "nav.activity", icon: History }] },
  { section: "nav.system", items: [{ href: "/settings", label: "nav.settings", icon: Settings }, { href: "/users", label: "nav.users", icon: UserCog, roles: ["admin"] }] },
];

/** Everyday destinations stay visible; the rest live under "More". */
export const MAIN = ["/command-center", "/responder", "/admin", "/incidents", "/volunteers", "/dispatch", "/teams", "/supplies"];

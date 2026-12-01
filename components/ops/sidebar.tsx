"use client";
import Link from "next/link";
import { LogoLink } from "@/components/LogoLink";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { ShieldCheck, ChevronDown } from "lucide-react";
import { motion } from "motion/react";
import { cn } from "@/lib/utils";
import { NAV, MAIN } from "./nav";
import { ROLE_UI, roleHome } from "@/lib/roles-ui";
import type { Role } from "@/lib/types";
import { useT } from "@/lib/i18n/provider";

export function Brand({ compact = false, role }: { compact?: boolean; role?: Role }) {
  const ui = role ? ROLE_UI[role] : undefined;
  return (
    <LogoLink href={role ? roleHome(role) : "/command-center"} className="flex items-center gap-2.5">
      <span className="grid h-9 w-9 place-items-center rounded-lg bg-brand shadow-[0_6px_20px_-8px_var(--c-brand)]"><ShieldCheck className="h-5 w-5 text-white" aria-hidden /></span>
      <span className="leading-tight"><span className="block text-[15px] font-bold tracking-wide">Sentinel</span>{!compact && <span className="block text-[10px] font-semibold uppercase tracking-[.14em] text-brand">{ui?.name ?? "Emergency Operations"}</span>}</span>
    </LogoLink>
  );
}

export function NavList({ role, onNavigate }: { role: Role; onNavigate?: () => void }) {
  const path = usePathname();
  const { t } = useT();
  const all = NAV.flatMap((g) => g.items).filter((i) => !i.roles || i.roles.includes(role));
  const order = ROLE_UI[role]?.main ?? MAIN;
  const main = order.map((h) => all.find((i) => i.href === h)).filter((x): x is (typeof all)[number] => Boolean(x));
  const more = all.filter((i) => !order.includes(i.href));
  const isActive = (href: string) => path === href || (href !== "/command-center" && path.startsWith(href));
  const [open, setOpen] = useState(false);
  const showMore = open || more.some((i) => isActive(i.href));
  const row = (i: (typeof all)[number]) => {
    const active = isActive(i.href);
    return (
      <li key={i.href}>
        <Link href={i.href} onClick={onNavigate} aria-current={active ? "page" : undefined}
          className={cn("relative flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors duration-200", active ? "text-fg" : "text-muted hover:bg-fg/5 hover:text-fg")}>
          {active && <motion.span layoutId="nav-active" className="absolute inset-0 rounded-lg border border-brand/30 bg-brand/12" transition={{ type: "spring", stiffness: 500, damping: 40 }} />}
          <i.icon className={cn("relative h-[18px] w-[18px]", active && "text-brand")} aria-hidden />
          <span className="relative">{t(i.label)}</span>
        </Link>
      </li>
    );
  };
  return (
    <nav aria-label="Primary" className="flex-1 overflow-y-auto px-3 py-4">
      <ul className="space-y-0.5">{main.map(row)}</ul>
      <button type="button" aria-expanded={showMore} onClick={() => setOpen(!showMore)} className="mt-4 flex w-full items-center justify-between rounded-lg px-3 py-2 text-xs font-semibold uppercase tracking-[.12em] text-muted/80 transition hover:text-fg">
        {t("nav.more")}<ChevronDown className={cn("h-4 w-4 transition-transform duration-200", showMore && "rotate-180")} aria-hidden />
      </button>
      {showMore && <ul className="anim-menu mt-1 space-y-0.5">{more.map(row)}</ul>}
    </nav>
  );
}

export function Sidebar({ role }: { role: Role }) {
  const { t } = useT();
  return (
    <aside className="fixed inset-y-0 left-0 z-30 hidden w-[250px] flex-col border-r border-line bg-bg2 lg:flex">
      <div className="px-5 py-5"><Brand role={role} /></div>
      {ROLE_UI[role] && <div className="mx-3 mb-1 rounded-xl border border-brand/25 bg-brand/10 px-3 py-2.5"><p className="text-[11px] font-semibold uppercase tracking-wider text-brand">{ROLE_UI[role]!.name}</p><p className="text-[11px] text-muted">{ROLE_UI[role]!.tagline}</p></div>}
      <NavList role={role} />
      <div className="border-t border-line p-4 text-[11px] leading-relaxed text-muted"><span className="font-mono text-warn">{t("nav.demoTitle")}</span><br />{t("nav.demoNote")}</div>
    </aside>
  );
}

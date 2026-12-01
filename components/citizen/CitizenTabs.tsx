"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bot, BookOpen, Home, Search, Siren } from "lucide-react";
import { useT } from "@/lib/i18n/provider";
import { cn } from "@/lib/utils";

const SHOW = ["/user", "/assistant", "/track", "/help", "/report/confirmation"];

/** Phone-style bottom tab bar for the citizen app (hidden on larger screens and on pages with their own action bar). */
export function CitizenTabs() {
  const path = usePathname();
  const { t } = useT();
  if (!SHOW.some((p) => path === p) ) return null;
  const tabs = [
    { href: "/user", icon: Home, label: t("tab.home") },
    { href: "/assistant", icon: Bot, label: t("tab.assistant") },
    { href: "/report", icon: Siren, label: t("nav.report"), primary: true },
    { href: "/track", icon: Search, label: t("tab.track") },
    { href: "/help", icon: BookOpen, label: t("tab.help") },
  ];
  return (
    <>
      <div aria-hidden className="h-20 sm:hidden" />
      <nav aria-label="Citizen" style={{ paddingBottom: "var(--host-badge, 0px)" }} className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-line bg-bg/95 backdrop-blur-md sm:hidden">
        {tabs.map((tb) => {
          const on = path === tb.href;
          return tb.primary ? (
            <Link key={tb.href} href={tb.href} aria-label={tb.label} className="flex flex-col items-center justify-center">
              <span className="-mt-6 grid h-14 w-14 place-items-center rounded-full bg-crit text-white shadow-[0_10px_24px_-8px_rgba(255,59,92,.9)] ring-4 ring-bg active:scale-95"><tb.icon className="h-6 w-6" /></span>
              <span className="mt-0.5 text-[10px] font-medium text-crit">{tb.label}</span>
            </Link>
          ) : (
            <Link key={tb.href} href={tb.href} aria-current={on ? "page" : undefined} className={cn("flex min-h-16 flex-col items-center justify-center gap-1 text-[10px] font-medium", on ? "text-brand" : "text-muted")}>
              <tb.icon className="h-5 w-5" />{tb.label}</Link>
          );
        })}
      </nav>
    </>
  );
}

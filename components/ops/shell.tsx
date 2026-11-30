"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { applyRoleTheme } from "@/lib/roles-ui";
import { AnimatePresence, motion, MotionConfig } from "motion/react";
import { LayoutDashboard, Map, List, Truck, Menu, X } from "lucide-react";
import { OpsProvider } from "@/lib/client/ops";
import { Sidebar, NavList, Brand } from "./sidebar";
import { Topbar } from "./topbar";
import { CommandAssistant } from "./CommandAssistant";
import { cn } from "@/lib/utils";
import { useT } from "@/lib/i18n/provider";
import type { Key } from "@/lib/i18n";
import type { SessionUser } from "@/lib/types";

const BOTTOM: { href: string; label: Key; icon: typeof Map }[] = [
  { href: "/command-center", label: "m.command", icon: LayoutDashboard }, { href: "/map", label: "m.map", icon: Map },
  { href: "/incidents", label: "m.incidents", icon: List }, { href: "/dispatch", label: "m.dispatch", icon: Truck },
];

export function Shell({ user, children }: { user: SessionUser; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  useEffect(() => { applyRoleTheme(user.role); return () => applyRoleTheme(null); }, [user.role]);
  const path = usePathname();
  const { t } = useT();
  return (
    <MotionConfig reducedMotion="user">
      <OpsProvider user={user}>
        <a href="#main" className="sr-only z-[60] rounded-md bg-brand px-3 py-2 text-white focus:not-sr-only focus:fixed focus:left-3 focus:top-3">Skip to main content</a>
        <Sidebar role={user.role} />
        <div className="lg:pl-[250px]">
          <Topbar onMenu={() => setOpen(true)} />
          <AnimatePresence mode="wait" initial={false}>
            <motion.main id="main" tabIndex={-1} key={path} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.22, ease: "easeOut" }} className="mx-auto w-full max-w-[1600px] px-4 pb-28 pt-6 lg:px-8 lg:pb-10">
              {children}
            </motion.main>
          </AnimatePresence>
        </div>
        <CommandAssistant />
        <nav aria-label="Mobile" style={{ paddingBottom: "var(--host-badge, 0px)" }} className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-line bg-bg2/95 backdrop-blur lg:hidden">
          {BOTTOM.map((b) => (
            <Link key={b.href} href={b.href} className={cn("flex min-h-14 flex-col items-center justify-center gap-0.5 text-[10px]", path.startsWith(b.href) ? "text-brand" : "text-muted")}><b.icon className="h-5 w-5" aria-hidden />{t(b.label)}</Link>
          ))}
          <button onClick={() => setOpen(true)} className="flex min-h-14 flex-col items-center justify-center gap-0.5 text-[10px] text-muted"><Menu className="h-5 w-5" aria-hidden />{t("m.more")}</button>
        </nav>
        <AnimatePresence>
          {open && (
            <>
              <motion.div className="fixed inset-0 z-40 bg-black/60 lg:hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setOpen(false)} />
              <motion.aside className="fixed inset-y-0 left-0 z-50 flex w-[280px] max-w-[85vw] flex-col border-r border-line bg-bg2 lg:hidden" initial={{ x: -300 }} animate={{ x: 0 }} exit={{ x: -300 }} transition={{ type: "spring", stiffness: 420, damping: 40 }}>
                <div className="flex items-center justify-between px-5 py-5"><Brand role={user.role} /><button onClick={() => setOpen(false)} aria-label="Close navigation" className="grid h-9 w-9 place-items-center rounded-lg text-muted hover:bg-fg/5"><X className="h-5 w-5" /></button></div>
                <NavList role={user.role} onNavigate={() => setOpen(false)} />
              </motion.aside>
            </>
          )}
        </AnimatePresence>
      </OpsProvider>
    </MotionConfig>
  );
}

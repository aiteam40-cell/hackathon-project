"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { Bell, Menu, Search, Siren, MapPin, LogOut, Wifi, WifiOff, Check, ShieldCheck } from "lucide-react";
import { Dropdown, DropdownTrigger, DropdownContent, DropdownItem, DropdownSeparator } from "@/components/ui/dropdown";
import { Button } from "@/components/ui/button";
import { PriorityBadge } from "@/components/ui/badge";
import { useOps, type Connection } from "@/lib/client/ops";
import { api, act } from "@/lib/client/api";
import { ROLES, BENGALURU, urgencyOf } from "@/lib/constants";
import { timeAgo } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useT } from "@/lib/i18n/provider";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { ThemeToggle } from "@/components/ThemeToggle";
import { A11yMenu } from "@/components/A11yMenu";
import { Brand } from "@/components/ops/sidebar";
import { askAI } from "@/components/ops/CommandAssistant";
import { Sparkles } from "lucide-react";
import type { Key } from "@/lib/i18n";

const CONN: Record<Connection, { label: Key; dot: string }> = {
  live: { label: "conn.live", dot: "bg-ok" }, connecting: { label: "conn.connecting", dot: "bg-warn" }, reconnecting: { label: "conn.reconnecting", dot: "bg-warn" },
  polling: { label: "conn.polling", dot: "bg-brand" }, offline: { label: "conn.offline", dot: "bg-crit" },
};

export function ConnectionPill() {
  const { connection, stale } = useOps();
  const { t } = useT();
  const c = CONN[connection];
  return (
    <span className="inline-flex items-center gap-2 rounded-full border border-line bg-bg2 px-3 py-1.5 text-xs" role="status" aria-live="polite" title={stale ? "Data may be stale" : undefined}>
      {connection === "live" ? <Wifi className="h-3.5 w-3.5 text-ok" aria-hidden /> : <WifiOff className="h-3.5 w-3.5 text-muted" aria-hidden />}
      <span className={cn("h-1.5 w-1.5 rounded-full", c.dot, connection === "live" && "animate-pulse")} />
      <span className="hidden sm:inline">{t(c.label)}{stale && " · stale"}</span>
    </span>
  );
}

function SearchBox() {
  const { state } = useOps();
  const { t } = useT();
  const router = useRouter();
  const [q, setQ] = useState(""); const [focus, setFocus] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => { // "/" jumps to search from anywhere (not while typing)
    const k = (e: KeyboardEvent) => { const el = e.target as HTMLElement; if (e.key === "/" && !/INPUT|TEXTAREA|SELECT/.test(el.tagName) && !el.isContentEditable) { e.preventDefault(); input.current?.focus(); } };
    window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k);
  }, []);
  const results = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s || !state) return [];
    return state.incidents.filter((i) => i.status !== "merged" && (i.ref.toLowerCase().includes(s) || i.locality.toLowerCase().includes(s) || i.description.toLowerCase().includes(s))).slice(0, 5);
  }, [q, state]);
  return (
    <div className="relative hidden max-w-sm flex-1 md:block">
      <form onSubmit={(e) => { e.preventDefault(); if (q.trim()) { router.push(`/incidents?q=${encodeURIComponent(q.trim())}`); setFocus(false); } }}>
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden />
        <input ref={input} value={q} onChange={(e) => setQ(e.target.value)} onFocus={() => setFocus(true)} onBlur={() => setTimeout(() => setFocus(false), 150)} placeholder={t("top.search")} aria-label={t("top.search")}
          className="h-10 w-full rounded-lg border border-line bg-bg2 pl-9 pr-9 text-sm placeholder:text-muted/70 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/30" />
        <kbd className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 rounded border border-line px-1.5 font-mono text-[10px] text-muted" aria-hidden>/</kbd>
      </form>
      {focus && q.trim() && (
        <div className="anim-menu absolute left-0 right-0 top-12 z-40 overflow-hidden rounded-xl border border-line bg-elev shadow-2xl">
          {results.length === 0 ? <p className="p-3 text-xs text-muted">No matching incidents</p> : results.map((i) => (
            <Link key={i.id} href={`/incidents/${i.ref}`} onClick={() => setQ("")} className="flex items-center justify-between gap-2 px-3 py-2 text-sm hover:bg-fg/5">
              <span className="min-w-0"><span className="font-mono text-xs text-muted">{i.ref}</span> <span className="truncate">{i.locality}</span></span><PriorityBadge priority={i.priority} urgency={urgencyOf(i)} />
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

function Notifications() {
  const { state, unread, user, refresh } = useOps();
  const { t } = useT();
  const router = useRouter();
  const items = [...(state?.notifications ?? [])].reverse().slice(0, 12);
  return (
    <Dropdown>
      <DropdownTrigger asChild>
        <button className="relative grid h-10 w-10 place-items-center rounded-lg border border-line bg-bg2 text-muted transition hover:text-fg" aria-label={`Notifications, ${unread} unread`}>
          <Bell className="h-4 w-4" aria-hidden />
          {unread > 0 && <span key={unread} className="anim-badge absolute -right-1 -top-1 grid h-4 min-w-4 place-items-center rounded-full bg-crit px-1 font-mono text-[10px] font-bold text-white">{unread > 9 ? "9+" : unread}</span>}
        </button>
      </DropdownTrigger>
      <DropdownContent className="w-[min(360px,calc(100vw-32px))] p-0">
        <div className="flex items-center justify-between border-b border-line px-3 py-2.5"><span className="text-sm font-semibold">{t("top.notifications")}</span>
          <button className="flex items-center gap-1 text-xs text-brand disabled:opacity-40" disabled={!unread} onClick={async () => { await act(() => api("/api/notifications/read", { body: { ids: "all" } })); void refresh(); }}><Check className="h-3 w-3" />{t("top.markRead")}</button></div>
        <div className="max-h-96 overflow-y-auto">
          {items.length === 0 && <p className="p-6 text-center text-xs text-muted">{t("top.noNotifs")}</p>}
          {items.map((n) => {
            const isUnread = !n.readBy.includes(user.id);
            return (
              <DropdownItem key={n.id} className="items-start gap-3 rounded-none px-3 py-2.5" onSelect={async () => { if (isUnread) await api("/api/notifications/read", { body: { ids: [n.id] } }).catch(() => {}); if (n.incidentId) { const ref = state?.incidents.find((i) => i.id === n.incidentId)?.ref; if (ref) router.push(`/incidents/${ref}`); } }}>
                <span className={cn("mt-1.5 h-2 w-2 shrink-0 rounded-full", n.level === "critical" ? "bg-crit" : n.level === "warning" ? "bg-warn" : n.level === "success" ? "bg-ok" : "bg-brand", !isUnread && "opacity-30")} />
                <span className="min-w-0 flex-1"><span className={cn("block text-[13px]", isUnread ? "font-semibold" : "text-muted")}>{n.title}</span><span className="block text-xs text-muted">{n.body}</span><span className="mt-0.5 block font-mono text-[10px] text-muted/70">{timeAgo(n.createdAt)}</span></span>
              </DropdownItem>
            );
          })}
        </div>
      </DropdownContent>
    </Dropdown>
  );
}

export function Topbar({ onMenu }: { onMenu: () => void }) {
  const { user } = useOps();
  const { t } = useT();
  const router = useRouter();
  return (
    <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-line bg-bg/85 px-4 backdrop-blur-md lg:px-8">
      <button className="grid h-10 w-10 shrink-0 place-items-center rounded-lg border border-line text-muted lg:hidden" onClick={onMenu} aria-label="Open navigation"><Menu className="h-5 w-5" /></button>
      <div className="shrink-0 lg:hidden"><Brand compact /></div>
      <SearchBox />
      <button onClick={() => askAI()} className="flex h-10 shrink-0 items-center gap-1.5 rounded-lg bg-gradient-to-br from-brand to-[#e11d74] px-3 text-sm font-semibold text-white shadow-[0_8px_20px_-10px_rgba(244,93,14,.55)] active:scale-95" aria-label="Ask AI (Ctrl+K)"><Sparkles className="h-4 w-4" /><span className="hidden md:inline">Ask AI</span></button>
      <div className="ml-auto flex items-center gap-2">
        <span className="hidden items-center gap-1.5 rounded-full border border-line bg-bg2 px-3 py-1.5 text-xs text-muted xl:inline-flex"><MapPin className="h-3.5 w-3.5 text-brand" aria-hidden />{BENGALURU.name}</span>
        <ConnectionPill />
        <LanguageSwitcher /><span className="hidden sm:contents"><A11yMenu /></span><ThemeToggle />
        <Button size="sm" variant="danger" onClick={() => router.push("/report")} className="h-10" aria-label="Report an emergency"><Siren className="h-4 w-4" /><span className="hidden sm:inline">{t("nav.report")}</span></Button>
        <Notifications />
        <Dropdown>
          <DropdownTrigger asChild>
            <button className="flex h-10 items-center gap-2.5 rounded-lg border border-line bg-bg2 pl-1.5 pr-3 transition hover:bg-elev" aria-label="Account menu">
              <span className="grid h-7 w-7 place-items-center rounded-md bg-brand/20 text-xs font-bold text-brand">{user.name.split(" ").map((p) => p[0]).join("").slice(0, 2)}</span>
              <span className="hidden text-left leading-tight sm:block"><span className="block text-xs font-medium">{user.name}</span><span className="block text-[10px] text-muted">{ROLES[user.role].label}</span></span>
            </button>
          </DropdownTrigger>
          <DropdownContent>
            <div className="px-2.5 py-2"><p className="text-sm font-medium">{user.name}</p><p className="flex items-center gap-1 text-xs text-muted"><ShieldCheck className="h-3 w-3" />{ROLES[user.role].label}</p></div>
            <DropdownSeparator />
            <DropdownItem onSelect={async () => { await api("/api/auth/logout", { method: "POST", body: {} }); router.push("/login"); router.refresh(); }}><LogOut className="h-4 w-4" />{t("top.signOut")}</DropdownItem>
          </DropdownContent>
        </Dropdown>
      </div>
    </header>
  );
}

"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { api } from "./api";
import type { Incident, OpsState, SessionUser } from "../types";

export type Connection = "connecting" | "live" | "reconnecting" | "polling" | "offline";

interface Ctx {
  state: OpsState | null;
  user: SessionUser;
  loading: boolean;
  error: string | null;
  connection: Connection;
  lastSync: number;
  stale: boolean;
  refresh: () => Promise<void>;
  highlight: Set<string>;
  incident: (idOrRef: string) => Incident | undefined;
  isDispatcher: boolean;
  isAdmin: boolean;
  unread: number;
}

const OpsContext = createContext<Ctx | null>(null);
export const useOps = () => { const c = useContext(OpsContext); if (!c) throw new Error("useOps outside provider"); return c; };

export function OpsProvider({ user, children }: { user: SessionUser; children: React.ReactNode }) {
  const [state, setState] = useState<OpsState | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [connection, setConnection] = useState<Connection>("connecting");
  const [lastSync, setLastSync] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  const [highlight, setHighlight] = useState<Set<string>>(new Set());
  const seen = useRef<Set<string> | null>(null);
  const lastVersion = useRef(0);
  const inflight = useRef(false);
  const queued = useRef(false);

  const refresh = useCallback(async () => {
    if (inflight.current) { queued.current = true; return; }
    inflight.current = true;
    try {
      const s = await api<OpsState>("/api/state");
      if (s.version < lastVersion.current) return; // stale/duplicate response
      lastVersion.current = s.version;
      if (seen.current) {
        const fresh = s.incidents.filter((i) => !seen.current!.has(i.id));
        for (const i of fresh) {
          if (i.priority === "P0") toast.error(`Critical incident ${i.ref}`, { description: `${i.locality} · ${i.aiSummary.slice(0, 80)}` });
          else toast.info(`New incident ${i.ref}`, { description: i.locality });
        }
        if (fresh.length) {
          setHighlight((h) => new Set([...h, ...fresh.map((f) => f.id)]));
          setTimeout(() => setHighlight((h) => { const n = new Set(h); fresh.forEach((f) => n.delete(f.id)); return n; }), 4000);
        }
      }
      seen.current = new Set(s.incidents.map((i) => i.id));
      setState(s); setError(null); setLastSync(Date.now());
    } catch (e) {
      setError((e as Error).message);
    } finally {
      inflight.current = false;
      if (queued.current) { queued.current = false; void refresh(); }
    }
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 5000); return () => clearInterval(t); }, []);

  // Realtime: SSE with automatic reconnection; polling fallback if the stream keeps failing.
  useEffect(() => {
    let es: EventSource | null = null; let fails = 0; let poll: ReturnType<typeof setInterval> | null = null; let closed = false;
    const startPoll = () => { if (!poll) poll = setInterval(() => void refresh(), 8000); };
    const stopPoll = () => { if (poll) { clearInterval(poll); poll = null; } };
    const connect = () => {
      if (closed) return;
      es = new EventSource("/api/stream");
      es.addEventListener("hello", () => { fails = 0; setConnection("live"); stopPoll(); void refresh(); });
      es.addEventListener("change", () => void refresh());
      es.onerror = () => {
        fails++;
        es?.close();
        if (typeof navigator !== "undefined" && !navigator.onLine) setConnection("offline");
        else setConnection(fails >= 3 ? "polling" : "reconnecting");
        if (fails >= 3) startPoll();
        setTimeout(connect, Math.min(15000, 1000 * 2 ** fails));
      };
    };
    connect();
    const off = () => setConnection("offline"); const on = () => { fails = 0; void refresh(); };
    window.addEventListener("offline", off); window.addEventListener("online", on);
    return () => { closed = true; es?.close(); stopPoll(); window.removeEventListener("offline", off); window.removeEventListener("online", on); };
  }, [refresh]);

  const value = useMemo<Ctx>(() => ({
    state, user, loading: !state && !error, error, connection, lastSync, stale: lastSync > 0 && now - lastSync > 30000 && connection !== "live",
    refresh, highlight, incident: (x) => state?.incidents.find((i) => i.id === x || i.ref === x),
    isDispatcher: user.role === "dispatcher" || user.role === "admin", isAdmin: user.role === "admin",
    unread: state?.notifications.filter((n) => !n.readBy.includes(user.id)).length ?? 0,
  }), [state, user, error, connection, lastSync, now, refresh, highlight]);

  return <OpsContext.Provider value={value}>{children}</OpsContext.Provider>;
}

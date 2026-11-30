"use client";
import { useEffect, useState } from "react";

export interface PublicStatus { active: number; volunteers: number; avgResponseMin: number | null; resolvedToday: number; alerts: { ref: string; category: string; label: string; areaName: string; advisory?: string; reports: number; since: string; guide?: string }[] }

/** Polls the aggregate public status (no personal data). Shared by the home page strip and area alerts. */
export function usePublicStatus(everyMs = 20000) {
  const [s, setS] = useState<PublicStatus | null>(null);
  useEffect(() => {
    let alive = true;
    const load = () => fetch("/api/public/status").then((r) => (r.ok ? r.json() : null)).then((d) => { if (alive && d) setS(d); }).catch(() => {});
    void load(); const t = setInterval(load, everyMs);
    return () => { alive = false; clearInterval(t); };
  }, [everyMs]);
  return s;
}

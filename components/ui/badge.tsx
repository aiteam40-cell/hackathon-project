"use client";
import { cn } from "@/lib/utils";
import { useT } from "@/lib/i18n/provider";
import { INCIDENT_STATUSES, CATEGORIES } from "@/lib/constants";
import { Icon } from "@/lib/icons";
import type { Category, IncidentStatus, Priority } from "@/lib/types";

const TONES = {
  blue: "bg-brand/10 text-brand border-brand/25",
  amber: "bg-warn/12 text-warn border-warn/30",
  green: "bg-ok/12 text-ok border-ok/30",
  red: "bg-crit/10 text-crit border-crit/25",
  neutral: "bg-fg/5 text-muted border-line",
  violet: "bg-[#8b6cf0]/12 text-[#6a4fd6] border-[#8b6cf0]/30 dark:text-[#c4b0ff]",
};
export type Tone = keyof typeof TONES;

export function Badge({ tone = "neutral", className, children }: { tone?: Tone; className?: string; children: React.ReactNode }) {
  return <span className={cn("inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium transition-colors duration-200", TONES[tone], className)}>{children}</span>;
}

/** Shows the PRD's 1–10 urgency score when given (e.g. "9/10 Critical"); falls back to the priority band. */
export function PriorityBadge({ priority, urgency, className }: { priority: Priority; urgency?: number; className?: string }) {
  const { t } = useT();
  const tone: Tone = priority === "P0" ? "red" : priority === "P1" ? "amber" : priority === "P2" ? "blue" : "green";
  return <Badge tone={tone} className={cn("font-mono", className)}>{urgency !== undefined ? `${urgency}/10` : priority}<span className="font-sans opacity-80">{t(`pri.${priority}` as const)}</span></Badge>;
}
export function StatusBadge({ status }: { status: IncidentStatus }) {
  const { t } = useT();
  return <Badge tone={INCIDENT_STATUSES[status].tone}>{t(`status.${status}` as const)}</Badge>;
}
export function CategoryChip({ category, label = true }: { category: Category; label?: boolean }) {
  const { t } = useT();
  const c = CATEGORIES[category];
  return (
    <span className="inline-flex items-center gap-1.5 text-xs text-fg/90">
      <span className="grid h-6 w-6 place-items-center rounded-md" style={{ background: `${c.color}22`, color: c.color }}><Icon name={c.icon} className="h-3.5 w-3.5" aria-hidden /></span>
      {label && t(`cat.${category}` as const)}
    </span>
  );
}
export function VerificationBadge({ status }: { status: "unverified" | "verified" | "disputed" }) {
  const map = { verified: { tone: "green" as Tone, label: "Verified" }, unverified: { tone: "amber" as Tone, label: "Unverified" }, disputed: { tone: "red" as Tone, label: "Disputed" } }[status];
  return <Badge tone={map.tone}>{map.label}</Badge>;
}
export function DemoTag({ className }: { className?: string }) {
  return <span className={cn("rounded border border-warn/30 bg-warn/10 px-1.5 py-px font-mono text-[9px] font-semibold tracking-wider text-warn", className)}>DEMO DATA</span>;
}

"use client";
import { HardHat, ShieldAlert } from "lucide-react";
import { scanHazards } from "@/lib/ai/hazards";
import { cn } from "@/lib/utils";

/** AI Hazard Scanner output: scene hazards with the PPE and first precaution for each. */
export function HazardPanel({ text, compact = false }: { text: string; compact?: boolean }) {
  const hz = scanHazards(text);
  if (!hz.length) return compact ? null : <p className="flex items-center gap-2 text-xs text-muted"><ShieldAlert className="h-3.5 w-3.5" />AI Hazard Scanner: no specific scene hazards mentioned. Stay alert on arrival.</p>;
  return (
    <div className="space-y-2">
      <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-warn"><ShieldAlert className="h-3.5 w-3.5" />AI Hazard Scanner · {hz.length} hazard{hz.length > 1 ? "s" : ""}</p>
      <ul className={cn("grid gap-2", !compact && "sm:grid-cols-2")}>
        {hz.map((h) => (
          <li key={h.key} className={cn("rounded-xl border p-3 text-sm", h.severity === "high" ? "border-crit/30 bg-crit/5" : "border-warn/30 bg-warn/5")}>
            <p className={cn("font-semibold", h.severity === "high" ? "text-crit" : "text-warn")}>{h.label}</p>
            <p className="mt-0.5 text-xs text-muted">{h.advice}</p>
            <p className="mt-1.5 flex flex-wrap items-center gap-1 text-[11px]"><HardHat className="h-3.5 w-3.5 text-muted" />{h.ppe.map((p) => <span key={p} className="rounded-md bg-elev px-1.5 py-0.5">{p}</span>)}</p>
          </li>))}
      </ul>
    </div>
  );
}

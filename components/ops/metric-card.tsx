"use client";
import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";
import { useCountUp } from "@/lib/client/useCountUp";
import { cn } from "@/lib/utils";

export function MetricCard({ label, value, suffix, decimals = 0, icon: Icon, tone = "brand", trend, trendGood, hint, display }: {
  label: string; value: number; suffix?: string; decimals?: number; icon: React.ComponentType<{ className?: string }>; tone?: "brand" | "crit" | "ok" | "warn"; trend?: number; trendGood?: "up" | "down"; hint: string; display?: string;
}) {
  const v = useCountUp(isFinite(value) ? value : 0);
  const color = { brand: "text-brand bg-brand/12", crit: "text-crit bg-crit/12", ok: "text-ok bg-ok/12", warn: "text-warn bg-warn/12" }[tone];
  const good = trend === undefined || trend === 0 ? undefined : trendGood ? (trend > 0 ? trendGood === "up" : trendGood === "down") : undefined;
  return (
    <div data-intro="metric" className="rounded-xl border border-line bg-card p-4 transition duration-200 hover:-translate-y-1 hover:border-fg/15 hover:shadow-[0_12px_32px_-16px_rgba(0,0,0,.8)]">
      <div className="flex items-center justify-between"><span className="text-xs font-medium text-muted">{label}</span><span className={cn("grid h-8 w-8 place-items-center rounded-lg", color)}><Icon className="h-4 w-4" /></span></div>
      <div className="mt-3 flex items-end gap-2">
        <span className="font-mono text-3xl font-bold tabular-nums tracking-tight">{display ?? (isFinite(value) ? v.toFixed(decimals) : "—")}{suffix && isFinite(value) && <span className="ml-0.5 text-base font-medium text-muted">{suffix}</span>}</span>
        {trend !== undefined && isFinite(trend) && (
          <span className={cn("mb-1 inline-flex items-center gap-0.5 rounded px-1 font-mono text-[11px]", good === undefined ? "text-muted" : good ? "text-ok" : "text-crit")}>
            {trend > 0 ? <ArrowUpRight className="h-3 w-3" /> : trend < 0 ? <ArrowDownRight className="h-3 w-3" /> : <Minus className="h-3 w-3" />}{Math.abs(trend).toFixed(decimals ? 1 : 0)}
          </span>
        )}
      </div>
      <p className="mt-1 text-[11px] text-muted">{hint}</p>
    </div>
  );
}

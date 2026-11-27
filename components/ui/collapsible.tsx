"use client";
import { useState, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

/** Accessible disclosure: keeps secondary detail one click away instead of always on screen. */
export function Collapsible({ title, hint, defaultOpen = false, children, className }: { title: ReactNode; hint?: ReactNode; defaultOpen?: boolean; children: ReactNode; className?: string }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className={className}>
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="flex w-full items-center justify-between gap-3 rounded-lg px-1 py-2 text-left text-sm font-medium text-muted transition hover:text-fg">
        <span className="flex items-center gap-2">{title}{hint && <span className="text-xs font-normal text-muted/70">{hint}</span>}</span>
        <ChevronDown className={cn("h-4 w-4 shrink-0 transition-transform duration-200", open && "rotate-180")} aria-hidden />
      </button>
      {open && <div className="anim-menu pt-1">{children}</div>}
    </div>
  );
}

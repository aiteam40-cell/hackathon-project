import * as React from "react";
import { cn } from "@/lib/utils";

const base = "w-full rounded-lg border border-line bg-bg2 px-3 text-sm text-fg placeholder:text-muted/70 transition-colors duration-200 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/30 disabled:opacity-50";

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(({ className, ...p }, ref) => <input ref={ref} className={cn(base, "h-10", className)} {...p} />);
Input.displayName = "Input";
export const Textarea = React.forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement>>(({ className, ...p }, ref) => <textarea ref={ref} className={cn(base, "min-h-24 py-2", className)} {...p} />);
Textarea.displayName = "Textarea";
export const Select = React.forwardRef<HTMLSelectElement, React.SelectHTMLAttributes<HTMLSelectElement>>(({ className, ...p }, ref) => <select ref={ref} className={cn(base, "h-10 appearance-none bg-[length:16px] bg-[right_.6rem_center] bg-no-repeat pr-8", className)} style={{ backgroundImage: "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%2391A0B8' stroke-width='2'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E\")" }} {...p} />);
Select.displayName = "Select";

export function Field({ label, error, hint, children, className }: { label: string; error?: string; hint?: string; children: React.ReactNode; className?: string }) {
  return (
    <label className={cn("block", className)}>
      <span className="mb-1.5 block text-xs font-medium text-muted">{label}</span>
      {children}
      {hint && !error && <span className="mt-1 block text-[11px] text-muted/80">{hint}</span>}
      {error && <span role="alert" className="mt-1 block text-[11px] text-crit">{error}</span>}
    </label>
  );
}

export function Segmented<T extends string>({ value, onChange, options, className }: { value: T; onChange: (v: T) => void; options: { value: T; label: string; count?: number }[]; className?: string }) {
  return (
    <div role="tablist" className={cn("inline-flex max-w-full overflow-x-auto rounded-lg border border-line bg-bg2 p-0.5", className)}>
      {options.map((o) => (
        <button key={o.value} role="tab" aria-selected={value === o.value} onClick={() => onChange(o.value)}
          className={cn("whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium transition-colors duration-200", value === o.value ? "bg-elev text-fg shadow" : "text-muted hover:text-fg")}>
          {o.label}{o.count !== undefined && <span className="ml-1.5 font-mono text-[10px] opacity-70">{o.count}</span>}
        </button>
      ))}
    </div>
  );
}

"use client";
import * as D from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

export function Dialog({ open, onOpenChange, title, description, children, className }: { open: boolean; onOpenChange: (o: boolean) => void; title: string; description?: string; children: React.ReactNode; className?: string }) {
  return (
    <D.Root open={open} onOpenChange={onOpenChange}>
      <D.Portal>
        <D.Overlay className="anim-overlay fixed inset-0 z-50 bg-black/60 backdrop-blur-[2px]" />
        <D.Content className={cn("anim-pop fixed left-1/2 top-1/2 z-50 max-h-[90vh] w-[calc(100vw-32px)] max-w-lg overflow-y-auto rounded-xl border border-line bg-card p-5 shadow-2xl focus:outline-none", className)}>
          <div className="mb-4 flex items-start justify-between gap-4">
            <div><D.Title className="text-base font-semibold">{title}</D.Title>{description ? <D.Description className="mt-1 text-xs text-muted">{description}</D.Description> : <D.Description className="sr-only">{title}</D.Description>}</div>
            <D.Close className="rounded-md p-1.5 text-muted transition hover:bg-fg/5 hover:text-fg" aria-label="Close"><X className="h-4 w-4" /></D.Close>
          </div>
          {children}
        </D.Content>
      </D.Portal>
    </D.Root>
  );
}

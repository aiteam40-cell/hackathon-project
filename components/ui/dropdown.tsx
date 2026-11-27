"use client";
import * as M from "@radix-ui/react-dropdown-menu";
import { cn } from "@/lib/utils";

export const Dropdown = M.Root;
export const DropdownTrigger = M.Trigger;
export function DropdownContent({ className, ...p }: React.ComponentProps<typeof M.Content>) {
  return <M.Portal><M.Content align="end" sideOffset={8} className={cn("anim-menu z-50 min-w-48 rounded-xl border border-line bg-elev p-1.5 shadow-2xl", className)} {...p} /></M.Portal>;
}
export function DropdownItem({ className, ...p }: React.ComponentProps<typeof M.Item>) {
  return <M.Item className={cn("flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-sm text-fg outline-none transition-colors data-[highlighted]:bg-fg/8", className)} {...p} />;
}
export const DropdownSeparator = () => <M.Separator className="my-1 h-px bg-line" />;

"use client";
import * as M from "@radix-ui/react-dropdown-menu";
import { Accessibility, Check } from "lucide-react";
import { useA11y } from "@/lib/a11y";
import { useT } from "@/lib/i18n/provider";
import type { TextSize } from "@/lib/a11y-const";
import { cn } from "@/lib/utils";

/** Text size, contrast and motion — available on every screen, remembered on this device. */
export function A11yMenu() {
  const { prefs, update } = useA11y();
  const { t } = useT();
  const sizes: [TextSize, string][] = [["md", "A"], ["lg", "A+"], ["xl", "A++"]];
  const Toggle = ({ on, onClick, label }: { on: boolean; onClick: () => void; label: string }) => (
    <button role="switch" aria-checked={on} onClick={onClick} className="flex w-full items-center justify-between gap-3 rounded-lg px-2.5 py-2.5 text-sm text-fg transition hover:bg-fg/8">
      {label}
      <span className={cn("relative h-5 w-9 shrink-0 rounded-full transition-colors", on ? "bg-brand" : "bg-fg/20")}><span className={cn("absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all", on ? "left-[18px]" : "left-0.5")} /></span>
    </button>
  );
  return (
    <M.Root>
      <M.Trigger asChild>
        <button aria-label={t("a11y.title")} title={t("a11y.title")} className="grid h-10 w-10 place-items-center rounded-lg border border-line bg-bg2 text-muted transition hover:text-fg active:scale-[.94]">
          <Accessibility className="h-4 w-4" aria-hidden />
        </button>
      </M.Trigger>
      <M.Portal>
        <M.Content align="end" sideOffset={8} className="anim-menu z-50 w-64 rounded-xl border border-line bg-elev p-2 shadow-2xl">
          <p className="px-2.5 pb-1 pt-1 text-xs font-semibold uppercase tracking-wider text-muted">{t("a11y.title")}</p>
          <div className="px-2.5 py-2">
            <p className="mb-1.5 text-sm">{t("a11y.text")}</p>
            <div role="radiogroup" aria-label={t("a11y.text")} className="grid grid-cols-3 gap-1 rounded-lg bg-bg2 p-1">
              {sizes.map(([v, l], i) => (
                <button key={v} role="radio" aria-checked={prefs.text === v} onClick={() => update({ text: v })}
                  className={cn("flex items-center justify-center gap-1 rounded-md py-1.5 font-semibold transition", prefs.text === v ? "bg-card text-fg shadow-sm" : "text-muted hover:text-fg")} style={{ fontSize: 13 + i * 3 }}>
                  {prefs.text === v && <Check className="h-3 w-3" aria-hidden />}{l}</button>))}
            </div>
          </div>
          <Toggle on={prefs.contrast} onClick={() => update({ contrast: !prefs.contrast })} label={t("a11y.contrast")} />
          <Toggle on={prefs.motion} onClick={() => update({ motion: !prefs.motion })} label={t("a11y.motion")} />
        </M.Content>
      </M.Portal>
    </M.Root>
  );
}

"use client";
import { Moon, Sun } from "lucide-react";
import { useTheme } from "@/lib/theme";
import { useT } from "@/lib/i18n/provider";

export function ThemeToggle() {
  const { theme, setTheme } = useTheme();
  const { t } = useT();
  const next = theme === "light" ? "dark" : "light";
  return (
    <button onClick={() => setTheme(next)} aria-label={t(next === "dark" ? "theme.dark" : "theme.light")} title={t(next === "dark" ? "theme.dark" : "theme.light")}
      className="grid h-10 w-10 place-items-center rounded-lg border border-line bg-bg2 text-muted transition hover:text-fg active:scale-[.94]">
      {theme === "light" ? <Moon className="h-4 w-4" aria-hidden /> : <Sun className="h-4 w-4" aria-hidden />}
    </button>
  );
}

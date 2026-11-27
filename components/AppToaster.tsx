"use client";
import { Toaster } from "sonner";
import { useTheme } from "@/lib/theme";

export function AppToaster() {
  const { theme } = useTheme();
  return <Toaster theme={theme} position="top-right" toastOptions={{ style: { background: "var(--c-card)", border: "1px solid var(--c-line)", color: "var(--c-fg)", boxShadow: "var(--shadow-card)" } }} />;
}

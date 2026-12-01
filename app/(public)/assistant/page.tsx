"use client";
import { Bot } from "lucide-react";
import { CitizenAssistant } from "@/components/citizen/Assistant";
import { useT } from "@/lib/i18n/provider";

export default function AssistantPage() {
  const { t } = useT();
  return (
    <main className="mx-auto flex h-[calc(100dvh-9rem-var(--host-badge,0px))] max-w-xl flex-col px-3 pt-3 sm:h-[calc(100dvh-4rem)]">
      <div className="flex items-center gap-3 px-1">
        <span className="grid h-10 w-10 place-items-center rounded-2xl bg-gradient-to-br from-brand to-[#2f6bff] text-white"><Bot className="h-5 w-5" /></span>
        <div><h1 className="text-lg font-bold leading-tight">{t("ca.title")}</h1><p className="text-xs text-muted">{t("ca.sub")}</p></div>
      </div>
      <CitizenAssistant />
    </main>
  );
}

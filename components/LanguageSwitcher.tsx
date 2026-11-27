"use client";
import { Check, Languages } from "lucide-react";
import { Dropdown, DropdownTrigger, DropdownContent, DropdownItem } from "@/components/ui/dropdown";
import { useT } from "@/lib/i18n/provider";
import { LANGS } from "@/lib/i18n";

export function LanguageSwitcher({ compact }: { compact?: boolean }) {
  const { lang, setLang, t } = useT();
  const cur = LANGS.find((l) => l.code === lang)!;
  return (
    <Dropdown>
      <DropdownTrigger asChild>
        <button className="flex h-10 items-center gap-2 rounded-lg border border-line bg-bg2 px-3 text-sm text-muted transition hover:text-fg" aria-label={t("lang.label")}>
          <Languages className="h-4 w-4" aria-hidden />{!compact && <span className="hidden sm:inline">{cur.label}</span>}
        </button>
      </DropdownTrigger>
      <DropdownContent className="min-w-44">
        {LANGS.map((l) => (
          <DropdownItem key={l.code} onSelect={() => setLang(l.code)} className="justify-between">
            <span>{l.label} <span className="text-xs text-muted">{l.english}</span></span>{l.code === lang && <Check className="h-4 w-4 text-brand" />}
          </DropdownItem>
        ))}
      </DropdownContent>
    </Dropdown>
  );
}

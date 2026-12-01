"use client";
import Link from "next/link";
import { LogoLink } from "@/components/LogoLink";
import { ShieldCheck } from "lucide-react";
import { useT } from "@/lib/i18n/provider";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { ThemeToggle } from "@/components/ThemeToggle";
import { A11yMenu } from "@/components/A11yMenu";

export function PublicHeader() {
  const { t } = useT();
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-bg/75 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-2 px-4">
        <LogoLink href="/" className="flex items-center gap-2.5">
          <span className="grid h-9 w-9 place-items-center rounded-lg bg-gradient-to-br from-brand to-[#2358c9] shadow-[0_6px_20px_-6px_rgba(10,162,194,.8)]"><ShieldCheck className="h-5 w-5 text-white" aria-hidden /></span>
          <span className="text-[15px] font-bold tracking-wide">Sentinel</span>
        </LogoLink>
        <nav className="flex items-center gap-1 text-sm">
          <Link href="/help" className="hidden rounded-lg px-3 py-2 text-muted transition hover:bg-fg/5 hover:text-fg sm:block">{t("help.nav")}</Link>
          <Link href="/track" className="hidden rounded-lg px-3 py-2 text-muted transition hover:bg-fg/5 hover:text-fg md:block">{t("nav.track")}</Link>
          <LanguageSwitcher /><A11yMenu /><ThemeToggle />
          <Link href="/login" className="hidden rounded-lg border border-line px-3 py-2 transition hover:bg-fg/5 sm:block">{t("nav.staff")}</Link>
        </nav>
      </div>
    </header>
  );
}

export function EmergencyNotice() {
  const { t } = useT();
  const full = t("notice");
  const i = full.search(/[.।]\s/); // first sentence bold
  const first = i > 0 ? full.slice(0, i + 1) : full;
  return (
    <p className="rounded-lg border border-warn/30 bg-warn/10 px-3 py-2 text-xs leading-relaxed text-warn">
      <strong>{first}</strong>{i > 0 ? full.slice(i + 1) : ""}
    </p>
  );
}

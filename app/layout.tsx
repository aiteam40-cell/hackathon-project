import type { Metadata, Viewport } from "next";
import { cookies } from "next/headers";
import { Geist, Geist_Mono, Noto_Sans_Devanagari, Noto_Sans_Kannada, Noto_Sans_Tamil, Noto_Sans_Telugu } from "next/font/google";
import { AppToaster } from "@/components/AppToaster";
import { HostBadgeSpacer } from "@/components/HostBadgeSpacer";
import { ThemeProvider } from "@/lib/theme";
import { THEME_COOKIE, type Theme } from "@/lib/theme-const";
import { I18nProvider } from "@/lib/i18n/provider";
import { LANG_COOKIE, isLang, type Lang } from "@/lib/i18n";
import { A11yProvider } from "@/lib/a11y";
import { A11Y_COOKIE, parseA11y } from "@/lib/a11y-const";
import "./globals.css";

const sans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const mono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });
const deva = Noto_Sans_Devanagari({ variable: "--font-deva", subsets: ["devanagari"] });
const knda = Noto_Sans_Kannada({ variable: "--font-knda", subsets: ["kannada"] });
const taml = Noto_Sans_Tamil({ variable: "--font-taml", subsets: ["tamil"] });
const telu = Noto_Sans_Telugu({ variable: "--font-telu", subsets: ["telugu"] });

export const metadata: Metadata = {
  title: "Sentinel — Emergency Response Coordination",
  description: "AI-assisted emergency incident coordination, dispatch and volunteer management. Demo environment.",
};
export const viewport: Viewport = { themeColor: "#f4f8fd", width: "device-width", initialScale: 1 };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const c = (await cookies()).get(LANG_COOKIE)?.value;
  const lang: Lang = isLang(c) ? c : "en";
  const theme: Theme = (await cookies()).get(THEME_COOKIE)?.value === "dark" ? "dark" : "light";
  const a11y = parseA11y((await cookies()).get(A11Y_COOKIE)?.value);
  return (
    <html lang={lang} data-theme={theme} data-text={a11y.text} data-contrast={a11y.contrast ? "high" : "normal"} data-motion={a11y.motion ? "reduce" : "normal"} suppressHydrationWarning className={`${sans.variable} ${mono.variable} ${deva.variable} ${knda.variable} ${taml.variable} ${telu.variable}`}>
      <body className="min-h-screen bg-bg text-fg">
        <ThemeProvider initial={theme}><I18nProvider initial={lang}><A11yProvider initial={a11y}>{children}<AppToaster /><HostBadgeSpacer /></A11yProvider></I18nProvider></ThemeProvider>
      </body>
    </html>
  );
}

"use client";
import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ShieldCheck, Headset, Ambulance, HandHelping, ArrowRight } from "lucide-react";
import { api, act } from "@/lib/client/api";
import { Skeleton } from "@/components/ui/misc";
import { SupabaseSignIn } from "@/components/SupabaseSignIn";
import { supabaseConfigured } from "@/lib/supabase/config";
import type { Role } from "@/lib/types";
import { roleHome, ROLE_UI } from "@/lib/roles-ui";
import { useT } from "@/lib/i18n/provider";

const ICON: Record<string, typeof ShieldCheck> = { admin: ShieldCheck, dispatcher: Headset, responder: Ambulance, volunteer: HandHelping };

function LoginInner() {
  const router = useRouter();
  const volunteer = useSearchParams().get("as") === "volunteer";
  const { t } = useT();
  const [accounts, setAccounts] = useState<{ id: string; name: string; email: string; role: Role }[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  useEffect(() => { api<{ accounts: typeof accounts }>("/api/auth/accounts").then((r) => setAccounts(r.accounts)).catch(() => setAccounts([])); }, []);
  const go = async (id: string, role: Role) => {
    setBusy(id);
    const ok = await act(() => api("/api/auth/login", { body: { userId: id } }));
    if (ok) { router.push(roleHome(role)); router.refresh(); } else setBusy(null);
  };
  return (
    <main className="mx-auto max-w-3xl px-4 py-12">
      <p className="font-mono text-[11px] uppercase tracking-widest text-warn">{t("login.tag")}</p>
      <h1 className="mt-2 text-3xl font-bold tracking-tight">{volunteer ? t("home.volunteer") : t("home.coord")}</h1>
      <p className="mt-2 text-sm text-muted">{t("login.sub")}</p>
      {supabaseConfigured && <div className="mt-8"><SupabaseSignIn /></div>}
      {supabaseConfigured && <p className="mt-8 text-xs font-semibold uppercase tracking-wider text-muted">Or explore with a demo account</p>}
      <div className={supabaseConfigured ? "mt-3 grid gap-3 sm:grid-cols-2" : "mt-8 grid gap-3 sm:grid-cols-2"}>
        {!accounts && Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-32" />)}
        {accounts?.filter((a) => (a.role === "volunteer") === volunteer).map((a) => {
          const I = ICON[a.role] ?? ShieldCheck;
          const ui = ROLE_UI[a.role];
          return (
            <button key={a.id} onClick={() => go(a.id, a.role)} disabled={!!busy} style={ui ? { borderTop: `3px solid ${ui.accent}` } : undefined} className="group rounded-xl border border-line bg-card p-5 text-left transition duration-200 hover:-translate-y-1 active:scale-[.98] disabled:opacity-60">
              <div className="flex items-center justify-between"><span className="grid h-10 w-10 place-items-center rounded-lg" style={{ background: ui?.accentSoft ?? "rgba(10,162,194,.15)", color: ui?.accent ?? "var(--c-brand)" }}><I className="h-5 w-5" /></span>{ui && <span className="rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider" style={{ background: ui.accentSoft, color: ui.accent }}>{ui.name}</span>}<ArrowRight className="h-4 w-4 text-muted transition group-hover:translate-x-1" /></div>
              <p className="mt-3 font-semibold">{t(`role.${a.role as Exclude<Role, "reporter">}` as const)}</p><p className="text-xs text-muted">{a.name} · {a.email}</p><p className="mt-2 text-xs text-muted/80">{t(`role.${a.role as Exclude<Role, "reporter">}.d` as const)}</p>
              {busy === a.id && <p className="mt-2 text-xs text-brand">Signing in…</p>}
            </button>
          );
        })}
      </div>
      <p className="mt-6 text-sm text-muted">{volunteer ? <>New here? <Link href="/volunteer/register" className="text-brand">Register as a volunteer</Link> · <Link href="/login" className="text-brand">Coordinator sign in</Link></> : <>Volunteer? <Link href="/login?as=volunteer" className="text-brand">Sign in to the volunteer portal</Link></>}</p>
    </main>
  );
}
export default function Login() { return <Suspense><LoginInner /></Suspense>; }

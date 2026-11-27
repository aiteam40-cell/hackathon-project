"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ShieldCheck, Headset, Ambulance, HandHelping, ArrowRight } from "lucide-react";
import { api, act } from "@/lib/client/api";
import { Skeleton } from "@/components/ui/misc";
import type { Role } from "@/lib/types";
import { useT } from "@/lib/i18n/provider";

const ICON: Record<string, typeof ShieldCheck> = { admin: ShieldCheck, dispatcher: Headset, responder: Ambulance, volunteer: HandHelping };

export default function Login() {
  const router = useRouter();
  const { t } = useT();
  const [accounts, setAccounts] = useState<{ id: string; name: string; email: string; role: Role }[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  useEffect(() => { api<{ accounts: typeof accounts }>("/api/auth/accounts").then((r) => setAccounts(r.accounts)).catch(() => setAccounts([])); }, []);
  const go = async (id: string, role: Role) => {
    setBusy(id);
    const ok = await act(() => api("/api/auth/login", { body: { userId: id } }));
    if (ok) { router.push(role === "volunteer" ? "/volunteer" : "/command-center"); router.refresh(); } else setBusy(null);
  };
  return (
    <main className="mx-auto max-w-3xl px-4 py-12">
      <p className="font-mono text-[11px] uppercase tracking-widest text-warn">{t("login.tag")}</p>
      <h1 className="mt-2 text-3xl font-bold tracking-tight">{t("login.title")}</h1>
      <p className="mt-2 text-sm text-muted">{t("login.sub")}</p>
      <div className="mt-8 grid gap-3 sm:grid-cols-2">
        {!accounts && Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-32" />)}
        {accounts?.map((a) => {
          const I = ICON[a.role] ?? ShieldCheck;
          return (
            <button key={a.id} onClick={() => go(a.id, a.role)} disabled={!!busy} className="group rounded-xl border border-line bg-card p-5 text-left transition duration-200 hover:-translate-y-1 hover:border-brand/40 active:scale-[.98] disabled:opacity-60">
              <div className="flex items-center justify-between"><span className="grid h-10 w-10 place-items-center rounded-lg bg-brand/15 text-brand"><I className="h-5 w-5" /></span><ArrowRight className="h-4 w-4 text-muted transition group-hover:translate-x-1 group-hover:text-brand" /></div>
              <p className="mt-3 font-semibold">{t(`role.${a.role as Exclude<Role, "reporter">}` as const)}</p><p className="text-xs text-muted">{a.name} · {a.email}</p><p className="mt-2 text-xs text-muted/80">{t(`role.${a.role as Exclude<Role, "reporter">}.d` as const)}</p>
              {busy === a.id && <p className="mt-2 text-xs text-brand">Signing in…</p>}
            </button>
          );
        })}
      </div>
    </main>
  );
}

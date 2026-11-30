"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Mail } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/fields";
import { supabaseBrowser } from "@/lib/supabase/client";
import { SUPABASE_URL, SUPABASE_KEY } from "@/lib/supabase/config";
import { api } from "@/lib/client/api";
import { cn } from "@/lib/utils";
import { roleHome } from "@/lib/roles-ui";
import type { Role } from "@/lib/types";

/** Real accounts via Supabase Auth (email + password). New accounts start as volunteers; an admin assigns staff roles. */
export function SupabaseSignIn() {
  const router = useRouter();
  const sb = supabaseBrowser();
  const [mode, setMode] = useState<"in" | "up">("in");
  const [email, setEmail] = useState(""); const [password, setPassword] = useState(""); const [name, setName] = useState("");
  const [busy, setBusy] = useState(false); const [msg, setMsg] = useState("");
  // "Continue with Google" appears automatically once the Google provider is enabled in Supabase → Authentication.
  const [google, setGoogle] = useState(false);
  useEffect(() => {
    if (!SUPABASE_URL) return;
    fetch(`${SUPABASE_URL}/auth/v1/settings`, { headers: { apikey: SUPABASE_KEY } }).then((r) => r.json()).then((d) => setGoogle(Boolean(d?.external?.google))).catch(() => {});
  }, []);
  // Arriving from the confirmation email (/auth/callback set the session): finish signing in automatically.
  useEffect(() => {
    const p = new URLSearchParams(location.search);
    if (p.get("confirm") === "failed") setMsg("That confirmation link has expired. Sign in with your email and password instead.");
    if (!sb || p.get("confirmed") !== "1") return;
    void sb.auth.getUser().then(({ data }) => { if (data.user) { setMsg("Email confirmed — signing you in…"); void bridge().catch((e) => toast.error((e as Error).message)); } });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  if (!sb) return null;

  const bridge = async () => {
    const r = await api<{ role: string }>("/api/auth/supabase", { method: "POST", body: {} });
    router.push(roleHome(r.role as Role)); router.refresh();
  };
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true); setMsg("");
    try {
      if (mode === "in") {
        const { error } = await sb.auth.signInWithPassword({ email: email.trim(), password });
        if (error) throw error;
        await bridge();
      } else {
        const { data, error } = await sb.auth.signUp({ email: email.trim(), password, options: { data: { full_name: name.trim() }, emailRedirectTo: `${location.origin}/auth/callback` } });
        if (error) throw error;
        if (data.session) await bridge();
        else setMsg("Check your email to confirm your account, then sign in here.");
      }
    } catch (err) { toast.error((err as Error).message); }
    setBusy(false);
  };
  return (
    <form onSubmit={submit} className="rounded-2xl border border-line bg-card p-5">
      <div className="flex items-center justify-between gap-3">
        <p className="flex items-center gap-2 font-semibold"><Mail className="h-4 w-4 text-brand" />{mode === "in" ? "Sign in with your account" : "Create an account"}</p>
        <div role="tablist" className="grid grid-cols-2 gap-1 rounded-lg bg-bg2 p-1 text-xs">
          {(["in", "up"] as const).map((m) => <button key={m} type="button" role="tab" aria-selected={mode === m} onClick={() => setMode(m)} className={cn("rounded-md px-3 py-1 font-medium", mode === m ? "bg-card shadow-sm" : "text-muted")}>{m === "in" ? "Sign in" : "Sign up"}</button>)}
        </div>
      </div>
      {google && <>
        <button type="button" onClick={async () => { const { error } = await sb.auth.signInWithOAuth({ provider: "google", options: { redirectTo: `${location.origin}/auth/callback` } }); if (error) toast.error(error.message); }}
          className="mt-4 flex h-11 w-full items-center justify-center gap-2.5 rounded-xl border border-line bg-bg2 text-sm font-semibold transition hover:border-brand/40">
          <svg viewBox="0 0 48 48" className="h-4.5 w-4.5" aria-hidden><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>
          Continue with Google</button>
        <p className="mt-3 flex items-center gap-3 text-[11px] uppercase tracking-wider text-muted"><span className="h-px flex-1 bg-line" />or with email<span className="h-px flex-1 bg-line" /></p></>}
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        {mode === "up" && <Field label="Full name" className="sm:col-span-2"><Input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" required minLength={2} /></Field>}
        <Field label="Email"><Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required /></Field>
        <Field label="Password" hint={mode === "up" ? "At least 8 characters" : undefined}><Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete={mode === "in" ? "current-password" : "new-password"} required minLength={8} /></Field>
      </div>
      {msg && <p role="status" className="mt-3 rounded-lg bg-ok/10 p-3 text-sm text-ok">{msg}</p>}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-[11px] text-muted">{mode === "up" ? "New accounts start as volunteers. An administrator assigns staff roles." : "Secured by Supabase Auth."}</p>
        <Button type="submit" loading={busy}>{mode === "in" ? "Sign in" : "Create account"}</Button>
      </div>
    </form>
  );
}

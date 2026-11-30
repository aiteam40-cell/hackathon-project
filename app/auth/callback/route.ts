import { NextResponse, type NextRequest } from "next/server";
import { supabaseServer } from "@/lib/supabase/server";

/** Landing point for Supabase email links (sign-up confirmation). Exchanges the one-time code for a session cookie. */
export async function GET(req: NextRequest) {
  const url = new URL(req.url);
  const code = url.searchParams.get("code");
  const sb = await supabaseServer();
  if (!code || !sb) return NextResponse.redirect(new URL("/login", url.origin));
  const { error } = await sb.auth.exchangeCodeForSession(code);
  return NextResponse.redirect(new URL(error ? "/login?confirm=failed" : "/login?confirmed=1", url.origin));
}

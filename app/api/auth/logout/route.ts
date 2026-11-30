import { NextResponse } from "next/server";
import { route } from "@/lib/server/http";
import { COOKIE } from "@/lib/server/auth";
import { supabaseServer } from "@/lib/supabase/server";

export const POST = route("public", async () => {
  await (await supabaseServer())?.auth.signOut().catch(() => {}); // also ends the Supabase session, if any
  const res = NextResponse.json({ ok: true });
  res.cookies.set({ name: COOKIE, value: "", path: "/", maxAge: 0 });
  return res;
});

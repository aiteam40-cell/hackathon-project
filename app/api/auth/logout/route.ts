import { NextResponse } from "next/server";
import { route } from "@/lib/server/http";
import { COOKIE } from "@/lib/server/auth";

export const POST = route("public", async () => {
  const res = NextResponse.json({ ok: true });
  res.cookies.set({ name: COOKIE, value: "", path: "/", maxAge: 0 });
  return res;
});

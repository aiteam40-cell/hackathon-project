import { NextResponse } from "next/server";
import { z } from "zod";
import { route, body, ApiError } from "@/lib/server/http";
import { getDb } from "@/lib/server/db";
import { sessionCookie } from "@/lib/server/auth";

export const POST = route("public", async ({ req }) => {
  const { userId } = z.object({ userId: z.string() }).parse(await body(req));
  const u = getDb().users.find((x) => x.id === userId && x.demo && x.active);
  if (!u) throw new ApiError(404, "Unknown demo account");
  const res = NextResponse.json({ ok: true, role: u.role, name: u.name });
  res.cookies.set(sessionCookie(u.id));
  // Staff default to the deep-navy operations theme unless they have chosen a theme themselves.
  if (u.role !== "volunteer" && !req.cookies.get("resq_theme")) res.cookies.set({ name: "resq_theme", value: "dark", path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
  return res;
});

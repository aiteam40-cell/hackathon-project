import { NextResponse } from "next/server";
import { route, body, ApiError } from "@/lib/server/http";
import { volunteerRegisterSchema } from "@/lib/schemas";
import { rateLimit } from "@/lib/server/ratelimit";
import { registerVolunteer } from "@/lib/server/services";
import { sessionCookie } from "@/lib/server/auth";

export const POST = route("public", async ({ req, ip }) => {
  if (!rateLimit(`vreg:${ip}`, 5, 30 * 60_000).ok) throw new ApiError(429, "Too many registrations. Please try later.");
  const r = registerVolunteer(volunteerRegisterSchema.parse(await body(req)));
  const res = NextResponse.json({ ok: true });
  res.cookies.set(sessionCookie(r.userId));
  return res;
});

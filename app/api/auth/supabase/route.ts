import { NextResponse } from "next/server";
import { route, ApiError } from "@/lib/server/http";
import { getDb, commit } from "@/lib/server/db";
import { sessionCookie } from "@/lib/server/auth";
import { supabaseServer } from "@/lib/supabase/server";
import type { Role } from "@/lib/types";

/**
 * Bridges a Supabase Auth session into Sentinel's own session. The user is verified with Supabase Auth on the server
 * (getUser contacts Supabase, it never trusts the cookie blindly) and the role comes from the `profiles` row,
 * read through RLS as that user. Only an admin can change roles in the database.
 */
export const POST = route("public", async () => {
  const sb = await supabaseServer();
  if (!sb) throw new ApiError(503, "Supabase is not configured");
  const { data: { user }, error } = await sb.auth.getUser();
  if (error || !user) throw new ApiError(401, "Your Supabase session has expired — please sign in again");
  const { data: profile, error: pErr } = await sb.from("profiles").select("full_name, email, role, active").eq("id", user.id).single();
  if (pErr || !profile) throw new ApiError(403, "No Sentinel profile for this account yet. Run the database migrations, then sign in again.");
  if (!profile.active) throw new ApiError(403, "This account has been deactivated by an administrator");

  const db = getDb(); const uid = `sb-${user.id}`; const role = profile.role as Role;
  let u = db.users.find((x) => x.id === uid);
  if (!u) { u = { id: uid, name: profile.full_name, email: profile.email, role, active: true, demo: false }; db.users.push(u); }
  else Object.assign(u, { name: profile.full_name, email: profile.email, role, active: true });
  if (role === "volunteer" && !u.volunteerId) {
    const vid = `vol-${user.id}`;
    if (!db.volunteers.some((v) => v.id === vid)) db.volunteers.push({ id: vid, userId: uid, name: profile.full_name, email: profile.email, phone: "", skills: [], certifications: [], serviceArea: "Koramangala", availability: "unavailable", lat: 12.9352, lng: 77.6245, verified: false, emergencyContact: "", createdAt: new Date().toISOString(), demo: false });
    u.volunteerId = vid;
  }
  commit("auth:supabase");
  const res = NextResponse.json({ ok: true, role, name: profile.full_name });
  res.cookies.set(sessionCookie(uid));
  return res;
});

import "server-only";
import crypto from "node:crypto";
import { cookies } from "next/headers";
import { getDb, hydrate } from "./db";
import type { SessionUser } from "../types";

export const COOKIE = "resq_session";
const secret = () => process.env.RESQ_SESSION_SECRET || "resq-demo-secret-change-me";
const b64 = (s: string) => Buffer.from(s).toString("base64url");
const mac = (s: string) => crypto.createHmac("sha256", secret()).update(s).digest("base64url");

export function signSession(uid: string): string {
  const payload = b64(JSON.stringify({ uid, exp: Date.now() + 1000 * 60 * 60 * 12 }));
  return `${payload}.${mac(payload)}`;
}

export function verifyToken(token: string | undefined): string | null {
  if (!token) return null;
  const [payload, sig] = token.split(".");
  if (!payload || !sig) return null;
  const expect = mac(payload);
  if (sig.length !== expect.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expect))) return null;
  try {
    const { uid, exp } = JSON.parse(Buffer.from(payload, "base64url").toString());
    return exp > Date.now() ? uid : null;
  } catch { return null; }
}

/** Resolves the session AND re-reads the role from the database, so role changes apply on the very next request. */
export async function getSession(): Promise<SessionUser | null> {
  const uid = verifyToken((await cookies()).get(COOKIE)?.value);
  await hydrate(); // see other instances' changes (new incidents, Supabase-bridged users) before reading
  if (!uid) return null;
  const u = getDb().users.find((x) => x.id === uid);
  if (!u || !u.active) return null;
  return { id: u.id, name: u.name, email: u.email, role: u.role, volunteerId: u.volunteerId, resourceId: u.resourceId };
}

export const sessionCookie = (uid: string) => ({
  name: COOKIE, value: signSession(uid), httpOnly: true, sameSite: "lax" as const, secure: process.env.NODE_ENV === "production", path: "/", maxAge: 60 * 60 * 12,
});

import "server-only";
import { NextResponse, type NextRequest } from "next/server";
import { ZodError } from "zod";
import { getSession } from "./auth";
import { flush } from "./db";
import { ROLES } from "../constants";
import type { Role, SessionUser } from "../types";

export class ApiError extends Error {
  constructor(public status: number, message: string, public headers?: Record<string, string>) { super(message); }
}

interface Ctx<P> { req: NextRequest; user: SessionUser | null; params: P; ip: string }

export const clientIp = (req: NextRequest) => req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "local";

/** Wraps a handler with server-side auth (min role / allowed roles), validation and uniform error output. */
export function route<P = Record<string, string>>(
  access: "public" | Role[],
  fn: (ctx: Ctx<P> & { user: SessionUser }) => Promise<unknown> | unknown,
) {
  return async (req: NextRequest, { params }: { params: Promise<P> }) => {
    try {
      const user = await getSession();
      if (access !== "public") {
        if (!user) throw new ApiError(401, "Authentication required");
        if (!access.includes(user.role)) throw new ApiError(403, `Role "${ROLES[user.role].label}" is not permitted to do this`);
      }
      const result = await fn({ req, user: user as SessionUser, params: await params, ip: clientIp(req) });
      await flush();
      if (result instanceof Response) return result;
      return NextResponse.json(result ?? { ok: true });
    } catch (e) {
      await flush();
      if (e instanceof ApiError) return NextResponse.json({ error: e.message }, { status: e.status, headers: e.headers });
      if (e instanceof ZodError) return NextResponse.json({ error: e.issues[0]?.message ?? "Invalid input", issues: e.issues }, { status: 400 });
      console.error("[resq] unhandled API error", e);
      return NextResponse.json({ error: "Internal server error" }, { status: 500 });
    }
  };
}

export const OPS: Role[] = ["responder", "dispatcher", "admin"];
export const DISPATCH: Role[] = ["dispatcher", "admin"];
export const ADMIN: Role[] = ["admin"];
export const VOLUNTEER: Role[] = ["volunteer"];

export async function body<T>(req: NextRequest): Promise<T> {
  try { return (await req.json()) as T; } catch { throw new ApiError(400, "Invalid JSON body"); }
}

import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { SUPABASE_KEY, SUPABASE_URL, supabaseConfigured } from "@/lib/supabase/config";

/**
 * Keeps the Supabase Auth session fresh (rotates the access token cookie before it expires).
 * Does nothing at all when Supabase isn't configured, so demo mode is unaffected. Authorisation is NOT done here:
 * route handlers check RESQ roles and the database enforces Row Level Security.
 */
export async function proxy(request: NextRequest) {
  if (!supabaseConfigured || !request.cookies.getAll().some((c) => c.name.startsWith("sb-"))) return NextResponse.next();
  let response = NextResponse.next({ request });
  const supabase = createServerClient(SUPABASE_URL, SUPABASE_KEY, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (list) => {
        for (const { name, value } of list) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of list) response.cookies.set(name, value, options);
      },
    },
  });
  await supabase.auth.getUser(); // validates with Supabase Auth and refreshes the token if needed
  return response;
}

export const config = { matcher: ["/((?!_next/static|_next/image|favicon.ico|maplibre/|api/uploads).*)"] };

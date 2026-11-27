import { route, DISPATCH } from "@/lib/server/http";
import { rateLimit } from "@/lib/server/ratelimit";
import { ApiError } from "@/lib/server/http";
import { reanalyze } from "@/lib/server/services";
export const POST = route<{ id: string }>(DISPATCH, async ({ params, user }) => {
  if (!rateLimit(`ai:${user.id}`, 20, 60_000).ok) throw new ApiError(429, "AI analysis rate limit reached. Try again shortly.");
  return reanalyze(params.id, user);
});

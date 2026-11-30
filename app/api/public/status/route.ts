import { route, ApiError } from "@/lib/server/http";
import { rateLimit } from "@/lib/server/ratelimit";
import { publicStatus } from "@/lib/server/areaEvents";

/** Public, aggregate-only status for the home page: counts and coordinator-published area advisories. No personal data. */
export const GET = route("public", async ({ ip }) => {
  if (!rateLimit(`status:${ip}`, 120, 5 * 60_000).ok) throw new ApiError(429, "Too many requests");
  return publicStatus();
});

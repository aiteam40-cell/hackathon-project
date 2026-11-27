import { route, body, ApiError } from "@/lib/server/http";
import { reportSchema } from "@/lib/schemas";
import { rateLimit } from "@/lib/server/ratelimit";
import { createIncident } from "@/lib/server/services";

export const POST = route("public", async ({ req, ip }) => {
  const rl = rateLimit(`report:${ip}`, 6, 10 * 60_000);
  if (!rl.ok) throw new ApiError(429, `Too many reports from this connection. Try again in ${rl.retryAfterSec}s. If this is an emergency, call your local emergency number directly.`, { "Retry-After": String(rl.retryAfterSec) });
  const input = reportSchema.parse(await body(req));
  if (input.website) return { ok: true, ref: "RQ-0000" }; // honeypot: silently accept bots
  return createIncident(input, ip);
});

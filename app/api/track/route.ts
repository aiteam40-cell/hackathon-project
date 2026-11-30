import { route, ApiError } from "@/lib/server/http";
import { rateLimit } from "@/lib/server/ratelimit";
import { trackByRef } from "@/lib/server/services";

export const GET = route("public", async ({ req, ip }) => {
  const rl = rateLimit(`track:${ip}`, 90, 5 * 60_000);
  if (!rl.ok) throw new ApiError(429, "Too many lookups. Please wait a moment.");
  const ref = new URL(req.url).searchParams.get("ref") ?? "";
  if (!/^RQ-\d{3,6}$/i.test(ref.trim())) throw new ApiError(400, "Enter a reference like RQ-1042");
  return trackByRef(ref);
});

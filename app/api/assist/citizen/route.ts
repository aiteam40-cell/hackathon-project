import { z } from "zod";
import { route, body, ApiError } from "@/lib/server/http";
import { rateLimit } from "@/lib/server/ratelimit";
import { askCitizenAssistant } from "@/lib/ai/claude";

/** Public AI fallback for the citizen chat. Returns { text: null } when Claude isn't configured — the UI then uses its rules. */
export const POST = route("public", async ({ req, ip }) => {
  const rl = rateLimit(`citizen-ai:${ip}`, 12, 10 * 60_000);
  if (!rl.ok) throw new ApiError(429, "Too many questions. Please wait a moment.");
  const { q, lang } = z.object({ q: z.string().min(2).max(600), lang: z.string().max(8).default("en") }).parse(await body(req));
  return { text: await askCitizenAssistant(q, lang) };
});

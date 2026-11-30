import { z } from "zod";
import { route, body, DISPATCH } from "@/lib/server/http";
import { confirmAreaEvent, dismissAreaPattern } from "@/lib/server/areaEvents";

/** Coordinator decision on an AI area-wide pattern: confirm (optionally publish an advisory) or dismiss with a reason. */
export const POST = route(DISPATCH, async ({ req, user }) => {
  const b = z.object({ key: z.string().max(200), action: z.enum(["confirm", "dismiss"]), note: z.string().max(400).optional(), publicAlert: z.boolean().optional(), advisory: z.string().max(400).optional() }).parse(await body(req));
  if (b.action === "confirm") return confirmAreaEvent(b.key, { note: b.note, publicAlert: Boolean(b.publicAlert), advisory: b.advisory }, user);
  dismissAreaPattern(b.key, b.note ?? "", user);
});

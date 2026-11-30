import { z } from "zod";
import { route, body } from "@/lib/server/http";
import { volunteerTaskAction } from "@/lib/server/services";
export const POST = route<{ id: string }>(["volunteer"], async ({ req, params, user }) => {
  const { action, note } = z.object({ action: z.enum(["accept", "decline", "start", "arrive", "complete"]), note: z.string().max(500).optional() }).parse(await body(req));
  volunteerTaskAction(user, params.id, action, note);
});

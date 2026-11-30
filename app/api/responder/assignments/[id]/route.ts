import { z } from "zod";
import { route, body } from "@/lib/server/http";
import { responderAction } from "@/lib/server/responder";
export const POST = route<{ id: string }>(["responder", "dispatcher", "admin"], async ({ req, params, user }) => {
  const { action, note } = z.object({ action: z.enum(["accept", "decline", "en_route", "on_scene", "complete"]), note: z.string().max(1000).optional() }).parse(await body(req));
  responderAction(user, params.id, action, note);
});

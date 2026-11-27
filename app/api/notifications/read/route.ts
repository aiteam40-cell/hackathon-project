import { z } from "zod";
import { route, body } from "@/lib/server/http";
import { markNotifications } from "@/lib/server/services";
export const POST = route(["volunteer", "responder", "dispatcher", "admin"], async ({ req, user }) => {
  const { ids } = z.object({ ids: z.union([z.literal("all"), z.array(z.string())]) }).parse(await body(req));
  markNotifications(user, ids);
});

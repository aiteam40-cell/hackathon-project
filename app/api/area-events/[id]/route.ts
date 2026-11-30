import { z } from "zod";
import { route, body, DISPATCH } from "@/lib/server/http";
import { updateAreaEvent } from "@/lib/server/areaEvents";

export const PATCH = route<{ id: string }>(DISPATCH, async ({ req, params, user }) => {
  const b = z.object({ action: z.enum(["add", "resolve", "unpublish"]), incidentIds: z.array(z.string()).max(50).optional() }).parse(await body(req));
  updateAreaEvent(params.id, b.action, user, b.incidentIds);
});

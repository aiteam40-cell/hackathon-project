import { z } from "zod";
import { route, body, ADMIN } from "@/lib/server/http";
import { updateUser } from "@/lib/server/services";
export const PATCH = route<{ id: string }>(ADMIN, async ({ req, params, user }) => {
  const p = z.object({ role: z.enum(["volunteer", "responder", "dispatcher", "admin"]).optional(), active: z.boolean().optional() }).parse(await body(req));
  updateUser(params.id, p, user);
});

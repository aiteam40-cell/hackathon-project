import { z } from "zod";
import { route, body, DISPATCH } from "@/lib/server/http";
import { setPriority } from "@/lib/server/services";
export const POST = route<{ id: string }>(DISPATCH, async ({ req, params, user }) => {
  const { priority, reason } = z.object({ priority: z.enum(["P0", "P1", "P2", "P3"]), reason: z.string().max(400) }).parse(await body(req));
  setPriority(params.id, priority, reason, user);
});

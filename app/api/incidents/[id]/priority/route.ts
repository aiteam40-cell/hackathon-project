import { z } from "zod";
import { route, body, DISPATCH } from "@/lib/server/http";
import { setPriority } from "@/lib/server/services";
export const POST = route<{ id: string }>(DISPATCH, async ({ req, params, user }) => {
  const { priority, urgency, reason } = z.object({ priority: z.enum(["P0", "P1", "P2", "P3"]).optional(), urgency: z.number().int().min(1).max(10).optional(), reason: z.string().max(400) })
    .refine((v) => v.priority || v.urgency, "Provide an urgency score").parse(await body(req));
  setPriority(params.id, priority, reason, user, urgency);
});

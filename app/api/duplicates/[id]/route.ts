import { z } from "zod";
import { route, body, DISPATCH } from "@/lib/server/http";
import { reviewDuplicate } from "@/lib/server/services";
export const POST = route<{ id: string }>(DISPATCH, async ({ req, params, user }) => {
  const { action } = z.object({ action: z.enum(["merge", "separate", "investigate"]) }).parse(await body(req));
  reviewDuplicate(params.id, action, user); // human-confirmed only: this endpoint is the sole path to a merge
});

import { z } from "zod";
import { route, body, DISPATCH } from "@/lib/server/http";
import { updateResourceCapabilities } from "@/lib/server/services";
export const PATCH = route<{ id: string }>(DISPATCH, async ({ req, params, user }) => {
  const { capabilities } = z.object({ capabilities: z.array(z.string().trim().min(2).max(40)).min(1).max(8) }).parse(await body(req));
  updateResourceCapabilities(params.id, capabilities, user);
});

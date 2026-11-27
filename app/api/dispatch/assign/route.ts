import { z } from "zod";
import { route, body, DISPATCH } from "@/lib/server/http";
import { assignResource } from "@/lib/server/services";
export const POST = route(DISPATCH, async ({ req, user }) => {
  const i = z.object({ incidentId: z.string(), resourceId: z.string(), notes: z.string().max(500).optional(), confirmCritical: z.boolean().optional() }).parse(await body(req));
  return assignResource(i.incidentId, i.resourceId, i.notes, user, i.confirmCritical === true);
});

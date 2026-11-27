import { z } from "zod";
import { route, body, DISPATCH } from "@/lib/server/http";
import { verifyIncident } from "@/lib/server/services";
export const POST = route<{ id: string }>(DISPATCH, async ({ req, params, user }) => {
  const { status, note } = z.object({ status: z.enum(["verified", "disputed", "unverified"]), note: z.string().max(300).optional() }).parse(await body(req));
  verifyIncident(params.id, status, note, user);
});

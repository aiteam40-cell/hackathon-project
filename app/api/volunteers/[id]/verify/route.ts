import { z } from "zod";
import { route, body, DISPATCH } from "@/lib/server/http";
import { verifyVolunteer } from "@/lib/server/services";
export const POST = route<{ id: string }>(DISPATCH, async ({ req, params, user }) => {
  const { verified } = z.object({ verified: z.boolean() }).parse(await body(req));
  verifyVolunteer(params.id, verified, user);
});

import { z } from "zod";
import { route, body, DISPATCH } from "@/lib/server/http";
import { resolve } from "@/lib/server/services";
export const POST = route<{ id: string }>(DISPATCH, async ({ req, params, user }) => {
  const { note } = z.object({ note: z.string().max(500).optional() }).parse(await body(req));
  resolve(params.id, user, note);
});

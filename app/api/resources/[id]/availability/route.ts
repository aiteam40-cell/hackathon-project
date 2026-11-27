import { z } from "zod";
import { route, body, DISPATCH } from "@/lib/server/http";
import { setResourceOffline } from "@/lib/server/services";
export const POST = route<{ id: string }>(DISPATCH, async ({ req, params, user }) => {
  const { offline } = z.object({ offline: z.boolean() }).parse(await body(req));
  setResourceOffline(params.id, offline, user);
});

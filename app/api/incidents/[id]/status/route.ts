import { z } from "zod";
import { route, body, DISPATCH } from "@/lib/server/http";
import { setStatus } from "@/lib/server/services";
export const POST = route<{ id: string }>(DISPATCH, async ({ req, params, user }) => {
  const { status } = z.object({ status: z.enum(["reported", "triaged", "dispatched", "in_progress", "resolved"]) }).parse(await body(req));
  setStatus(params.id, status, user);
});

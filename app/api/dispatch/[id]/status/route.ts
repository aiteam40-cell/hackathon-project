import { z } from "zod";
import { route, body, OPS } from "@/lib/server/http";
import { setAssignmentStatus } from "@/lib/server/services";
export const POST = route<{ id: string }>(OPS, async ({ req, params, user }) => {
  const { status } = z.object({ status: z.enum(["en_route", "on_scene", "completed", "cancelled"]) }).parse(await body(req));
  setAssignmentStatus(params.id, status, user);
});

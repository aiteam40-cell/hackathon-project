import { z } from "zod";
import { route, body, DISPATCH } from "@/lib/server/http";
import { createVolunteerTask } from "@/lib/server/services";
export const POST = route<{ id: string }>(DISPATCH, async ({ req, params, user }) => {
  const i = z.object({ title: z.string().min(5).max(160), requiredSkill: z.string().min(2).max(60), risk: z.enum(["standard", "high"]), volunteerId: z.string().optional() }).parse(await body(req));
  createVolunteerTask(params.id, i.title, i.requiredSkill, i.risk, i.volunteerId, user);
});

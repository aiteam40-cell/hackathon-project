import { z } from "zod";
import { route, body, DISPATCH } from "@/lib/server/http";
import { createResource } from "@/lib/server/services";
export const POST = route(DISPATCH, async ({ req, user }) => {
  const i = z.object({
    name: z.string().trim().min(3).max(80), type: z.enum(["ambulance", "fire", "medical_volunteer", "rescue", "relief", "police"]),
    capabilities: z.array(z.string().trim().min(2).max(40)).min(1).max(8), lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180),
  }).parse(await body(req));
  return createResource(i, user);
});

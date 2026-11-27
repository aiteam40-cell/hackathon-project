import { z } from "zod";
import { route, body } from "@/lib/server/http";
import { updateVolunteer } from "@/lib/server/services";
export const PATCH = route(["volunteer"], async ({ req, user }) => {
  const p = z.object({
    phone: z.string().min(7).max(20).optional(), skills: z.array(z.string()).min(1).optional(), certifications: z.array(z.string()).optional(),
    serviceArea: z.string().min(2).optional(), emergencyContact: z.string().min(7).max(160).optional(), availability: z.enum(["available", "unavailable"]).optional(),
    lat: z.number().min(-90).max(90).optional(), lng: z.number().min(-180).max(180).optional(),
  }).parse(await body(req));
  updateVolunteer(user, p);
});

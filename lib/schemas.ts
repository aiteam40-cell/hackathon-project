import { z } from "zod";
import { CATEGORY_KEYS, SKILLS } from "./constants";

export const reportSchema = z.object({
  category: z.enum(CATEGORY_KEYS as [string, ...string[]]),
  description: z.string().trim().min(10, "Please describe what is happening (at least 10 characters).").max(2000),
  locality: z.string().trim().min(2, "Add a landmark, area or address.").max(160),
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  affected: z.number().int().min(0).max(100000),
  reportedSeverity: z.number().int().min(1).max(4),
  anonymous: z.boolean(),
  reporterName: z.string().trim().max(120).optional(),
  reporterContact: z.string().trim().max(160).optional(),
  attachmentIds: z.array(z.string()).max(3).optional(),
  lang: z.string().max(5).optional(),
  website: z.string().max(0).optional(), // honeypot
});
export type ReportInput = z.infer<typeof reportSchema>;

export const volunteerRegisterSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email(),
  phone: z.string().trim().min(7).max(20),
  skills: z.array(z.string()).min(1, "Select at least one skill"),
  certifications: z.array(z.string()),
  serviceArea: z.string().min(2),
  availability: z.enum(["available", "unavailable"]),
  emergencyContact: z.string().trim().min(7).max(160),
});
export type VolunteerRegisterInput = z.infer<typeof volunteerRegisterSchema>;
export { SKILLS };

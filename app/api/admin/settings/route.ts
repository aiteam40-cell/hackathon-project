import { z } from "zod";
import { route, body, ADMIN } from "@/lib/server/http";
import { updateSettings } from "@/lib/server/services";
export const PATCH = route(ADMIN, async ({ req, user }) => {
  const p = z.object({
    aiMode: z.enum(["auto", "rules_only"]).optional(), autoAnalyze: z.boolean().optional(),
    duplicateRadiusM: z.number().min(100).max(5000).optional(), duplicateWindowMin: z.number().min(10).max(1440).optional(), duplicateThreshold: z.number().min(0.3).max(0.95).optional(), autoMergeThreshold: z.number().min(0.5).max(1).optional(),
  }).parse(await body(req));
  updateSettings(p, user);
});

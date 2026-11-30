import fs from "node:fs";
import path from "node:path";
import { DATA_DIR } from "@/lib/server/paths";
import { route, ApiError, OPS } from "@/lib/server/http";
import { getDb } from "@/lib/server/db";

export const GET = route<{ id: string }>(OPS, async ({ params }) => {
  const a = getDb().attachments.find((x) => x.id === params.id && x.incidentId);
  if (!a) throw new ApiError(404, "Not found");
  const ext = ({ "image/jpeg": "jpg", "audio/mp4": "m4a" } as Record<string, string>)[a.mime] ?? a.mime.split("/")[1];
  const file = path.join(DATA_DIR, "uploads", `${a.id}.${ext}`);
  if (!fs.existsSync(file)) throw new ApiError(404, "File missing");
  return new Response(fs.readFileSync(file), { headers: { "content-type": a.mime, "cache-control": "private, max-age=3600", "x-content-type-options": "nosniff" } });
});

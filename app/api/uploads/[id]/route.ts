import fs from "node:fs";
import path from "node:path";
import { route, ApiError, OPS } from "@/lib/server/http";
import { getDb } from "@/lib/server/db";

export const GET = route<{ id: string }>(OPS, async ({ params }) => {
  const a = getDb().attachments.find((x) => x.id === params.id && x.incidentId);
  if (!a) throw new ApiError(404, "Not found");
  const ext = a.mime.split("/")[1].replace("jpeg", "jpg");
  const file = path.join(process.cwd(), "data", "uploads", `${a.id}.${ext}`);
  if (!fs.existsSync(file)) throw new ApiError(404, "File missing");
  return new Response(fs.readFileSync(file), { headers: { "content-type": a.mime, "cache-control": "private, max-age=3600", "x-content-type-options": "nosniff" } });
});

import fs from "node:fs";
import path from "node:path";
import { DATA_DIR } from "@/lib/server/paths";
import { randomUUID } from "node:crypto";
import { route, ApiError } from "@/lib/server/http";
import { rateLimit } from "@/lib/server/ratelimit";
import { getDb } from "@/lib/server/db";

const MAX = 5 * 1024 * 1024;
const AUDIO_MAX = 8 * 1024 * 1024;
const SIGS: { mime: string; ext: string; test: (b: Buffer) => boolean }[] = [
  { mime: "image/jpeg", ext: "jpg", test: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  { mime: "image/png", ext: "png", test: (b) => b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) },
  { mime: "image/webp", ext: "webp", test: (b) => b.subarray(0, 4).toString() === "RIFF" && b.subarray(8, 12).toString() === "WEBP" },
  // Voice reports (PRD §6.1): browser recordings are WebM/Opus (Chrome, Firefox), MP4/AAC (Safari) or Ogg.
  { mime: "audio/webm", ext: "webm", test: (b) => b.subarray(0, 4).equals(Buffer.from([0x1a, 0x45, 0xdf, 0xa3])) },
  { mime: "audio/mp4", ext: "m4a", test: (b) => b.subarray(4, 8).toString() === "ftyp" },
  { mime: "audio/ogg", ext: "ogg", test: (b) => b.subarray(0, 4).toString() === "OggS" },
];

export const POST = route("public", async ({ req, ip }) => {
  const rl = rateLimit(`upload:${ip}`, 10, 10 * 60_000);
  if (!rl.ok) throw new ApiError(429, "Too many uploads. Please wait and try again.");
  const form = await req.formData();
  const file = form.get("file");
  if (!(file instanceof File)) throw new ApiError(400, "No file provided");
  if (file.size > AUDIO_MAX) throw new ApiError(413, "File is too large");
  const buf = Buffer.from(await file.arrayBuffer());
  const sig = SIGS.find((s) => s.test(buf)); // validate real content, not the client-claimed type
  if (!sig) throw new ApiError(415, "Only JPEG, PNG or WebP images or voice recordings are accepted");
  if (sig.mime.startsWith("image/") && buf.length > MAX) throw new ApiError(413, "Image must be 5 MB or smaller");
  const id = randomUUID();
  const dir = path.join(DATA_DIR, "uploads");
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, `${id}.${sig.ext}`), buf);
  getDb().attachments.push({ id, incidentId: "", url: `/api/uploads/${id}`, name: file.name.replace(/[^\w.\- ]/g, "").slice(0, 80) || `${sig.mime.startsWith("audio/") ? "voice" : "photo"}.${sig.ext}`, size: buf.length, mime: sig.mime, createdAt: new Date().toISOString() });
  return { id, name: file.name, size: buf.length };
});

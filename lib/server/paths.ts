import "server-only";
import os from "node:os";
import path from "node:path";

/**
 * Where the demo store and uploads live. Locally: ./data. On Vercel the app folder is read-only, so use the
 * function's temporary disk instead (per-instance and wiped on cold starts — fine for a demo; real data lives in Supabase).
 */
export const DATA_DIR = process.env.VERCEL ? path.join(os.tmpdir(), "resq-data") : path.join(process.cwd(), "data");

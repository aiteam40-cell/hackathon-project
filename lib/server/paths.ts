import "server-only";
import os from "node:os";
import path from "node:path";

/**
 * Where the demo store and uploads live. Locally: ./data. On serverless hosts (Vercel, Netlify / AWS Lambda) the app
 * folder is read-only, so use the function's temporary disk instead (per-instance and wiped on cold starts — fine for
 * a demo; permanent data lives in Supabase).
 */
const serverless = Boolean(process.env.VERCEL || process.env.NETLIFY || process.env.LAMBDA_TASK_ROOT || process.env.AWS_LAMBDA_FUNCTION_NAME);
export const DATA_DIR = serverless ? path.join(os.tmpdir(), "resq-data") : path.join(process.cwd(), "data");

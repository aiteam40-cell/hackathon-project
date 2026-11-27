import { route, ADMIN } from "@/lib/server/http";
import { resetDb } from "@/lib/server/db";
export const POST = route(ADMIN, async () => { resetDb(); });

import { route, OPS } from "@/lib/server/http";
import { opsStateFor } from "@/lib/server/state";
export const GET = route(OPS, async ({ user }) => opsStateFor(user));

import { route, DISPATCH } from "@/lib/server/http";
import { splitIncident } from "@/lib/server/services";

/** Undo a merge (automatic or manual): the report becomes its own incident again. */
export const POST = route<{ id: string }>(DISPATCH, async ({ params, user }) => { splitIncident(params.id, user); });

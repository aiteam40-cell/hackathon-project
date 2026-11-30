import { route, ApiError } from "@/lib/server/http";
import { responderStateFor } from "@/lib/server/responder";
export const GET = route(["responder", "dispatcher", "admin"], async ({ user }) => {
  const s = responderStateFor(user);
  if (!s) throw new ApiError(404, "Your account isn't linked to a response unit yet. Ask an admin to link it.");
  return s;
});

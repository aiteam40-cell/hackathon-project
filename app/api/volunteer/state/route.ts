import { route, ApiError } from "@/lib/server/http";
import { volunteerStateFor } from "@/lib/server/state";
export const GET = route(["volunteer"], async ({ user }) => {
  const s = volunteerStateFor(user);
  if (!s) throw new ApiError(404, "Volunteer profile not found");
  return s;
});

import { route } from "@/lib/server/http";
export const GET = route("public", async ({ user }) => ({ user }));

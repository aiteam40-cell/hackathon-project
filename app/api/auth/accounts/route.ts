import { route } from "@/lib/server/http";
import { getDb } from "@/lib/server/db";
export const GET = route("public", async () => ({
  accounts: getDb().users.filter((u) => u.demo && u.active).map((u) => ({ id: u.id, name: u.name, email: u.email, role: u.role })),
}));

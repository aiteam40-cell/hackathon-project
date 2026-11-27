import { z } from "zod";
import { route, body, OPS } from "@/lib/server/http";
import { addNote } from "@/lib/server/services";
export const POST = route<{ id: string }>(OPS, async ({ req, params, user }) => {
  const { body: text } = z.object({ body: z.string().min(2).max(2000) }).parse(await body(req));
  addNote(params.id, text, user);
});

import { z } from "zod";
import { route, body } from "@/lib/server/http";
import { postMessage } from "@/lib/server/responder";
export const POST = route<{ id: string }>(["responder", "dispatcher", "admin", "volunteer"], async ({ req, params, user }) => {
  const { body: text } = z.object({ body: z.string().min(1).max(1000) }).parse(await body(req));
  return postMessage(user, params.id, text);
});

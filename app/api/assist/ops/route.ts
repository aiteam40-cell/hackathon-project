import { z } from "zod";
import { route, body, OPS } from "@/lib/server/http";
import { opsStateFor } from "@/lib/server/state";
import { answerOps } from "@/lib/assistant/ops";
import { askOpsAssistant, aiConfigured } from "@/lib/ai/claude";
import { urgencyOf } from "@/lib/constants";

/** AI Command Assistant. Rule engine over live, role-scoped data; Claude (if configured) only for questions it doesn't recognise. */
export const POST = route(OPS, async ({ req, user }) => {
  const { q } = z.object({ q: z.string().max(500) }).parse(await body(req));
  const state = opsStateFor(user);
  const a = answerOps(q, state, Date.now(), user.role === "dispatcher" || user.role === "admin");
  if (a.intent === "help" && q.trim().length > 3 && aiConfigured()) {
    const ctx = state.incidents.filter((i) => !["resolved", "merged"].includes(i.status)).slice(0, 60)
      .map((i) => `${i.ref} | ${i.category} | ${i.locality} | urgency ${urgencyOf(i)} | ${i.status} | ${i.aiSummary.slice(0, 120)}`).join("\n");
    const text = await askOpsAssistant(q, ctx);
    if (text) return { ...a, intent: "claude", text, source: "claude" };
  }
  return { ...a, source: "rules" };
});

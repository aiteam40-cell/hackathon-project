import { route } from "@/lib/server/http";
import { bus, type ChangeEvent } from "@/lib/server/bus";
import { getDb } from "@/lib/server/db";
import { anyEnRoute, runEscalations } from "@/lib/server/services";

export const dynamic = "force-dynamic";

/** Server-Sent Events: pushes real change notifications; the client refetches scoped state. */
export const GET = route(["volunteer", "responder", "dispatcher", "admin"], async ({ req }) => {
  const enc = new TextEncoder();
  let cleanup = () => {};
  const stream = new ReadableStream({
    start(controller) {
      const send = (event: string, data: unknown) => { try { controller.enqueue(enc.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`)); } catch {} };
      send("hello", { version: getDb().version });
      const onChange = (e: ChangeEvent) => send("change", e);
      bus.on("change", onChange);
      const hb = setInterval(() => { try { controller.enqueue(enc.encode(": hb\n\n")); } catch {} }, 15000);
      const sim = setInterval(() => { runEscalations(); if (anyEnRoute()) send("change", { version: getDb().version, kind: "tick" }); }, 8000);
      cleanup = () => { bus.off("change", onChange); clearInterval(hb); clearInterval(sim); try { controller.close(); } catch {} };
      req.signal.addEventListener("abort", cleanup);
    },
    cancel() { cleanup(); },
  });
  return new Response(stream, { headers: { "content-type": "text/event-stream", "cache-control": "no-cache, no-transform", connection: "keep-alive", "x-accel-buffering": "no" } });
});

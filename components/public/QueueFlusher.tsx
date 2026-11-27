"use client";
import { useEffect } from "react";
import { flushQueue } from "@/lib/client/offline";
import { useT } from "@/lib/i18n/provider";

/** Retries reports saved while offline: on load and whenever the connection returns. */
export function QueueFlusher() {
  const { t } = useT();
  useEffect(() => {
    const go = () => void flushQueue(t("offline.sent"));
    go(); window.addEventListener("online", go);
    const timer = setInterval(go, 30000);
    return () => { window.removeEventListener("online", go); clearInterval(timer); };
  }, [t]);
  return null;
}

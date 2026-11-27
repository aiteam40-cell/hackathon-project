import { toast } from "sonner";

const QUEUE = "resq:report-queue";
const DRAFT = "resq:report-draft";
export interface QueuedReport { payload: Record<string, unknown>; queuedAt: string }

const read = <T,>(k: string, fallback: T): T => { try { return JSON.parse(localStorage.getItem(k) ?? "null") ?? fallback; } catch { return fallback; } };
const write = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* storage unavailable (private mode / full) */ } };

export const loadDraft = () => read<Record<string, unknown> | null>(DRAFT, null);
export const saveDraft = (d: Record<string, unknown>) => write(DRAFT, d);
export const clearDraft = () => { try { localStorage.removeItem(DRAFT); } catch { /* ignore */ } };
export const queuedCount = () => read<QueuedReport[]>(QUEUE, []).length;
export function queueReport(payload: Record<string, unknown>) { write(QUEUE, [...read<QueuedReport[]>(QUEUE, []), { payload, queuedAt: new Date().toISOString() }]); }

/** Sends queued offline reports. A report is removed only after the server accepts it. */
export async function flushQueue(sentMsg: string): Promise<number> {
  const q = read<QueuedReport[]>(QUEUE, []); if (!q.length || !navigator.onLine) return 0;
  const left: QueuedReport[] = []; let sent = 0;
  for (const item of q) {
    try {
      const res = await fetch("/api/reports", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(item.payload) });
      if (res.ok) { const d = await res.json(); sent++; toast.success(`${sentMsg}: ${d.ref}`); } else if (res.status >= 500 || res.status === 429) left.push(item); // keep retryable failures; drop invalid ones
    } catch { left.push(item); }
  }
  write(QUEUE, left);
  return sent;
}

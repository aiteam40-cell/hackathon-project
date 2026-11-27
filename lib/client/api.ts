import { toast } from "sonner";

export class ApiFail extends Error { constructor(public status: number, message: string) { super(message); } }

export async function api<T = unknown>(url: string, opts: { method?: string; body?: unknown } = {}): Promise<T> {
  const res = await fetch(url, {
    method: opts.method ?? (opts.body ? "POST" : "GET"),
    headers: opts.body ? { "content-type": "application/json" } : undefined,
    body: opts.body ? JSON.stringify(opts.body) : undefined,
    cache: "no-store",
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiFail(res.status, (data as { error?: string }).error ?? `Request failed (${res.status})`);
  return data as T;
}

/** Runs a mutation with loading/success/error toasts. Returns true on success. */
export async function act(fn: () => Promise<unknown>, success?: string): Promise<boolean> {
  try { await fn(); if (success) toast.success(success); return true; }
  catch (e) { toast.error((e as Error).message); return false; }
}

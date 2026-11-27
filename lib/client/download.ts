import { toast } from "sonner";

export async function downloadExport(type: "incidents" | "assignments" | "audit") {
  try {
    const res = await fetch(`/api/export?type=${type}`);
    if (!res.ok) throw new Error((await res.json()).error ?? "Export failed");
    const blob = await res.blob(); const a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = `resq-${type}.csv`; a.click(); URL.revokeObjectURL(a.href);
    toast.success("Export downloaded");
  } catch (e) { toast.error((e as Error).message); }
}

export function downloadText(name: string, text: string, mime = "text/csv") {
  const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([text], { type: mime })); a.download = name; a.click(); URL.revokeObjectURL(a.href);
}

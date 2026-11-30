"use client";
import { useEffect, useState } from "react";
import { ClipboardCopy, Download, FileText } from "lucide-react";
import { toast } from "sonner";
import { Dialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/misc";
import { api } from "@/lib/client/api";
import { RichText } from "./CommandAssistant";

/** Auto-generated dispatcher handover report from live data — copy or download for the next shift. */
export function HandoverDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [text, setText] = useState<string | null>(null);
  useEffect(() => { if (!open) return; setText(null); api<{ text: string }>("/api/assist/ops", { body: { q: "handover" } }).then((r) => setText(r.text)).catch((e) => setText((e as Error).message)); }, [open]);
  const plain = (text ?? "").replace(/\*\*/g, "");
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()} title="Shift handover report" description="Generated from the live board just now. Review it before passing it on." className="max-w-2xl">
      <div className="max-h-[60vh] space-y-1 overflow-y-auto rounded-xl border border-line bg-bg2 p-4 text-sm text-muted">{text ? <RichText text={text} /> : <><Skeleton className="h-4 w-2/3" /><Skeleton className="h-4 w-full" /><Skeleton className="h-4 w-5/6" /></>}</div>
      <div className="mt-4 flex flex-wrap justify-end gap-2">
        <Button variant="ghost" onClick={onClose}>Close</Button>
        <Button variant="secondary" disabled={!text} onClick={() => { void navigator.clipboard?.writeText(plain); toast.success("Copied"); }}><ClipboardCopy className="h-4 w-4" />Copy</Button>
        <Button disabled={!text} onClick={() => { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([plain], { type: "text/plain" })); a.download = `resq-handover-${new Date().toISOString().slice(0, 16).replace(/[:T]/g, "-")}.txt`; a.click(); URL.revokeObjectURL(a.href); }}><Download className="h-4 w-4" />Download</Button>
      </div>
      <span className="hidden"><FileText /></span>
    </Dialog>
  );
}

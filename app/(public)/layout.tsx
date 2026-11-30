import { PublicHeader } from "@/components/public/PublicHeader";
import { QueueFlusher } from "@/components/public/QueueFlusher";
import { CitizenTabs } from "@/components/citizen/CitizenTabs";
export default function PublicLayout({ children }: { children: React.ReactNode }) {
  return <><a href="#main" className="sr-only z-50 rounded-md bg-brand px-3 py-2 text-white focus:not-sr-only focus:fixed focus:left-3 focus:top-3">Skip to main content</a><PublicHeader /><QueueFlusher /><div id="main" tabIndex={-1} className="overflow-x-clip">{children}</div><CitizenTabs /></>;
}

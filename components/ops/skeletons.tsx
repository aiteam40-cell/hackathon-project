import { Skeleton } from "@/components/ui/misc";
export const DashboardSkeleton = () => (
  <div aria-busy="true" aria-label="Loading dashboard">
    <Skeleton className="mb-2 h-8 w-72" /><Skeleton className="mb-6 h-4 w-96 max-w-full" />
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-6">{Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-32" />)}</div>
    <div className="mt-4 grid gap-4 xl:grid-cols-[1fr_380px]"><Skeleton className="h-[560px]" /><Skeleton className="h-[560px]" /></div>
  </div>
);
export const ListSkeleton = ({ rows = 6 }: { rows?: number }) => (
  <div className="space-y-2 p-4" aria-busy="true">{Array.from({ length: rows }).map((_, i) => <Skeleton key={i} className="h-14" />)}</div>
);
export const ChartSkeleton = () => <div className="grid gap-4 md:grid-cols-2" aria-busy="true">{Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-72" />)}</div>;

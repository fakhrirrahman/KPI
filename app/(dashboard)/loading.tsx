import { Skeleton } from "@/components/ui/skeleton";

export default function DashboardSectionLoading() {
  return (
    <div
      className="flex flex-col gap-5"
      aria-label="Memuat halaman..."
      aria-busy="true"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Skeleton className="h-9 w-56 rounded-[10px]" />
        <div className="flex items-center gap-2">
          <Skeleton className="h-10 w-28 rounded-[10px]" />
          <Skeleton className="h-10 w-36 rounded-[10px]" />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Skeleton className="h-28 w-full rounded-[14px]" />
        <Skeleton className="h-28 w-full rounded-[14px]" />
        <Skeleton className="h-28 w-full rounded-[14px]" />
        <Skeleton className="h-28 w-full rounded-[14px]" />
      </div>

      <Skeleton className="h-[420px] w-full rounded-[14px]" />
    </div>
  );
}

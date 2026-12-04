import { Skeleton } from "@/features/admin/ui/Page";

export default function OnlineStoreLoading() {
  return (
    <div className="fixed inset-0 z-40 flex flex-col bg-(--a-canvas)" aria-busy="true" aria-label="Loading the editor">
      <div className="flex h-14 items-center gap-3 border-b border-(--a-border) bg-(--a-surface) px-3">
        <Skeleton className="size-8" />
        <Skeleton className="h-4 w-28" />
        <Skeleton className="ml-auto h-8 w-20" />
        <Skeleton className="h-8 w-20" />
      </div>
      <div className="grid min-h-0 flex-1 lg:grid-cols-[248px_minmax(0,1fr)_360px]">
        <div className="flex flex-col gap-2 border-r border-(--a-border) bg-(--a-surface) p-4">
          {Array.from({ length: 10 }, (_, index) => (
            <Skeleton key={index} className="h-8 w-full" />
          ))}
        </div>
        <div className="hidden bg-[#e9e4da] p-6 lg:block">
          <Skeleton className="h-full w-full" />
        </div>
        <div className="hidden flex-col gap-4 border-l border-(--a-border) bg-(--a-surface) p-5 lg:flex">
          <Skeleton className="h-5 w-32" />
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-40 w-full" />
        </div>
      </div>
    </div>
  );
}

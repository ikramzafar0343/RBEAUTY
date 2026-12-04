import { Card } from "./Card";
import { AdminPage, Skeleton } from "./Page";

function Busy({ label }: { label: string }) {
  return <span className="sr-only" role="status">{label}</span>;
}

function HeaderSkeleton() {
  return (
    <div className="mb-6 flex items-end justify-between gap-4">
      <div>
        <Skeleton className="h-7 w-44" />
        <Skeleton className="mt-2 h-4 w-72 max-w-[60vw]" />
      </div>
      <Skeleton className="h-9 w-32" />
    </div>
  );
}

export function IndexPageSkeleton() {
  return (
    <AdminPage>
      <Busy label="Loading page" />
      <HeaderSkeleton />
      <Card>
        <div className="flex gap-4 px-5 pt-4">
          {["w-14", "w-20", "w-16", "w-24"].map((width) => (
            <Skeleton key={width} className={`h-5 ${width}`} />
          ))}
        </div>
        <div className="px-4 py-3">
          <Skeleton className="h-9 w-full" />
        </div>
        <div className="border-t border-(--a-border)">
          {Array.from({ length: 7 }, (_, index) => (
            <div key={index} className="flex items-center gap-4 border-b border-(--a-border) px-5 py-3.5 last:border-b-0">
              <Skeleton className="size-10 shrink-0 rounded-[8px]" />
              <Skeleton className="h-4 flex-1" />
              <Skeleton className="hidden h-4 w-24 sm:block" />
              <Skeleton className="h-5 w-20 rounded-full" />
            </div>
          ))}
        </div>
      </Card>
    </AdminPage>
  );
}

export function DashboardSkeleton() {
  return (
    <AdminPage>
      <Busy label="Loading dashboard" />
      <HeaderSkeleton />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        {Array.from({ length: 5 }, (_, index) => (
          <Card key={index} className="p-4">
            <Skeleton className="h-3.5 w-20" />
            <Skeleton className="mt-3 h-7 w-24" />
          </Card>
        ))}
      </div>
      <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <Card className="h-80" />
        <Card className="h-80" />
      </div>
    </AdminPage>
  );
}

export function DetailPageSkeleton() {
  return (
    <AdminPage>
      <Busy label="Loading details" />
      <HeaderSkeleton />
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
        <div className="flex flex-col gap-5">
          <Card className="h-72" />
          <Card className="h-48" />
        </div>
        <div className="flex flex-col gap-5">
          <Card className="h-44" />
          <Card className="h-56" />
        </div>
      </div>
    </AdminPage>
  );
}

export function EditorSkeleton() {
  return (
    <div className="flex min-h-[calc(100dvh-var(--a-topbar-h))] flex-col">
      <Busy label="Loading the storefront editor" />
      <div className="flex h-14 items-center justify-between border-b border-(--a-border) bg-(--a-surface) px-4">
        <Skeleton className="h-5 w-40" />
        <Skeleton className="h-9 w-28" />
      </div>
      <div className="grid flex-1 lg:grid-cols-[260px_minmax(0,1fr)_340px]">
        <div className="hidden flex-col gap-2 border-r border-(--a-border) bg-(--a-surface) p-3 lg:flex">
          {Array.from({ length: 10 }, (_, index) => (
            <Skeleton key={index} className="h-8 w-full" />
          ))}
        </div>
        <div className="p-6">
          <Skeleton className="mx-auto h-full min-h-96 w-full max-w-5xl rounded-[12px]" />
        </div>
        <div className="hidden flex-col gap-3 border-l border-(--a-border) bg-(--a-surface) p-4 lg:flex">
          {Array.from({ length: 6 }, (_, index) => (
            <Skeleton key={index} className="h-10 w-full" />
          ))}
        </div>
      </div>
    </div>
  );
}

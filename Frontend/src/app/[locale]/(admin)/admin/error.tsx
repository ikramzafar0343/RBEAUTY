"use client";

import { RefreshCw, TriangleAlert } from "lucide-react";

import { Button, ButtonLink } from "@/features/admin/ui/Button";
import { Card } from "@/features/admin/ui/Card";
import { AdminPage } from "@/features/admin/ui/Page";

/** Server failures are already logged with this digest; the boundary shows it as a support reference. */
export default function AdminError({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  return (
    <AdminPage width="narrow">
      <Card className="mx-auto mt-10 max-w-lg px-8 py-10 text-center">
        <span className="mx-auto mb-4 grid size-12 place-items-center rounded-full bg-(--a-danger-soft) text-(--a-danger)">
          <TriangleAlert aria-hidden="true" className="size-5" />
        </span>
        <h1 className="text-[18px] font-semibold">This page couldn&apos;t load</h1>
        <p className="mt-2 text-[14px] text-(--a-fg-2)">
          The store server didn&apos;t answer as expected. Your data is safe — try again in a moment.
        </p>
        {error.digest ? (
          <p className="mt-3 font-mono text-[12px] text-(--a-fg-3)">Reference: {error.digest}</p>
        ) : null}
        <div className="mt-6 flex justify-center gap-2">
          <ButtonLink href="/admin" variant="secondary">
            Go to Home
          </ButtonLink>
          <Button variant="primary" onClick={() => retry()}>
            <RefreshCw aria-hidden="true" />
            Try again
          </Button>
        </div>
      </Card>
    </AdminPage>
  );
}

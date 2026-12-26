"use client";

import { Download } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { SESSION_EXPIRED_MESSAGE } from "@/features/admin/model/actionResult";

import { Button } from "./Button";
import { notifySessionExpired } from "./notifyFailure";

/** Downloads a CSV from a BFF route; problems are shown as a toast instead of a broken file. */
export function ExportButton({ href, fileName }: { href: string; fileName: string }) {
  const [pending, setPending] = useState(false);

  const download = async () => {
    setPending(true);
    try {
      const response = await fetch(href, { cache: "no-store" });
      if (response.status === 401) {
        notifySessionExpired(SESSION_EXPIRED_MESSAGE);
        return;
      }
      if (!response.ok) {
        const body = (await response.json().catch(() => ({}))) as { error?: string };
        toast.error(body.error ?? "The export did not work. Try again in a moment.");
        return;
      }
      const url = URL.createObjectURL(await response.blob());
      const link = document.createElement("a");
      link.href = url;
      link.download = fileName;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
    } catch {
      toast.error("The export did not work: no connection. Try again.");
    } finally {
      setPending(false);
    }
  };

  return (
    <Button variant="secondary" disabled={pending} aria-busy={pending || undefined} onClick={() => void download()}>
      <Download aria-hidden="true" />
      {pending ? "Preparing…" : "Export CSV"}
    </Button>
  );
}

"use client";

import { Printer } from "lucide-react";

import { Button } from "@/features/admin/ui/Button";

export function PrintOrderButton() {
  return (
    <Button variant="secondary" className="print:hidden" onClick={() => window.print()}>
      <Printer aria-hidden="true" />
      Print
    </Button>
  );
}

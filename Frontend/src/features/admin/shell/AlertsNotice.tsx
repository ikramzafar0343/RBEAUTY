"use client";

import { TriangleAlert } from "lucide-react";
import { useState } from "react";

import { deliveryProblems } from "@/features/admin/model/alerts";
import { Button } from "@/features/admin/ui/Button";

import { useAdminAlerts } from "./AdminAlertsProvider";

/** Warns on every admin page when customers or staff are not getting their notifications. */
export function AlertsNotice() {
  const { alerts, stale } = useAdminAlerts();
  const [hidden, setHidden] = useState("");
  const problems = deliveryProblems(alerts);
  if (stale) {
    problems.push({
      id: "stale",
      title: "New orders and messages can't be checked right now.",
      help: "The numbers in the menu may be out of date. Check your connection, then reload this page.",
    });
  }
  // Hidden until another kind of problem appears (or the page is reloaded); a changed count is not new.
  const signature = problems.map((item) => item.id).join("|");
  if (problems.length === 0 || hidden === signature) {
    return null;
  }
  return (
    <section
      role="status"
      aria-label="Notification problems"
      className="flex items-start gap-3 border-b border-(--a-border) bg-(--a-warning-soft) px-4 py-3 text-[13px] sm:px-5 print:hidden"
    >
      <TriangleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-(--a-warning)" />
      <ul className="flex min-w-0 flex-1 flex-col gap-2">
        {problems.map((item) => (
          <li key={item.id}>
            <strong className="font-semibold">{item.title}</strong> <span className="text-(--a-fg-2)">{item.help}</span>
          </li>
        ))}
      </ul>
      <Button variant="secondary" size="sm" onClick={() => setHidden(signature)}>
        Hide
      </Button>
    </section>
  );
}

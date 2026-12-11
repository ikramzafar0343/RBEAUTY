import type { BadgeTone } from "@/features/admin/ui/Badge";

export const INBOX_TABS = [
  { id: "waiting", label: "Waiting" },
  { id: "mine", label: "Mine" },
  { id: "open", label: "All open" },
  { id: "assistant", label: "With assistant" },
  { id: "resolved", label: "Solved" },
] as const;

export type InboxTabId = (typeof INBOX_TABS)[number]["id"];

export const STATUS_LABEL: Record<string, { label: string; tone: BadgeTone }> = {
  bot: { label: "Assistant", tone: "neutral" },
  waiting: { label: "Waiting", tone: "danger" },
  assigned: { label: "Open", tone: "info" },
  waiting_customer: { label: "Waiting on customer", tone: "warning" },
  resolved: { label: "Solved", tone: "success" },
  closed: { label: "Closed", tone: "neutral" },
};

export const REASON_LABEL: Record<string, string> = {
  requested: "Asked for a person",
  complaint: "Unhappy customer",
  threshold: "Assistant limit reached",
  assistant_off: "Assistant off",
  unsolved: "Answer didn't help",
};

export function relativeTime(iso: string): string {
  const minutes = Math.round((Date.now() - new Date(iso).getTime()) / 60_000);
  if (minutes < 1) {
    return "now";
  }
  if (minutes < 60) {
    return `${minutes}m`;
  }
  const hours = Math.round(minutes / 60);
  return hours < 24 ? `${hours}h` : `${Math.round(hours / 24)}d`;
}

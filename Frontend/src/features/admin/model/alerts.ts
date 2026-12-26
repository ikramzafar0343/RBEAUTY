export type DeliveryChannel = { configured: boolean; failed: number; skipped: number; stuck: number };

/** What the admin shell polls. `delivery` is null for roles that do not handle orders. */
export type AdminAlerts = {
  orders: number;
  messages: number;
  chats: number;
  delivery: { days: number; email: DeliveryChannel; whatsapp: DeliveryChannel } | null;
};

export type DeliveryProblem = { id: string; title: string; help: string };

function countOf(count: number, noun: string): string {
  return `${count} ${noun}${count === 1 ? "" : "s"}`;
}

/** Badge number for a menu entry, by its navigation id. */
export function badgeCount(alerts: AdminAlerts | null, itemId: string): number {
  if (!alerts) {
    return 0;
  }
  switch (itemId) {
    case "orders":
      return alerts.orders;
    case "messages":
      return alerts.messages;
    case "support":
      return alerts.chats;
    default:
      return 0;
  }
}

export function totalAlerts(alerts: AdminAlerts | null): number {
  return alerts ? alerts.orders + alerts.messages + alerts.chats : 0;
}

/** "(3) Orders": replaces an earlier count, and removes it when nothing is waiting. */
export function titleWithCount(title: string, count: number): string {
  const plain = title.replace(/^\(\d+\+?\) /, "");
  return count > 0 ? `(${count > 99 ? "99+" : count}) ${plain}` : plain;
}

/** Notifications that are not reaching anyone, in plain words with the next step. */
export function deliveryProblems(alerts: AdminAlerts | null): DeliveryProblem[] {
  if (!alerts?.delivery) {
    return [];
  }
  const { days, email, whatsapp } = alerts.delivery;
  const problems: DeliveryProblem[] = [];
  const lastDays = `in the last ${days} days`;
  if (!email.configured) {
    problems.push({
      id: "email-off",
      title:
        email.skipped > 0
          ? `Emails are switched off: ${countOf(email.skipped, "email")} not sent ${lastDays}.`
          : "Emails are switched off: order, account and message emails are not sent.",
      help: "Ask whoever runs your server to fill in SMTP_HOST, SMTP_PORT, SMTP_USER and SMTP_PASS in the backend settings and restart it.",
    });
  } else if (email.failed + email.skipped > 0) {
    problems.push({
      id: "email-failed",
      title: `${countOf(email.failed + email.skipped, "email")} could not be delivered ${lastDays}.`,
      help: "Check that the mailbox password and SMTP settings on the server are still valid, then contact the affected customers yourself: these emails are not sent again.",
    });
  }
  if (whatsapp.failed + whatsapp.skipped > 0) {
    problems.push({
      id: "whatsapp-failed",
      title: whatsapp.configured
        ? `${countOf(whatsapp.failed + whatsapp.skipped, "WhatsApp message")} not sent ${lastDays}.`
        : "WhatsApp is not connected: WhatsApp messages are not sent.",
      help: whatsapp.configured
        ? "Check that the WhatsApp account is still connected and its access token on the server is valid. These messages are not sent again."
        : "Ask whoever runs your server to add the WhatsApp settings to the backend, or contact customers by email.",
    });
  }
  const stuck = email.stuck + whatsapp.stuck;
  if (stuck > 0) {
    problems.push({
      id: "stuck",
      title: `${countOf(stuck, "notification")} waiting for more than 15 minutes.`,
      help: "The background worker on the server may have stopped. Ask whoever runs your server to restart it; waiting notifications are then sent.",
    });
  }
  return problems;
}

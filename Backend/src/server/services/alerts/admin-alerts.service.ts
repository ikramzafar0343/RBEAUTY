import { hasPermission, type Role } from "@/constants/roles";
import { adminAlertsRepository, type DeliveryCounts } from "@/server/database/repositories/alerts/admin-alerts.repository";
import { isMailConfigured } from "@/server/mail/mailer";
import { configuredWhatsAppProvider } from "@/server/messaging/whatsapp";
import { OUTBOX_TOPICS } from "@/server/notifications/outbox-messages";

const DELIVERY_WINDOW_DAYS = 7;

function channel(rows: readonly DeliveryCounts[], topic: string, configured: boolean) {
  const row = rows.find((item) => item.topic === topic);
  return { configured, failed: row?.failed ?? 0, skipped: row?.skipped ?? 0, stuck: row?.stuck ?? 0 };
}

/**
 * Everything the admin shell polls, in one read. Areas the role cannot open are 0/null. Delivery
 * reports only counts and on/off flags: never credentials, addresses or provider errors.
 */
export async function getAdminAlerts(role: Role) {
  const canOrders = hasPermission(role, "MANAGE_ORDERS");
  const canSupport = hasPermission(role, "MANAGE_SUPPORT");
  const [orders, messages, chats, undelivered] = await Promise.all([
    canOrders ? adminAlertsRepository.ordersToFulfil() : 0,
    canOrders ? adminAlertsRepository.newMessages() : 0,
    canSupport ? adminAlertsRepository.chatsToAnswer() : 0,
    canOrders ? adminAlertsRepository.undelivered(DELIVERY_WINDOW_DAYS) : null,
  ]);
  return {
    orders,
    messages,
    chats,
    delivery: undelivered && {
      days: DELIVERY_WINDOW_DAYS,
      email: channel(undelivered, OUTBOX_TOPICS.EMAIL, isMailConfigured()),
      whatsapp: channel(undelivered, OUTBOX_TOPICS.WHATSAPP, configuredWhatsAppProvider() !== null),
    },
  };
}

import { brandName } from "@/constants/brand";
import { getEnv } from "@/lib/env";
import {
  businessOrderMessage,
  customerOrderMessage,
  orderEmailText,
  shopOrderAlertEmail,
  shopWhatsAppDigits,
} from "@/server/notifications/order-messages";
import { OUTBOX_TOPICS, type OutboxEntry } from "@/server/notifications/outbox-messages";
import type { OrderRecord } from "@/types/order";

/**
 * The four "order placed" notifications, rendered once at checkout so retries resend exactly the
 * same content. Written to the outbox inside the order transaction.
 */
export function orderPlacedNotifications(order: OrderRecord, supportPhone: string | null): OutboxEntry[] {
  const env = getEnv();
  const aggregate = { aggregateType: "sales_order", aggregateId: order.id } as const;
  return [
    {
      ...aggregate,
      topic: OUTBOX_TOPICS.EMAIL,
      payload: {
        to: order.email,
        subject: `${brandName} order ${order.orderNumber}`,
        text: orderEmailText(order, env.APP_URL, supportPhone),
        replyTo: env.SUPPORT_EMAIL,
      },
    },
    {
      ...aggregate,
      topic: OUTBOX_TOPICS.EMAIL,
      payload: {
        to: env.SUPPORT_EMAIL,
        subject: `New ${brandName} order ${order.orderNumber}`,
        text: shopOrderAlertEmail(order, supportPhone),
        replyTo: null,
      },
    },
    { ...aggregate, topic: OUTBOX_TOPICS.WHATSAPP, payload: { to: order.phone, body: customerOrderMessage(order, supportPhone) } },
    { ...aggregate, topic: OUTBOX_TOPICS.WHATSAPP, payload: { to: shopWhatsAppDigits(), body: businessOrderMessage(order) } },
  ];
}

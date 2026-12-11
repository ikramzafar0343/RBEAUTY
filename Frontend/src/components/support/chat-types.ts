/** Browser-side shapes of the /bff/support responses (the BFF validated them upstream). */
export type ChatAttachment = { id: string; fileName: string; mimeType: string; sizeBytes: number };

export type ChatProduct = { id: string; title: string; price: number; currency: string; image: string | null; inStock: boolean };
export type ChatOrder = { orderNumber: string; status: string; paymentStatus: string; trackingNumber: string | null; trackingUrl: string | null };
export type QuickReply = { label: string; text: string };

export type ChatPayload = {
  intent?: string;
  products?: ChatProduct[];
  order?: ChatOrder | null;
  quickReplies?: QuickReply[];
  /** In-shop link under the products, e.g. "See all Clippers & Trimmers". */
  link?: { href: string; label: string } | null;
};

export type ChatMessage = {
  id: string;
  clientMessageId: string | null;
  author: "customer" | "assistant" | "staff" | "system";
  staffName: string;
  body: string;
  payload: unknown;
  createdAt: string;
  attachments: ChatAttachment[];
  /** Local only: optimistic message not yet confirmed by the server. */
  pending?: boolean;
  failed?: boolean;
};

export type ChatConversation = {
  id: string;
  status: string;
  customerName: string;
  customerEmail: string;
  assigneeName: string | null;
  rating: string | null;
  staffReadAt: string | null;
  customerReadAt: string | null;
};

export type ChatConfig = { widgetEnabled: boolean; assistantEnabled: boolean; greeting: string; quickReplies: QuickReply[] };

export function payloadOf(message: ChatMessage): ChatPayload {
  return message.payload && typeof message.payload === "object" ? (message.payload as ChatPayload) : {};
}

/** Merge server messages into the list: replaces optimistic copies (same clientMessageId) and skips duplicates. */
export function mergeMessages(current: readonly ChatMessage[], incoming: readonly ChatMessage[]): ChatMessage[] {
  const byId = new Set(incoming.map((message) => message.id));
  const byClient = new Set(incoming.map((message) => message.clientMessageId).filter(Boolean));
  const kept = current.filter((message) => !byId.has(message.id) && !(message.clientMessageId && byClient.has(message.clientMessageId)));
  return [...kept, ...incoming].sort((left, right) => {
    if (left.pending !== right.pending) {
      return left.pending ? 1 : -1;
    }
    return left.createdAt.localeCompare(right.createdAt);
  });
}

export function lastServerId(messages: readonly ChatMessage[]): string | undefined {
  for (let index = messages.length - 1; index >= 0; index -= 1) {
    const message = messages[index];
    if (message && !message.pending) {
      return message.id;
    }
  }
  return undefined;
}

export type StagedFile = { key: string; name: string; previewUrl: string | null; attachment: ChatAttachment | null; error: string | null };

"use client";

import Link from "next/link";

import { IconFile } from "@/components/icons/ui-icons";
import { type ChatAttachment, type ChatMessage, payloadOf, type QuickReply } from "@/components/support/chat-types";
import { formatMoney } from "@/constants/commerce";
import { cn } from "@/lib/cn";

const TIME = new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" });

function Attachment({ file, base }: { file: ChatAttachment; base: string }) {
  const href = `${base}/${file.id}`;
  if (file.mimeType.startsWith("image/")) {
    return (
      <a href={href} target="_blank" rel="noopener" className="support-chat-photo">
        {/* Private, cookie-scoped file served by the BFF: next/image cannot fetch it. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={href} alt={file.fileName} loading="lazy" />
      </a>
    );
  }
  return (
    <a href={`${href}?download`} className="support-chat-file">
      <IconFile className="size-4 shrink-0" />
      <span className="truncate">{file.fileName}</span>
      <span className="support-chat-file-size">{Math.max(1, Math.round(file.sizeBytes / 1024))} KB</span>
    </a>
  );
}

function Extras({ message, onQuickReply }: { message: ChatMessage; onQuickReply: ((reply: QuickReply) => void) | undefined }) {
  const payload = payloadOf(message);
  return (
    <>
      {payload.order ? (
        <dl className="support-chat-order">
          <div>
            <dt>Order</dt>
            <dd>{payload.order.orderNumber}</dd>
          </div>
          <div>
            <dt>Status</dt>
            <dd>{payload.order.status}</dd>
          </div>
          <div>
            <dt>Payment</dt>
            <dd>{payload.order.paymentStatus}</dd>
          </div>
          {payload.order.trackingUrl ? (
            <a href={payload.order.trackingUrl} target="_blank" rel="noopener noreferrer" className="support-chat-link">
              Track parcel{payload.order.trackingNumber ? ` ${payload.order.trackingNumber}` : ""}
            </a>
          ) : null}
        </dl>
      ) : null}
      {payload.products && payload.products.length > 0 ? (
        <ul className="support-chat-products">
          {payload.products.map((product) => (
            <li key={product.id}>
              <Link href={`/product/${product.id}`} className="support-chat-product">
                {product.image ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={product.image} alt="" loading="lazy" />
                ) : (
                  <span className="support-chat-product-blank" aria-hidden="true" />
                )}
                <span className="support-chat-product-name">{product.title}</span>
                <span className="support-chat-product-price">
                  {formatMoney(product.price, product.currency)}
                  {product.inStock ? "" : " · out of stock"}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      ) : null}
      {payload.link && /^\/(?!\/)/.test(payload.link.href) ? (
        <Link href={payload.link.href} className="support-chat-link support-chat-see-all">
          {payload.link.label} →
        </Link>
      ) : null}
      {onQuickReply && payload.quickReplies && payload.quickReplies.length > 0 ? (
        <div className="support-chat-quick">
          {payload.quickReplies.map((reply) => (
            <button key={reply.label} type="button" onClick={() => onQuickReply(reply)}>
              {reply.label}
            </button>
          ))}
        </div>
      ) : null}
    </>
  );
}

/** One chat line. Quick replies are offered only on the latest assistant message. */
export function ChatBubble({
  message,
  fileBase,
  onQuickReply,
  onRetry,
  perspective = "customer",
}: {
  message: ChatMessage;
  perspective?: "customer" | "staff" | undefined;
  fileBase: string;
  onQuickReply?: ((reply: QuickReply) => void) | undefined;
  onRetry?: (() => void) | undefined;
}) {
  if (message.author === "system") {
    return <p className="support-chat-system">{message.body}</p>;
  }
  const mine = message.author === (perspective === "staff" ? "staff" : "customer");
  const who =
    message.author === "staff"
      ? message.staffName || "Support"
      : message.author === "assistant"
        ? "RBEAUTY assistant"
        : perspective === "staff"
          ? "Customer"
          : null;
  return (
    <div className={cn("support-chat-row", mine && "is-mine")}>
      {who ? <span className="support-chat-who">{who}</span> : null}
      <div className={cn("support-chat-bubble", message.failed && "is-failed")}>
        {message.body ? <p>{message.body}</p> : null}
        {message.attachments.map((file) => (
          <Attachment key={file.id} file={file} base={fileBase} />
        ))}
        <Extras message={message} onQuickReply={onQuickReply} />
      </div>
      <span className="support-chat-meta">
        {message.failed ? (
          <button type="button" className="support-chat-link" onClick={onRetry}>
            Not sent · tap to retry
          </button>
        ) : message.pending ? (
          "Sending…"
        ) : (
          TIME.format(new Date(message.createdAt))
        )}
      </span>
    </div>
  );
}

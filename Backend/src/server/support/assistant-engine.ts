/**
 * Built-in support assistant (Layer 1): keyword intents, the admin FAQ and live store data.
 * Pure — all store access is injected — so it is unit-testable and never calls the internet.
 */
export type AssistantProduct = { id: string; title: string; price: number; currency: string; image: string | null; inStock: boolean };
export type AssistantOrder = { orderNumber: string; status: string; paymentStatus: string; trackingNumber: string | null; trackingUrl: string | null };
export type AssistantFaq = { question: string; phrasings: readonly string[]; answer: string };

export type AssistantDeps = {
  readonly faq: readonly AssistantFaq[];
  readonly searchProducts: (query: string) => Promise<readonly AssistantProduct[]>;
  readonly lookupOrder: (orderNumber: string, email: string) => Promise<AssistantOrder | null>;
  readonly deliveryText: () => Promise<string>;
  readonly paymentText: () => Promise<string>;
};

export type QuickReply = { label: string; text: string };

export type AssistantReply =
  | { kind: "handoff"; reason: "requested" | "complaint"; body: string }
  | { kind: "answer"; intent: string; body: string; products?: readonly AssistantProduct[]; order?: AssistantOrder; quickReplies?: readonly QuickReply[] }
  | { kind: "unmatched"; body: string; quickReplies: readonly QuickReply[] };

export const DEFAULT_QUICK_REPLIES: readonly QuickReply[] = [
  { label: "Track my order", text: "Where is my order?" },
  { label: "Delivery", text: "How does delivery work?" },
  { label: "Payment", text: "How can I pay?" },
  { label: "Find a product", text: "I am looking for a clipper" },
  { label: "Talk to a person", text: "I want to talk to a person" },
];

const STOPWORDS = new Set(
  "a an the i me my we you your is are am do does did can could would will to of for in on at with and or but it this that be have has hi hello hey please want need looking find show any some about what which how where when who".split(" "),
);
const ORDER_NUMBER = /\b([A-Z]{2,5}-\d{6}-[0-9A-Z]{6})\b/i;
const EMAIL = /[^\s@<>()]+@[^\s@<>()]+\.[a-z]{2,}/i;

export function tokens(text: string): string[] {
  return text
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^\p{L}\p{N}\s-]/gu, " ")
    .split(/\s+/)
    .filter((word) => word.length > 1);
}

/** Edit distance ≤ 1 (typo tolerance for longer words). */
function nearlyEqual(a: string, b: string): boolean {
  if (a === b) {
    return true;
  }
  if (Math.min(a.length, b.length) < 5 || Math.abs(a.length - b.length) > 1) {
    return false;
  }
  let i = 0;
  let j = 0;
  let edits = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      i += 1;
      j += 1;
      continue;
    }
    edits += 1;
    if (edits > 1) {
      return false;
    }
    if (a.length > b.length) {
      i += 1;
    } else if (b.length > a.length) {
      j += 1;
    } else {
      i += 1;
      j += 1;
    }
  }
  return edits + (a.length - i) + (b.length - j) <= 1;
}

function mentions(words: readonly string[], keywords: readonly string[]): boolean {
  return keywords.some((keyword) =>
    keyword.includes(" ") ? words.join(" ").includes(keyword) : words.some((word) => nearlyEqual(word, keyword)),
  );
}

const HANDOFF_WORDS = ["human", "person", "agent", "representative", "someone", "staff", "talk to", "speak to", "call me"];
const COMPLAINT_WORDS = ["complaint", "refund", "damaged", "broken", "wrong item", "missing", "scam", "terrible", "worst", "angry", "fraud"];
const GREETINGS = ["hi", "hello", "hey", "salam", "assalam", "aoa", "good morning", "good evening"];
const ORDER_WORDS = ["order", "track", "tracking", "parcel", "package", "status", "where is my"];
const DELIVERY_WORDS = ["delivery", "deliver", "shipping", "ship", "courier", "arrive", "dispatch"];
const PAYMENT_WORDS = ["pay", "payment", "card", "cash", "cod", "stripe", "visa", "mastercard"];

function scoreFaq(words: readonly string[], text: string, faq: AssistantFaq): number {
  const lower = text.toLowerCase();
  if (faq.phrasings.some((phrase) => phrase.trim().length > 2 && lower.includes(phrase.trim().toLowerCase()))) {
    return 1;
  }
  const target = new Set(tokens(`${faq.question} ${faq.phrasings.join(" ")}`).filter((word) => !STOPWORDS.has(word)));
  const meaningful = words.filter((word) => !STOPWORDS.has(word));
  if (meaningful.length === 0 || target.size === 0) {
    return 0;
  }
  const hits = meaningful.filter((word) => [...target].some((candidate) => nearlyEqual(word, candidate))).length;
  return hits / meaningful.length;
}

/** Answers one customer message. Never invents store facts: everything comes from `deps`. */
export async function answerCustomer(text: string, deps: AssistantDeps): Promise<AssistantReply> {
  const words = tokens(text);
  if (mentions(words, COMPLAINT_WORDS)) {
    return { kind: "handoff", reason: "complaint", body: "I'm sorry about that. I'm passing this to our team so a person can sort it out with you." };
  }
  if (mentions(words, HANDOFF_WORDS)) {
    return { kind: "handoff", reason: "requested", body: "Sure — connecting you to the RBEAUTY team now." };
  }
  const orderNumber = ORDER_NUMBER.exec(text)?.[1]?.toUpperCase();
  const email = EMAIL.exec(text)?.[0]?.toLowerCase();
  if (orderNumber && email) {
    const order = await deps.lookupOrder(orderNumber, email);
    return order
      ? { kind: "answer", intent: "order_status", body: `Here is the latest on order ${order.orderNumber}.`, order }
      : { kind: "answer", intent: "order_status", body: "I couldn't find an order with that number and email. Please check both and send them again." };
  }
  if (orderNumber || mentions(words, ORDER_WORDS)) {
    return {
      kind: "answer",
      intent: "order_status",
      body: "I can check that. Please send your order number (for example MSF-261211-ABC123) and the email you used at checkout, in one message.",
    };
  }
  const bestFaq = deps.faq
    .map((faq) => ({ faq, score: scoreFaq(words, text, faq) }))
    .sort((a, b) => b.score - a.score)[0];
  if (bestFaq && bestFaq.score >= 0.6) {
    return { kind: "answer", intent: "faq", body: bestFaq.faq.answer };
  }
  if (mentions(words, DELIVERY_WORDS)) {
    return { kind: "answer", intent: "delivery", body: await deps.deliveryText() };
  }
  if (mentions(words, PAYMENT_WORDS)) {
    return { kind: "answer", intent: "payment", body: await deps.paymentText() };
  }
  if (words.length > 0 && words.every((word) => GREETINGS.includes(word) || STOPWORDS.has(word))) {
    return { kind: "answer", intent: "greeting", body: "Hi! What can I help you with today?", quickReplies: DEFAULT_QUICK_REPLIES };
  }
  const query = words.filter((word) => !STOPWORDS.has(word)).join(" ").slice(0, 80);
  if (query.length >= 2) {
    const products = await deps.searchProducts(query);
    if (products.length > 0) {
      return { kind: "answer", intent: "product", body: "Here is what I found in the shop:", products: products.slice(0, 4) };
    }
  }
  if (bestFaq && bestFaq.score >= 0.4) {
    return { kind: "answer", intent: "faq", body: bestFaq.faq.answer };
  }
  return {
    kind: "unmatched",
    body: "I'm not sure I understood that. You can pick a topic below, rephrase, or talk to a person.",
    quickReplies: DEFAULT_QUICK_REPLIES,
  };
}

/** Removes emails, phone numbers and order numbers before text is sent to an outside AI provider. */
export function redactPersonalData(text: string): string {
  return text
    .replace(new RegExp(EMAIL.source, "gi"), "[email]")
    .replace(new RegExp(ORDER_NUMBER.source, "gi"), "[order number]")
    .replace(/\+?\d[\d\s().-]{6,}\d/g, "[phone]");
}

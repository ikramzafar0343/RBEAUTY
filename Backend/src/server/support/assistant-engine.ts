/**
 * Built-in support assistant (Layer 1): keyword intents, the admin FAQ and live store data.
 * Pure — all store access is injected — so it is unit-testable and never calls the internet.
 */
export type AssistantProduct = { id: string; title: string; price: number; currency: string; image: string | null; inStock: boolean };
export type AssistantOrder = { orderNumber: string; status: string; paymentStatus: string; trackingNumber: string | null; trackingUrl: string | null };
export type AssistantFaq = { question: string; phrasings: readonly string[]; answer: string };
export type AssistantCategory = { slug: string; label: string };
export type AssistantLink = { href: string; label: string };

export type AssistantDeps = {
  readonly faq: readonly AssistantFaq[];
  readonly searchProducts: (query: string) => Promise<readonly AssistantProduct[]>;
  /** Active shop categories that have published products, in shop order. */
  readonly listCategories: () => Promise<readonly AssistantCategory[]>;
  readonly productsInCategory: (slug: string) => Promise<readonly AssistantProduct[]>;
  readonly lookupOrder: (orderNumber: string, email: string) => Promise<AssistantOrder | null>;
  readonly deliveryText: () => Promise<string>;
  readonly paymentText: () => Promise<string>;
};

export type QuickReply = { label: string; text: string };

/** Guided product finder: "Find a product" → pick a category → products from it. */
const FIND_PRODUCT_TEXT = "I'd like to find a product";
const SOMETHING_ELSE_TEXT = "I'm looking for something else";
const CATEGORY_PREFIX = "Show me ";
/** Steps of the finder; they guide rather than answer, so they don't count toward the hand-off limit. */
export const NAVIGATION_INTENTS: ReadonlySet<string> = new Set(["product_browse", "product_describe"]);

export type AssistantReply =
  | { kind: "handoff"; reason: "requested" | "complaint"; body: string }
  | {
      kind: "answer";
      intent: string;
      body: string;
      products?: readonly AssistantProduct[];
      order?: AssistantOrder;
      quickReplies?: readonly QuickReply[];
      link?: AssistantLink;
    }
  | { kind: "unmatched"; body: string; quickReplies: readonly QuickReply[] };

export const DEFAULT_QUICK_REPLIES: readonly QuickReply[] = [
  { label: "Track my order", text: "Where is my order?" },
  { label: "Delivery", text: "How does delivery work?" },
  { label: "Payment", text: "How can I pay?" },
  { label: "Find a product", text: FIND_PRODUCT_TEXT },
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

const BROWSE_NOUNS = new Set(["product", "products", "browse", "catalog", "catalogue", "shop", "shopping", "items", "range", "gear"]);
const BROWSE_FILLER = new Set([...BROWSE_NOUNS, "like", "buy", "see", "view", "recommend", "suggest", "would", "all", "your"]);
const BROWSE_MORE: QuickReply = { label: "Browse categories", text: FIND_PRODUCT_TEXT };
const SOMETHING_ELSE: QuickReply = { label: "Something else", text: SOMETHING_ELSE_TEXT };
const PERSON: QuickReply = { label: "Talk to a person", text: "I want to talk to a person" };

function meaningful(words: readonly string[]): string[] {
  return words.filter((word) => !STOPWORDS.has(word));
}

/** "Find a product", "show me your products", "browse the shop" — a request to browse, naming nothing specific. */
function isBrowseRequest(words: readonly string[]): boolean {
  const rest = meaningful(words);
  return rest.some((word) => BROWSE_NOUNS.has(word)) && rest.every((word) => BROWSE_FILLER.has(word));
}

function isSomethingElse(words: readonly string[]): boolean {
  const rest = meaningful(words);
  return rest.length === 2 && rest.includes("something") && rest.includes("else");
}

/** A category picked from the finder ("Show me Clippers & Trimmers") or named in full. */
function matchCategory(text: string, categories: readonly AssistantCategory[]): AssistantCategory | null {
  const words = meaningful(tokens(text.startsWith(CATEGORY_PREFIX) ? text.slice(CATEGORY_PREFIX.length) : text));
  let best: { category: AssistantCategory; size: number } | null = null;
  for (const category of categories) {
    const label = meaningful(tokens(category.label));
    const named = label.length > 0 && label.every((part) => words.some((word) => nearlyEqual(word, part)));
    if ((named || words.join("-") === category.slug) && (!best || label.length > best.size)) {
      best = { category, size: label.length };
    }
  }
  return best?.category ?? null;
}

function describeReply(): AssistantReply {
  return {
    kind: "answer",
    intent: "product_describe",
    body: "No problem. Type the product name, brand or what you need it for (for example \"cordless fade clipper\") and I'll search the shop.",
    quickReplies: [BROWSE_MORE],
  };
}

async function browseReply(deps: AssistantDeps, body: string, skip?: string): Promise<AssistantReply> {
  const categories = (await deps.listCategories()).filter((category) => category.slug !== skip).slice(0, 8);
  if (categories.length === 0) {
    return describeReply();
  }
  return {
    kind: "answer",
    intent: "product_browse",
    body,
    quickReplies: [...categories.map((category) => ({ label: category.label, text: `${CATEGORY_PREFIX}${category.label}` })), SOMETHING_ELSE],
  };
}

async function categoryReply(category: AssistantCategory, deps: AssistantDeps): Promise<AssistantReply> {
  const products = (await deps.productsInCategory(category.slug)).slice(0, 4);
  if (products.length === 0) {
    return browseReply(deps, `There's nothing in ${category.label} right now. Would you like to look at another category?`, category.slug);
  }
  return {
    kind: "answer",
    intent: "product_category",
    body: `Here's a selection from ${category.label}. Tap a product for details, or see the full range.`,
    products,
    link: { href: `/collections/${category.slug}`, label: `See all ${category.label}` },
    quickReplies: [{ label: "Another category", text: FIND_PRODUCT_TEXT }, { label: "Something specific", text: SOMETHING_ELSE_TEXT }, PERSON],
  };
}

/** The guided product finder, or null when the message is not part of it. */
async function productFinder(text: string, words: readonly string[], deps: AssistantDeps): Promise<AssistantReply | null> {
  if (isSomethingElse(words)) {
    return describeReply();
  }
  if (isBrowseRequest(words)) {
    return browseReply(deps, "Happy to help you find the right gear. What are you shopping for?");
  }
  const category = matchCategory(text.trim(), await deps.listCategories());
  return category ? categoryReply(category, deps) : null;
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
  const finder = await productFinder(text, words, deps);
  if (finder) {
    return finder;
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
      return {
        kind: "answer",
        intent: "product",
        body: "Here's what I found in the shop:",
        products: products.slice(0, 4),
        quickReplies: [BROWSE_MORE, PERSON],
      };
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

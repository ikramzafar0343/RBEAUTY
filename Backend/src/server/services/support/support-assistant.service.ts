import { formatMoney } from "@/constants/commerce";
import { ORDER_STATUS_LABELS, type OrderStatus, PAYMENT_STATUS_LABELS, type PaymentStatus } from "@/constants/order-status";
import { logger } from "@/lib/logger";
import { openSecret } from "@/lib/secret-box";
import { orderQueries } from "@/server/database/repositories/order/order.queries";
import { supportConfigRepository, type SupportSettingsRow } from "@/server/database/repositories/support/support-config.repository";
import { categoryService } from "@/server/services/categories/category.service";
import { paymentSettingsService } from "@/server/services/payments/payment-settings.service";
import { productService } from "@/server/services/products/product.service";
import { storefrontService } from "@/server/services/storefront/storefront.service";
import { AiProviderError, chatCompletion } from "@/server/support/ai-client";
import {
  answerCustomer,
  type AssistantCategory,
  type AssistantDeps,
  type AssistantProduct,
  type AssistantReply,
  NAVIGATION_INTENTS,
  redactPersonalData,
} from "@/server/support/assistant-engine";

type ShopProduct = Awaited<ReturnType<typeof productService.searchStorefront>>[number];

function toAssistantProduct(product: ShopProduct, currency: string): AssistantProduct {
  return {
    id: product.id,
    title: product.title,
    price: product.effectivePrice,
    currency,
    image: product.images[0]?.url ?? null,
    inStock: product.stock > 0,
  };
}

/** Active categories with at least one published product (listActive does not carry product counts). */
async function listCategories(): Promise<AssistantCategory[]> {
  const categories = await categoryService.listActive();
  const stocked = await Promise.all(
    categories.map(async (category) => (await productService.list({ category: category.slug, limit: 1 })).products.length > 0),
  );
  return categories.filter((_, index) => stocked[index]).map((category) => ({ slug: category.slug, label: category.label }));
}

/** Newest published products in a category, in-stock ones first. */
async function productsInCategory(slug: string): Promise<AssistantProduct[]> {
  const currency = (await storefrontService.getPublished()).currency;
  const { products } = await productService.list({ category: slug, limit: 12 });
  return products
    .map((product) => toAssistantProduct(product, currency))
    .sort((a, b) => Number(b.inStock) - Number(a.inStock))
    .slice(0, 4);
}

async function searchProducts(query: string): Promise<AssistantProduct[]> {
  const currency = (await storefrontService.getPublished()).currency;
  const words = query.split(/\s+/).filter((word) => word.length >= 3).slice(0, 3);
  const seen = new Map<string, AssistantProduct>();
  for (const term of [query, ...words]) {
    for (const product of await productService.searchStorefront(term, 4)) {
      seen.set(product.id, toAssistantProduct(product, currency));
    }
    if (seen.size >= 4) {
      break;
    }
  }
  return [...seen.values()].slice(0, 4);
}

async function deliveryText(): Promise<string> {
  const commerce = await storefrontService.getPublished();
  const fee = formatMoney(commerce.standardShippingFee, commerce.currency);
  const free = commerce.freeShippingEnabled
    ? ` Delivery is free on orders of ${formatMoney(commerce.freeShippingThreshold, commerce.currency)} or more.`
    : "";
  return `Standard delivery is ${fee}.${free} Most orders arrive within a few working days, and you get a tracking link once your order ships.`;
}

async function paymentText(): Promise<string> {
  const config = await paymentSettingsService.publicConfig();
  const options = [config.cardEnabled ? "by card (charged in USD, processed securely by Stripe)" : null, config.codEnabled ? "cash on delivery" : null].filter(Boolean);
  return `You can pay ${options.join(" or ")}. You choose at checkout.`;
}

async function lookupOrder(orderNumber: string, email: string) {
  const order = await orderQueries.findByEmailAndNumber(orderNumber, email);
  return order
    ? {
        orderNumber: order.orderNumber,
        status: ORDER_STATUS_LABELS[order.status as OrderStatus] ?? order.status,
        paymentStatus: PAYMENT_STATUS_LABELS[order.paymentStatus as PaymentStatus] ?? order.paymentStatus,
        trackingNumber: order.trackingNumber,
        trackingUrl: order.trackingUrl,
      }
    : null;
}

export type AssistantOutcome = { reply: AssistantReply; aiUsed: boolean; aiFailed: boolean };

/**
 * Layer 2: when admin switched AI on, a free-tier provider rewords Layer 1's answer (or answers what
 * Layer 1 could not match) using only the store facts Layer 1 found. Personal data is removed
 * first. On quota/timeout/errors the customer gets Layer 1's own answer; the failure is counted.
 */
async function withAi(text: string, reply: AssistantReply, settings: SupportSettingsRow): Promise<AssistantOutcome> {
  const guided = reply.kind === "answer" && NAVIGATION_INTENTS.has(reply.intent);
  if (!settings.ai_enabled || !settings.active_provider_id || reply.kind === "handoff" || guided || ("order" in reply && reply.order)) {
    return { reply, aiUsed: false, aiFailed: false };
  }
  const provider = await supportConfigRepository.findProvider(settings.active_provider_id);
  if (!provider || !(await supportConfigRepository.takeProviderQuota(provider.id))) {
    return { reply, aiUsed: false, aiFailed: Boolean(provider) };
  }
  const facts =
    reply.kind === "answer"
      ? [reply.body, ...(reply.products ?? []).map((item) => `${item.title}: ${formatMoney(item.price, item.currency)}${item.inStock ? "" : " (out of stock)"}`)].join("\n")
      : "No store fact matched this question.";
  const started = Date.now();
  try {
    const content = await chatCompletion({
      baseUrl: provider.base_url,
      apiKey: openSecret(provider.api_key_enc),
      model: provider.model,
      maxTokens: provider.max_tokens,
      timeoutMs: provider.timeout_ms,
      messages: [
        {
          role: "system",
          content:
            "You are the RBEAUTY barber-supply store assistant. Answer in the customer's language, in at most 3 short sentences. " +
            "Use ONLY the store facts given. Never invent prices, stock, delivery dates, policies or order details. " +
            "If the facts do not answer the question, say you are not sure and suggest talking to a person.",
        },
        { role: "user", content: `Store facts:\n${facts}\n\nCustomer: ${redactPersonalData(text).slice(0, 600)}` },
      ],
    });
    await supportConfigRepository.recordProviderResult(provider.id, { latencyMs: Date.now() - started, error: null });
    if (reply.kind === "unmatched") {
      return { reply: { ...reply, body: content }, aiUsed: true, aiFailed: false };
    }
    return { reply: { ...reply, body: content }, aiUsed: true, aiFailed: false };
  } catch (error) {
    const message = error instanceof AiProviderError ? `${error.kind}: ${error.message}` : String(error);
    await supportConfigRepository.recordProviderResult(provider.id, { latencyMs: Date.now() - started, error: message.slice(0, 300) });
    logger.warn({ providerId: provider.id, err: message }, "AI provider failed; built-in answer used");
    return { reply, aiUsed: false, aiFailed: true };
  }
}

export async function runAssistant(text: string, settings: SupportSettingsRow): Promise<AssistantOutcome> {
  const faq = (await supportConfigRepository.listFaq(true)).map((row) => ({ question: row.question, phrasings: row.phrasings, answer: row.answer }));
  const deps: AssistantDeps = { faq, searchProducts, listCategories, productsInCategory, lookupOrder, deliveryText, paymentText };
  const reply = await answerCustomer(text, deps);
  return withAi(text, reply, settings);
}

import { asBrandText, asRecord, asText } from "@/constants/storefront/coerce";
import { DEFAULT_STOREFRONT_CONTENT } from "@/constants/storefront/defaults";
import type { StorefrontFaqItem, StorefrontFeature } from "@/constants/storefront/types";

/** FAQ and feature lists of the storefront content (normalised with stale-copy guards). */
export function asFaqItems(value: unknown): StorefrontFaqItem[] {
  const fallback = DEFAULT_STOREFRONT_CONTENT.faqItems;
  if (!Array.isArray(value)) {
    return fallback;
  }
  const seen = new Set<string>();
  const items = value
    .map((item, index) => {
      const record = asRecord(item);
      const preferred = asText(record.id, fallback[index]?.id ?? `faq-${index + 1}`);
      let id = preferred;
      if (seen.has(id)) {
        id = `${preferred}-${index + 1}`;
      }
      seen.add(id);
      return {
        id,
        question: asBrandText(record.question, fallback[index]?.question ?? ""),
        answer: asBrandText(record.answer, fallback[index]?.answer ?? ""),
      };
    })
    .filter((item) => item.question && item.answer)
    .slice(0, 5);

  // Empty → defaults only. Do not revive the full default set when CMS has a shorter list.
  if (items.length === 0) {
    return fallback;
  }
  return items;
}

export function asFeatures(value: unknown): StorefrontFeature[] {
  const fallback = DEFAULT_STOREFRONT_CONTENT.features;
  if (!Array.isArray(value)) {
    return fallback;
  }
  const items = value
    .map((item, index) => {
      const record = asRecord(item);
      return {
        title: asBrandText(record.title, fallback[index]?.title ?? ""),
        description: asBrandText(record.description, fallback[index]?.description ?? ""),
        icon: asText(record.icon, fallback[index]?.icon ?? "leather"),
      };
    })
    .filter((item) => item.title && item.description)
    .slice(0, 4);
  const stale = items.some((item) =>
    /\b(saddle|bridle|halter|equestrian|tack|premium leather|pakistani craft|north america|united states|canada)\b/i.test(
      `${item.title} ${item.description}`,
    ),
  );
  if (items.length === 0 || stale) {
    return fallback;
  }
  return items;
}

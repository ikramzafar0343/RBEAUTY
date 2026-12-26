import { z } from "zod";

import { slugSchema } from "@/lib/api/path";
import type { ListingState } from "@/lib/listing-query";
import { searchText } from "@/schemas/common";

/** A plain GET form submits untouched fields as empty strings. */
const emptyAsUnset = (value: unknown) => (typeof value === "string" && value.trim() === "" ? undefined : value);

const priceParam = z.preprocess(emptyAsUnset, z.coerce.number().min(0).max(1_000_000).optional());

/** `searchParams` of listing pages. Next may deliver repeated keys as arrays — those are invalid here. */
const collectionQuerySchema = z.object({
  page: z.coerce.number().int().min(1).max(500).optional(),
  sort: z.string().max(20).optional(),
  look: slugSchema.optional(),
  q: z
    .string()
    .transform((value) => searchText(value, 80) || undefined)
    .optional(),
  min: priceParam,
  max: priceParam,
  stock: z.preprocess(emptyAsUnset, z.literal("in").optional()),
});

export type CollectionQuery = z.infer<typeof collectionQuerySchema>;

/** Validated listing query, or null when the URL carries malformed parameters (render a 404). */
export function parseCollectionQuery(raw: Record<string, string | string[] | undefined>): CollectionQuery | null {
  const parsed = collectionQuerySchema.safeParse(raw);
  return parsed.success ? parsed.data : null;
}

/** Sort and filter part of a listing URL (collections have no free-text search). */
export function toListingState({ sort, min, max, stock }: CollectionQuery): ListingState {
  return { sort, min, max, stock };
}

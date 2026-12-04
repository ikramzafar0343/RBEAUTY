import { z } from "zod";

import { slugSchema } from "@/lib/api/path";

/** `searchParams` of listing pages. Next may deliver repeated keys as arrays — those are invalid here. */
const collectionQuerySchema = z.object({
  page: z.coerce.number().int().min(1).max(500).optional(),
  sort: z.string().max(20).optional(),
  look: slugSchema.optional(),
});

export type CollectionQuery = z.infer<typeof collectionQuerySchema>;

/** Validated listing query, or null when the URL carries malformed parameters (render a 404). */
export function parseCollectionQuery(raw: Record<string, string | string[] | undefined>): CollectionQuery | null {
  const parsed = collectionQuerySchema.safeParse(raw);
  return parsed.success ? parsed.data : null;
}

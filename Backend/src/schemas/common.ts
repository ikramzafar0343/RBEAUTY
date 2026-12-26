import { z } from "zod";

export const uuidSchema = z.string().uuid("Invalid ID");

/** Typed search words: control characters out (PostgreSQL rejects NUL), long input shortened. */
export function searchText(value: string, max: number): string {
  return value.replace(/\p{Cc}+/gu, " ").trim().slice(0, max);
}

export const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  sort: z.string().max(40).optional(),
  order: z.enum(["asc", "desc"]).default("desc"),
  search: z.string().transform((value) => searchText(value, 100)).optional(),
  cursor: z.string().min(1).max(200).optional(),
});

export const emailSchema = z.string().trim().email().max(254);
export const passwordSchema = z.string().min(8).max(128);

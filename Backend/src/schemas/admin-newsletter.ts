import { z } from "zod";

import { paginationSchema, uuidSchema } from "@/schemas/common";

export const adminNewsletterQuerySchema = paginationSchema.pick({ page: true, limit: true, search: true });
export const adminNewsletterExportSchema = paginationSchema.pick({ search: true });
export const adminNewsletterIdSchema = z.object({ id: uuidSchema });

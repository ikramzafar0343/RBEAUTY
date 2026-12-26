"use server";

import { refresh } from "next/cache";
import { z } from "zod";

import type { ActionResult } from "@/features/admin/model/actionResult";
import { runAdminAction } from "@/features/admin/server/runAdminAction";
import { promoService } from "@/lib/api/promo";
import { AppError } from "@/lib/app-error";
import { parseSchema } from "@/lib/parse-schema";
import { type PromoInput, promoInputSchema } from "@/schemas/promo";

/** Creates a code, or replaces the settings of an existing one. */
export async function savePromoAction(promoId: string | null, input: PromoInput): Promise<ActionResult<{ code: string }>> {
  return runAdminAction(["MANAGE_PRODUCTS"], promoId ? "admin.promo.update" : "admin.promo.create", async () => {
    const parsed = parseSchema(promoInputSchema, input);
    try {
      const saved = promoId ? await promoService.update(promoId, parsed) : await promoService.create(parsed);
      refresh();
      return { code: saved.code };
    } catch (error) {
      if (error instanceof AppError && error.statusCode === 409) {
        throw AppError.validation([{ field: "code", message: `${parsed.code} already exists. Pick another code.` }]);
      }
      throw error;
    }
  });
}

export async function setPromoActiveAction(promoId: string, active: boolean): Promise<ActionResult> {
  return runAdminAction(["MANAGE_PRODUCTS"], "admin.promo.toggle", async () => {
    await promoService.setActive(parseSchema(z.uuid(), promoId), parseSchema(z.boolean(), active));
    refresh();
    return null;
  });
}

export async function deletePromoAction(promoId: string): Promise<ActionResult> {
  return runAdminAction(["MANAGE_PRODUCTS"], "admin.promo.delete", async () => {
    await promoService.remove(parseSchema(z.uuid(), promoId));
    refresh();
    return null;
  });
}

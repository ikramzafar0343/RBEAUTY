"use server";

import { refresh } from "next/cache";
import { z } from "zod";

import type { ActionResult } from "@/features/admin/model/actionResult";
import { runAdminAction } from "@/features/admin/server/runAdminAction";
import { promoService } from "@/lib/api/promo";
import { AppError } from "@/lib/app-error";
import { parseSchema } from "@/lib/parse-schema";
import { type PromoInput, promoInputSchema } from "@/schemas/promo";
import { ERROR_CODES } from "@/types/api";

/** Creates a code, or replaces the settings of an existing one (`version`: as the form showed it). */
export async function savePromoAction(
  saved: { id: string; version: number } | null,
  input: PromoInput,
): Promise<ActionResult<{ code: string }>> {
  return runAdminAction(["MANAGE_PRODUCTS"], saved ? "admin.promo.update" : "admin.promo.create", async () => {
    const parsed = parseSchema(promoInputSchema, input);
    try {
      const { code } = saved
        ? await promoService.update(saved.id, { ...parsed, version: parseSchema(z.number().int(), saved.version) })
        : await promoService.create(parsed);
      refresh();
      return { code };
    } catch (error) {
      if (error instanceof AppError && error.code === ERROR_CODES.CONFLICT) {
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

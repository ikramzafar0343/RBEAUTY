import type { PoolClient } from "pg";

import { DISCOUNT_TYPES } from "@/constants/catalog";
import { formatMoney } from "@/constants/commerce";
import { decimalToMinor, majorToMinor, minorToDecimal, minorToMajor } from "@/constants/money";
import { calculatePromoDiscountMinor, type PromoRule } from "@/constants/promo";
import { AppError } from "@/lib/app-error";
import { withTransaction } from "@/server/database/query";
import { adminAuditRepository, type AuditActor } from "@/server/database/repositories/audit/admin-audit.repository";
import { promoRepository, type PromoRow } from "@/server/database/repositories/promo/promo.repository";

export type CheckoutPromo = {
  code: string;
  discountMinor: number;
};

function promoSummary(row: PromoRow): Record<string, unknown> {
  return { code: row.code, discountType: row.discount_type, amount: row.amount, minSubtotal: row.min_subtotal, active: row.active };
}

function ruleFor(row: PromoRow): PromoRule {
  return row.discount_type === DISCOUNT_TYPES.PERCENTAGE
    ? { kind: "percentage", percent: minorToMajor(decimalToMinor(row.amount)) }
    : { kind: "fixed", amountMinor: decimalToMinor(row.amount) };
}

export class PromoService {
  async list() {
    return promoRepository.list();
  }

  async create(actor: AuditActor, input: { code: string; discountType: string; amount: number; minSubtotal: number }) {
    return withTransaction(async (client) => {
      const row = await promoRepository.insert(
        {
          code: input.code,
          discountType: input.discountType,
          amount: minorToDecimal(majorToMinor(input.amount)),
          minSubtotal: minorToDecimal(majorToMinor(input.minSubtotal)),
          active: true,
        },
        client,
      );
      await adminAuditRepository.record(
        { actor, action: "promo.created", entityType: "promo", entityId: row.id, before: null, after: promoSummary(row) },
        client,
      );
      return row;
    });
  }

  async setActive(actor: AuditActor, id: string, active: boolean) {
    return withTransaction(async (client) => {
      const changed = await promoRepository.setActive(id, active, client);
      if (!changed) {
        throw AppError.notFound("Promo code not found");
      }
      await adminAuditRepository.record(
        {
          actor,
          action: active ? "promo.activated" : "promo.deactivated",
          entityType: "promo",
          entityId: id,
          before: promoSummary(changed.before),
          after: promoSummary(changed.after),
        },
        client,
      );
      return changed.after;
    });
  }

  /** Validates a promo on the checkout transaction and prices it in minor units. */
  async resolveForCheckout(
    code: string,
    subtotalMinor: number,
    currency: string,
    fractionDigits: number,
    client: PoolClient,
  ): Promise<CheckoutPromo> {
    const row = await promoRepository.findActiveByCode(code, client);
    if (!row) {
      throw AppError.validation([{ field: "promoCode", message: "This code is not valid" }]);
    }
    const minimum = decimalToMinor(row.min_subtotal);
    if (subtotalMinor < minimum) {
      throw AppError.validation([
        { field: "promoCode", message: `This code applies from ${formatMoney(minorToMajor(minimum), currency)}` },
      ]);
    }
    return { code: row.code, discountMinor: calculatePromoDiscountMinor(subtotalMinor, ruleFor(row), fractionDigits) };
  }
}

export const promoService = new PromoService();

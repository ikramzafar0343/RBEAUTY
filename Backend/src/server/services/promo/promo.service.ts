import type { PoolClient } from "pg";

import { majorToMinor, minorToDecimal } from "@/constants/money";
import { AppError } from "@/lib/app-error";
import { domainErrors } from "@/lib/domain-errors";
import type { PromoInput, PromoUpdate } from "@/schemas/promo";
import { withTransaction } from "@/server/database/query";
import { adminAuditRepository, type AuditActor } from "@/server/database/repositories/audit/admin-audit.repository";
import { promoRepository, type PromoRow, type PromoWrite } from "@/server/database/repositories/promo/promo.repository";

function promoSummary(row: PromoRow): Record<string, unknown> {
  return {
    code: row.code,
    discountType: row.discount_type,
    amount: row.amount,
    minSubtotal: row.min_subtotal,
    active: row.active,
    startsOn: row.starts_on,
    endsOn: row.ends_on,
    maxUses: row.max_uses,
    maxUsesPerCustomer: row.max_uses_per_customer,
  };
}

function toWrite(input: PromoInput): PromoWrite {
  return {
    ...input,
    amount: minorToDecimal(majorToMinor(input.amount)),
    minSubtotal: minorToDecimal(majorToMinor(input.minSubtotal)),
  };
}

async function lockPromo(id: string, client: PoolClient): Promise<PromoRow> {
  const row = await promoRepository.lockById(id, client);
  if (!row) {
    throw AppError.notFound("Promo code not found");
  }
  return row;
}

async function audit(
  actor: AuditActor,
  action: string,
  change: { id: string; before: PromoRow | null; after: PromoRow | null },
  client: PoolClient,
): Promise<void> {
  await adminAuditRepository.record(
    {
      actor,
      action,
      entityType: "promo",
      entityId: change.id,
      before: change.before && promoSummary(change.before),
      after: change.after && promoSummary(change.after),
    },
    client,
  );
}

/** Admin side of promo codes; pricing and limits at checkout live in promo-checkout.service.ts. */
export class PromoService {
  async list() {
    return promoRepository.list();
  }

  async create(actor: AuditActor, input: PromoInput): Promise<PromoRow> {
    return withTransaction(async (client) => {
      const after = await promoRepository.insert(toWrite(input), client);
      await audit(actor, "promo.created", { id: after.id, before: null, after }, client);
      return after;
    });
  }

  /** Orders already placed keep the discount they were given. */
  async update(actor: AuditActor, id: string, input: PromoUpdate): Promise<PromoRow> {
    return withTransaction(async (client) => {
      const before = await lockPromo(id, client);
      if (before.version !== input.version) {
        throw domainErrors.versionConflict(`Discount ${before.code}`);
      }
      const after = await promoRepository.update(id, toWrite(input), client);
      await audit(actor, "promo.updated", { id, before, after }, client);
      return after;
    });
  }

  async setActive(actor: AuditActor, id: string, active: boolean): Promise<PromoRow> {
    return withTransaction(async (client) => {
      const before = await lockPromo(id, client);
      const after = await promoRepository.setActive(id, active, client);
      await audit(actor, active ? "promo.activated" : "promo.deactivated", { id, before, after }, client);
      return after;
    });
  }

  /** Only a code that no order used can go; the others are switched off to keep order history. */
  async remove(actor: AuditActor, id: string): Promise<void> {
    await withTransaction(async (client) => {
      const before = await lockPromo(id, client);
      if (!(await promoRepository.removeUnused(id, client))) {
        throw AppError.conflict(`${before.code} was used on an order, so it can't be deleted. Turn it off instead.`);
      }
      await audit(actor, "promo.deleted", { id, before, after: null }, client);
    });
  }
}

export const promoService = new PromoService();

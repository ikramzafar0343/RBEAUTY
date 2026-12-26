import { DISCOUNT_TYPES, type DiscountType } from "@/constants/catalog";
import type { PromoRow } from "@/lib/api/promo";
import type { PromoInput } from "@/schemas/promo";

/** The dialog's fields as typed; empty means "no limit". */
export type PromoFormValues = {
  code: string;
  discountType: DiscountType;
  amount: string;
  minSubtotal: string;
  startsOn: string;
  endsOn: string;
  maxUses: string;
  maxUsesPerCustomer: string;
};

export const EMPTY_PROMO: PromoFormValues = {
  code: "",
  discountType: DISCOUNT_TYPES.PERCENTAGE,
  amount: "",
  minSubtotal: "",
  startsOn: "",
  endsOn: "",
  maxUses: "",
  maxUsesPerCustomer: "",
};

export function toPromoForm(promo: PromoRow): PromoFormValues {
  return {
    code: promo.code,
    discountType: promo.discount_type === DISCOUNT_TYPES.FIXED ? DISCOUNT_TYPES.FIXED : DISCOUNT_TYPES.PERCENTAGE,
    amount: String(Number(promo.amount)),
    minSubtotal: Number(promo.min_subtotal) > 0 ? String(Number(promo.min_subtotal)) : "",
    startsOn: promo.starts_on ?? "",
    endsOn: promo.ends_on ?? "",
    maxUses: promo.max_uses?.toString() ?? "",
    maxUsesPerCustomer: promo.max_uses_per_customer?.toString() ?? "",
  };
}

export function toPromoInput(values: PromoFormValues): PromoInput {
  return {
    code: values.code,
    discountType: values.discountType,
    amount: Number(values.amount),
    minSubtotal: Number(values.minSubtotal),
    startsOn: values.startsOn || null,
    endsOn: values.endsOn || null,
    maxUses: values.maxUses ? Number(values.maxUses) : null,
    maxUsesPerCustomer: values.maxUsesPerCustomer ? Number(values.maxUsesPerCustomer) : null,
  };
}

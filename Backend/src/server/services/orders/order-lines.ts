import type { PoolClient } from "pg";

import { PRODUCT_STATUS, variantProblem } from "@/constants/catalog";
import { decimalToMinor, MAX_MINOR } from "@/constants/money";
import { effectivePriceMinor } from "@/constants/pricing";
import { AppError } from "@/lib/app-error";
import { domainErrors } from "@/lib/domain-errors";
import type { CheckoutInput } from "@/schemas/order";
import type { OrderItemWrite } from "@/server/database/repositories/order/order.repository";
import { productQueries } from "@/server/database/repositories/product/product.queries";
import { productRepository } from "@/server/database/repositories/product/product.repository";
import type { ProductRecord } from "@/types/product";

export type ReservedLines = { items: OrderItemWrite[]; subtotalMinor: number };

/** Every line must still be on sale in the chosen size and colour; all problems are reported together. */
function assertLinesBuyable(input: CheckoutInput, products: ReadonlyMap<string, ProductRecord>): void {
  const problems = input.items.flatMap((item) => {
    const product = products.get(item.productId);
    if (product?.status !== PRODUCT_STATUS.PUBLISHED) {
      return [`${product?.title ?? "An item in your bag"} is no longer sold. Remove it from your bag to continue.`];
    }
    const problem = variantProblem(product, item);
    return problem ? [`${product.title}: ${problem}`] : [];
  });
  if (problems.length > 0) {
    throw AppError.validation([...new Set(problems)].map((message) => ({ field: "items", message })));
  }
}

/**
 * Locks and decrements stock product by product in ascending id order (deterministic lock order
 * prevents deadlocks between concurrent checkouts). Prices come from the locked rows.
 */
export async function reserveLines(input: CheckoutInput, fractionDigits: number, client: PoolClient): Promise<ReservedLines> {
  const quantities = new Map<string, number>();
  for (const item of input.items) {
    quantities.set(item.productId, (quantities.get(item.productId) ?? 0) + item.quantity);
  }
  const ids = [...quantities.keys()].sort();
  const products = new Map((await productQueries.findByIds(ids, client)).map((product) => [product.id, product]));
  assertLinesBuyable(input, products);
  const locked = new Map<string, { name: string; sku: string; priceMinor: number; imageUrl: string | null }>();
  for (const id of ids) {
    const product = products.get(id);
    if (!product) {
      throw new Error("Checked product missing from the product map");
    }
    const reserved = await productRepository.reserveStock(id, quantities.get(id) ?? 0, client);
    if (!reserved) {
      throw domainErrors.outOfStock(product.title, product.stock);
    }
    locked.set(id, {
      name: reserved.title,
      sku: reserved.sku,
      priceMinor: effectivePriceMinor(
        decimalToMinor(reserved.price),
        decimalToMinor(reserved.discount),
        reserved.discount_type,
        fractionDigits,
      ),
      imageUrl: product.images[0]?.url ?? null,
    });
  }
  let subtotalMinor = 0;
  const items = input.items.map((item): OrderItemWrite => {
    const product = locked.get(item.productId);
    if (!product) {
      throw new Error("Reserved product missing from lock map");
    }
    subtotalMinor += product.priceMinor * item.quantity;
    return {
      productId: item.productId,
      name: product.name,
      sku: product.sku,
      quantity: item.quantity,
      size: item.size ?? null,
      color: item.color ?? null,
      colorHex: item.colorHex ?? null,
      priceMinor: product.priceMinor,
      imageUrl: product.imageUrl,
      customization: item.customization ?? null,
    };
  });
  if (subtotalMinor > MAX_MINOR) {
    throw AppError.validation([{ field: "items", message: "Order total is too large" }]);
  }
  return { items, subtotalMinor };
}

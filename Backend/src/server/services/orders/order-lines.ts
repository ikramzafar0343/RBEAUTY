import type { PoolClient } from "pg";

import { choiceStock, optionLabel, PRODUCT_STATUS, sameChoice, variantProblem } from "@/constants/catalog";
import { decimalToMinor, MAX_MINOR } from "@/constants/money";
import { effectivePriceMinor } from "@/constants/pricing";
import { AppError } from "@/lib/app-error";
import { domainErrors } from "@/lib/domain-errors";
import type { CheckoutInput } from "@/schemas/order";
import type { OrderItemWrite } from "@/server/database/repositories/order/order.repository";
import { productQueries } from "@/server/database/repositories/product/product.queries";
import { productRepository } from "@/server/database/repositories/product/product.repository";
import { productVariantRepository } from "@/server/database/repositories/product/product-variant.repository";
import type { OrderItemRecord } from "@/types/order";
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

type StockLine = { size: string | null; color: string | null; quantity: number };

/** Lines that take from the same stock (they can differ in customization) as one. */
function combinationsOf(items: ReadonlyArray<{ quantity: number; size?: string | null | undefined; color?: string | null | undefined }>): StockLine[] {
  const lines: StockLine[] = [];
  for (const { size, color, quantity } of items) {
    const line = lines.find((entry) => sameChoice(entry, { size, color }));
    if (line) {
      line.quantity += quantity;
    } else {
      lines.push({ size: size ?? null, color: color ?? null, quantity });
    }
  }
  return lines;
}

function titleOf(product: ProductRecord, choice: { size: string | null; color: string | null }): string {
  const label = product.variants.length > 0 ? optionLabel(choice) : "";
  return label ? `${product.title} (${label})` : product.title;
}

/** Second half of a reservation, under the product row lock. Does nothing for a single stock number. */
async function reserveCombinations(product: ProductRecord, lines: readonly StockLine[], client: PoolClient): Promise<void> {
  const variants = await productVariantRepository.list(product.id, client);
  if (variants.length === 0) {
    return;
  }
  for (const line of lines) {
    if (!(await productVariantRepository.move(product.id, line, -line.quantity, client))) {
      throw domainErrors.outOfStock(titleOf({ ...product, variants }, line), choiceStock({ ...product, variants }, line));
    }
  }
}

/**
 * Gives back what the order lines took: each to its own size/colour. When the product has since switched to
 * a single number the units go there; when the combination was removed they are kept aside for the owner.
 */
export async function releaseLines(items: readonly OrderItemRecord[], client: PoolClient): Promise<void> {
  for (const productId of [...new Set(items.map((item) => item.productId))].sort()) {
    await productRepository.lockStock(productId, client);
    const tracked = (await productVariantRepository.list(productId, client)).length > 0;
    let returned = 0;
    let unassigned = 0;
    for (const line of combinationsOf(items.filter((item) => item.productId === productId))) {
      if (!tracked || (await productVariantRepository.move(productId, line, line.quantity, client))) {
        returned += line.quantity;
      } else {
        unassigned += line.quantity;
      }
    }
    await productRepository.releaseStock(productId, returned, client);
    if (unassigned > 0) {
      await productVariantRepository.moveUnassigned(productId, unassigned, client);
    }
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
    const lines = combinationsOf(input.items.filter((item) => item.productId === id));
    const reserved = await productRepository.reserveStock(id, quantities.get(id) ?? 0, client);
    if (!reserved) {
      const short = lines.find((line) => line.quantity > choiceStock(product, line)) ?? { size: null, color: null };
      throw domainErrors.outOfStock(titleOf(product, short), choiceStock(product, short));
    }
    await reserveCombinations(product, lines, client);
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

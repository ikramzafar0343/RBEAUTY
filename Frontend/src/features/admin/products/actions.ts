"use server";

import { refresh } from "next/cache";
import { z } from "zod";

import { GLOW_MODES } from "@/constants/card-glow";
import { DISCOUNT_TYPES, PRODUCT_STATUS } from "@/constants/catalog";
import type { ActionResult } from "@/features/admin/model/actionResult";
import { runAdminAction } from "@/features/admin/server/runAdminAction";
import { productService } from "@/lib/api/products";
import { parseSchema } from "@/lib/parse-schema";
import { revalidateStorefront } from "@/lib/revalidate-storefront";

import type { ProductPayload } from "./model/productDraft";

const productIdSchema = z.uuid();
const money = z.number().min(0).max(9_999_999_999);
const hex = z.string().regex(/^#[0-9A-Fa-f]{6}$/);
const text = (max: number) => z.string().max(max);
const categorySlug = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
  .min(2)
  .max(60);

const optionName = z.string().trim().min(1).max(40).nullable();
const variantSchema = z.object({ size: optionName, color: optionName, stock: z.number().int().min(0).max(1_000_000) });

/** Server-side mirror of the API's product contract, so a tampered client can't send arbitrary JSON upstream. */
const productPayloadSchema: z.ZodType<ProductPayload> = z.object({
  title: z.string().trim().min(2).max(200),
  status: z.enum([PRODUCT_STATUS.DRAFT, PRODUCT_STATUS.PUBLISHED, PRODUCT_STATUS.ARCHIVED]),
  category: categorySlug,
  categories: z.array(categorySlug).min(1).max(30),
  bestSeller: z.boolean(),
  price: money,
  originalPrice: money.nullable(),
  discount: money,
  discountType: z.enum([DISCOUNT_TYPES.PERCENTAGE, DISCOUNT_TYPES.FIXED]),
  // Per size/colour it is a sum; the API enforces the exact limits.
  stock: z.number().int().min(0).max(900_000_000),
  variantStock: z.array(variantSchema.extend({ from: variantSchema.nullable() })).min(1).max(900).nullable(),
  replacesStock: z.number().int().min(0),
  dismissUnassigned: z.number().int().min(0),
  sizes: z.array(z.string().trim().min(1).max(40)).max(30),
  tileColor: hex.nullable(),
  glowMode: z.enum(GLOW_MODES),
  glowColor: hex.nullable(),
  colors: z
    .array(z.object({ name: z.string().trim().min(1).max(40), hex, imageUrl: z.string().trim().min(1).max(2_000).nullable() }))
    .max(30),
  images: z.array(z.object({ url: text(2_000).min(1), alt: text(300), order: z.number().int().min(0) })).max(30),
  description: z.object({ intro: text(5_000), detail: text(20_000), highlights: z.array(text(300)).max(20) }),
  returnPolicy: text(5_000),
});

const versionSchema = z.number().int().min(1);
const stockSchema = z.number().int().min(0).max(1_000_000);

export async function createProductAction(payload: ProductPayload): Promise<ActionResult<{ id: string }>> {
  return runAdminAction(["MANAGE_PRODUCTS"], "admin.product.create", async () => {
    const product = await productService.create(parseSchema(productPayloadSchema, payload));
    revalidateStorefront(product.id);
    return { id: product.id };
  });
}

export async function updateProductAction(
  productId: string,
  payload: ProductPayload,
  version: number,
): Promise<ActionResult<{ version: number }>> {
  return runAdminAction(["MANAGE_PRODUCTS", "MANAGE_INVENTORY"], "admin.product.update", async () => {
    const id = parseSchema(productIdSchema, productId);
    const body = { ...parseSchema(productPayloadSchema, payload), version: parseSchema(versionSchema, version) };
    const product = await productService.update(id, body);
    revalidateStorefront(id);
    refresh();
    return { version: product.version };
  });
}

/** Inline quantity edit from the products table. */
export async function updateProductStockAction(
  productId: string,
  stock: number,
  version: number,
): Promise<ActionResult<{ stock: number; version: number }>> {
  return runAdminAction(["MANAGE_PRODUCTS", "MANAGE_INVENTORY"], "admin.product.stock", async () => {
    const id = parseSchema(productIdSchema, productId);
    const product = await productService.update(id, {
      stock: parseSchema(stockSchema, stock),
      version: parseSchema(versionSchema, version),
    });
    revalidateStorefront(id);
    refresh();
    return { stock: product.stock, version: product.version };
  });
}

export async function deleteProductAction(productId: string): Promise<ActionResult> {
  return runAdminAction(["MANAGE_PRODUCTS"], "admin.product.delete", async () => {
    const id = parseSchema(productIdSchema, productId);
    await productService.remove(id);
    revalidateStorefront(id);
    return null;
  });
}

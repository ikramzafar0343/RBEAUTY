import { z } from "zod";

import { GLOW_MODES } from "@/constants/card-glow";
import type { CommerceSettings } from "@/constants/commerce";
import { customizationSchema } from "@/schemas/order";
import type { Pagination } from "@/types/api";
import type { OrderRecord } from "@/types/order";
import type { SerializedProduct } from "@/types/product";

/**
 * Upstream response contracts validated at the BFF boundary (rules §9).
 * Types stay declared in `src/types/*`; the annotations below make the compiler
 * prove each schema produces exactly that shape.
 */

export const okSchema = z.object({ ok: z.boolean() });

export const emptySchema = z.undefined();

export const paginationSchema: z.ZodType<Pagination> = z.object({
  page: z.number().int(),
  limit: z.number().int(),
  total: z.number().int().nullable(),
  totalPages: z.number().int().nullable(),
  hasNext: z.boolean(),
  hasPrev: z.boolean(),
  nextCursor: z.string().nullable(),
});

const productImageSchema = z.object({ url: z.string(), alt: z.string(), order: z.number() });

export const productSchema: z.ZodType<SerializedProduct> = z.object({
  id: z.string(),
  _id: z.string(),
  title: z.string(),
  slug: z.string(),
  sku: z.string(),
  category: z.string(),
  categories: z.array(z.string()),
  price: z.number(),
  originalPrice: z.number().nullable(),
  discount: z.number(),
  discountType: z.string(),
  description: z.object({ intro: z.string(), detail: z.string(), highlights: z.array(z.string()) }),
  specifications: z.object({ composition: z.string(), care: z.string(), includes: z.string() }),
  returnPolicy: z.string(),
  sizes: z.array(z.string()),
  tileColor: z.string().nullable(),
  glowMode: z.enum(GLOW_MODES).default("default"),
  glowColor: z.string().nullable().default(null),
  colors: z.array(
    z.object({
      name: z.string(),
      hex: z.string(),
      imageUrl: z
        .string()
        .nullable()
        .optional()
        .transform((value) => value ?? null),
    }),
  ),
  images: z.array(productImageSchema),
  variants: z.array(z.object({ size: z.string().nullable(), color: z.string().nullable(), stock: z.number().int() })),
  bestSeller: z.boolean(),
  stock: z.number().int(),
  unassignedStock: z.number().int().default(0),
  lowStockThreshold: z.number().int(),
  rating: z.number(),
  reviewCount: z.number().int(),
  status: z.string(),
  version: z.number().int(),
  createdAt: z.string(),
  updatedAt: z.string(),
  effectivePrice: z.number(),
});

export const productListSchema = z.object({
  products: z.array(productSchema),
  pagination: paginationSchema,
});

export type ProductList = z.infer<typeof productListSchema>;

export const productArraySchema = z.array(productSchema);

export const commerceSchema: z.ZodType<CommerceSettings> = z.object({
  currency: z.string().min(3).max(3),
  standardShippingFee: z.number().min(0),
  freeShippingThreshold: z.number().min(0),
  freeShippingEnabled: z.boolean(),
  taxEnabled: z.boolean(),
  taxRate: z.number().min(0),
  taxLabel: z.string(),
});

/**
 * CMS theme/content are large, versioned JSON documents whose field-level normalisation
 * lives in `resolveStorefrontTheme` / `resolveStorefrontContent`. The boundary check
 * guarantees they are objects; the resolvers own the per-field contract.
 */
export const storefrontStateSchema = z.object({
  commerce: commerceSchema,
  theme: z.record(z.string(), z.unknown()),
  content: z.record(z.string(), z.unknown()),
});

export type StorefrontPayload = z.infer<typeof storefrontStateSchema>;

const orderItemSchema = z.object({
  productId: z.string(),
  name: z.string(),
  sku: z.string(),
  quantity: z.number().int(),
  size: z.string().nullable(),
  color: z.string().nullable(),
  colorHex: z.string().nullable(),
  price: z.number(),
  imageUrl: z.string().nullable(),
  customization: customizationSchema.nullable(),
});

export const orderSchema: z.ZodType<OrderRecord> = z.object({
  id: z.string(),
  _id: z.string(),
  orderNumber: z.string(),
  userId: z.string().nullable(),
  customer: z.string(),
  email: z.string(),
  phone: z.string(),
  shipping: z.object({
    address: z.string(),
    address2: z.string().nullable().default(null),
    city: z.string(),
    // Missing on orders from before the store asked for it.
    state: z.string().nullable().default(null),
    postalCode: z.string(),
  }),
  paymentMethod: z.string(),
  paymentStatus: z.string().default("not_required"),
  amountPaid: z.number().default(0),
  amountRefunded: z.number().default(0),
  unmatchedPayment: z.number().optional(),
  status: z.string(),
  items: z.array(orderItemSchema),
  subtotal: z.number(),
  shippingFee: z.number(),
  taxAmount: z.number(),
  taxRate: z.number(),
  taxLabel: z.string(),
  currency: z.string(),
  total: z.number(),
  discountAmount: z.number(),
  promoCode: z.string().nullable(),
  trackingNumber: z.string().nullable(),
  trackingUrl: z.string().nullable(),
  notes: z.string().nullable(),
  cancelledAt: z.string().nullable(),
  cancellationReason: z.string().nullable(),
  version: z.number().int(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export const orderListSchema = z.object({ orders: z.array(orderSchema), pagination: paginationSchema });

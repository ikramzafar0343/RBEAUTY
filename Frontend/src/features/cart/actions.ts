"use server";

import { redirect } from "next/navigation";
import { z } from "zod";

import { isCustomSize, PRODUCT_STATUS } from "@/constants/catalog";
import { productService } from "@/lib/api/products";
import { readCart, writeCart } from "@/lib/cart-cookie";
import { type CartLineIdentity, readCustomizationInput, sameCartLine } from "@/lib/cart-line";
import { toUserErrorMessage } from "@/lib/errors/action-error";
import { parseSchema } from "@/lib/parse-schema";
import { readWishlist, writeWishlist } from "@/lib/wishlist-cookie";
import { uuidSchema } from "@/schemas/common";
import { cartItemSchema } from "@/schemas/order";

export type CartActionResult = { ok?: boolean; error?: string };

/** Quantity 0 removes the line; otherwise 1–20 (team contract #9). */
const quantityUpdateSchema = z.coerce.number().int().min(0).max(20);

function optionalText(formData: FormData, name: string): string | null {
  const value = formData.get(name);
  return typeof value === "string" && value.trim() ? value : null;
}

function readLineIdentity(formData: FormData): CartLineIdentity {
  return {
    productId: parseSchema(uuidSchema, String(formData.get("productId") ?? "")),
    size: optionalText(formData, "size"),
    color: optionalText(formData, "color"),
    customization: readCustomizationInput(formData),
  };
}

async function applyCartItem(formData: FormData): Promise<CartActionResult> {
  const item = parseSchema(cartItemSchema, {
    productId: String(formData.get("productId") ?? ""),
    quantity: formData.get("quantity") ?? 1,
    size: optionalText(formData, "size"),
    color: optionalText(formData, "color"),
    colorHex: optionalText(formData, "colorHex"),
    customization: readCustomizationInput(formData),
  });
  if (isCustomSize(item.size) && !item.customization?.name) {
    return { error: "Enter a name or initials for a custom size." };
  }
  const [product] = await productService.getByIds([item.productId]);
  if (!product || product.status !== PRODUCT_STATUS.PUBLISHED) {
    return { error: "This product is no longer available." };
  }
  const cart = await readCart();
  const identity = {
    productId: item.productId,
    size: item.size ?? null,
    color: item.color ?? null,
    customization: item.customization ?? null,
  };
  const existing = cart.items.find((entry) => sameCartLine(entry, identity));
  const nextQuantity = (existing?.quantity ?? 0) + item.quantity;
  if (product.stock < 1) {
    return { error: "This product is out of stock." };
  }
  if (nextQuantity > Math.min(product.stock, 20)) {
    return { error: product.stock < 20 ? `Only ${product.stock} left.` : "You can add up to 20 of one item." };
  }
  if (existing) {
    existing.quantity = nextQuantity;
  } else {
    cart.items.push({ ...item, quantity: nextQuantity });
  }
  await writeCart(cart);
  return { ok: true };
}

export async function addToCartAction(formData: FormData): Promise<CartActionResult> {
  try {
    return await applyCartItem(formData);
  } catch (error) {
    return { error: toUserErrorMessage(error, "cart.add") };
  }
}

export async function removeFromCartAction(formData: FormData): Promise<void> {
  const key = readLineIdentity(formData);
  const cart = await readCart();
  await writeCart({ items: cart.items.filter((item) => !sameCartLine(item, key)) });
}

export async function updateCartQuantityAction(formData: FormData): Promise<void> {
  const quantity = parseSchema(quantityUpdateSchema, formData.get("quantity"));
  const key = readLineIdentity(formData);
  const cart = await readCart();
  const existing = cart.items.find((item) => sameCartLine(item, key));
  if (!existing) {
    return;
  }
  const [product] = quantity > 0 ? await productService.getByIds([existing.productId]) : [];
  if (quantity === 0 || !product || product.status !== PRODUCT_STATUS.PUBLISHED || product.stock < 1) {
    await writeCart({ items: cart.items.filter((item) => !sameCartLine(item, key)) });
    return;
  }
  existing.quantity = Math.min(quantity, product.stock);
  await writeCart(cart);
}

export async function moveCartItemToWishlistAction(formData: FormData): Promise<void> {
  const key = readLineIdentity(formData);
  const [cart, wishlist] = await Promise.all([readCart(), readWishlist()]);
  await writeCart({ items: cart.items.filter((item) => !sameCartLine(item, key)) });
  if (!wishlist.ids.includes(key.productId)) {
    await writeWishlist({ ids: [...wishlist.ids, key.productId] });
  }
}

export async function buyNowAction(formData: FormData): Promise<CartActionResult> {
  const result = await addToCartAction(formData);
  if (result.error) {
    return result;
  }
  redirect("/checkout");
}

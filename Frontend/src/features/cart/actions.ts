"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { isCustomSize, PRODUCT_STATUS, variantProblem } from "@/constants/catalog";
import { productService } from "@/lib/api/products";
import { bagLineLimit } from "@/lib/bag-line";
import { type CartState, fitsCartCookie, readCart, writeCart } from "@/lib/cart-cookie";
import { type CartLineIdentity, readCustomizationInput, sameCartLine } from "@/lib/cart-line";
import { toUserErrorMessage } from "@/lib/errors/action-error";
import { parseSchema } from "@/lib/parse-schema";
import { readWishlist, writeWishlist } from "@/lib/wishlist-cookie";
import { uuidSchema } from "@/schemas/common";
import { cartItemSchema, CHECKOUT_LIMITS } from "@/schemas/order";

export type CartActionResult = { ok?: boolean; error?: string };

/** Quantity 0 removes the line; more than the limit is lowered to it, with a message. */
const quantityUpdateSchema = z.coerce.number().int().min(0).max(10_000);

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

function limitMessage(stock: number, limit: number, inBag: number): string {
  const reason = limit === CHECKOUT_LIMITS.maxQuantity ? `You can buy up to ${limit} of one item.` : `Only ${stock} left.`;
  return inBag > 0 ? `${reason} Your bag already has ${inBag}.` : reason;
}

/** Units of one product over all its sizes and colours; they share one stock. */
function unitsInBag(cart: CartState, productId: string): number {
  return cart.items.reduce((sum, item) => (item.productId === productId ? sum + item.quantity : sum), 0);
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
  if (product.stock < 1) {
    return { error: "This product is out of stock." };
  }
  const variant = variantProblem(product, item);
  if (variant) {
    return { error: variant };
  }
  const inBag = unitsInBag(cart, item.productId);
  const nextQuantity = (existing?.quantity ?? 0) + item.quantity;
  const limit = bagLineLimit(product, { quantity: existing?.quantity ?? 0 }, inBag);
  if (nextQuantity > limit) {
    return { error: limitMessage(product.stock, limit, inBag) };
  }
  if (existing) {
    existing.quantity = nextQuantity;
  } else {
    cart.items.push({ ...item, quantity: nextQuantity });
  }
  if (cart.items.length > CHECKOUT_LIMITS.maxItems || !fitsCartCookie(cart)) {
    return { error: "Your bag is full. Check out or remove an item before adding another." };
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

export async function updateCartQuantityAction(formData: FormData): Promise<CartActionResult> {
  try {
    const quantity = parseSchema(quantityUpdateSchema, formData.get("quantity"));
    const key = readLineIdentity(formData);
    const cart = await readCart();
    const existing = cart.items.find((item) => sameCartLine(item, key));
    if (!existing) {
      // Changed in another tab: show the bag as it is now.
      refresh();
      return { error: "This item is no longer in your bag." };
    }
    if (quantity === 0) {
      await writeCart({ items: cart.items.filter((item) => item !== existing) });
      return { ok: true };
    }
    const [product] = await productService.getByIds([existing.productId]);
    if (product?.status !== PRODUCT_STATUS.PUBLISHED || product.stock < 1) {
      refresh();
      return { error: "This item is no longer available." };
    }
    const limit = bagLineLimit(product, existing, unitsInBag(cart, existing.productId));
    // Lowering the quantity is always allowed, even while it is still above what is left.
    existing.quantity = quantity < existing.quantity ? quantity : Math.max(1, Math.min(quantity, limit));
    await writeCart(cart);
    return quantity > limit && existing.quantity !== quantity
      ? { error: `${limitMessage(product.stock, limit, 0)} Your bag has ${existing.quantity}.` }
      : { ok: true };
  } catch (error) {
    return { error: toUserErrorMessage(error, "cart.quantity") };
  }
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

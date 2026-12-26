"use server";

import { revalidatePath } from "next/cache";
import { redirect, unstable_rethrow } from "next/navigation";
import { z } from "zod";

import { PRODUCT_STATUS } from "@/constants/catalog";
import { accountApi } from "@/lib/api/account";
import { orderService } from "@/lib/api/orders";
import { productService } from "@/lib/api/products";
import { AppError } from "@/lib/app-error";
import { readCart, writeCart } from "@/lib/cart-cookie";
import { sameCartLine } from "@/lib/cart-line";
import { toUserErrorMessage } from "@/lib/errors/action-error";
import { changePasswordSchema, updateProfileSchema } from "@/schemas/auth";
import { CHECKOUT_LIMITS } from "@/schemas/order";

export type AccountFormState = {
  ok?: boolean;
  error?: string;
  fields?: Partial<Record<string, string>>;
  /** What was typed (never passwords), so a failed save keeps the form filled. */
  values?: Partial<Record<string, string>>;
};

function text(formData: FormData, name: string): string {
  return String(formData.get(name) ?? "");
}

function fieldErrors(issues: { path: PropertyKey[]; message: string }[]): Partial<Record<string, string>> {
  const fields: Partial<Record<string, string>> = {};
  for (const issue of issues) {
    fields[String(issue.path[0] ?? "form")] ??= issue.message;
  }
  return fields;
}

function signedOut(error: unknown): boolean {
  return error instanceof AppError && error.statusCode === 401;
}

export async function updateProfileAction(_prev: AccountFormState, formData: FormData): Promise<AccountFormState> {
  const values = { name: text(formData, "name"), email: text(formData, "email") };
  const parsed = updateProfileSchema.safeParse({ ...values, currentPassword: text(formData, "currentPassword") || undefined });
  if (!parsed.success) {
    return { values, fields: fieldErrors(parsed.error.issues) };
  }
  try {
    await accountApi.updateProfile(parsed.data);
  } catch (error) {
    unstable_rethrow(error);
    if (signedOut(error)) {
      redirect("/account/login?next=/account/settings");
    }
    if (error instanceof AppError && error.fields.length > 0) {
      return { values, fields: fieldErrors(error.fields.map((item) => ({ path: [item.field], message: item.message }))) };
    }
    return { values, error: toUserErrorMessage(error, "account.profile") };
  }
  revalidatePath("/account", "layout");
  return { ok: true };
}

export async function changePasswordAction(_prev: AccountFormState, formData: FormData): Promise<AccountFormState> {
  const parsed = changePasswordSchema.safeParse({
    currentPassword: text(formData, "currentPassword"),
    password: text(formData, "password"),
    confirmPassword: text(formData, "confirmPassword"),
  });
  if (!parsed.success) {
    return { fields: fieldErrors(parsed.error.issues) };
  }
  try {
    await accountApi.changePassword(parsed.data);
  } catch (error) {
    unstable_rethrow(error);
    if (signedOut(error)) {
      return { fields: { currentPassword: "Your current password is incorrect." } };
    }
    return { error: toUserErrorMessage(error, "account.password") };
  }
  return { ok: true };
}

const addressFormSchema = z.object({
  id: z.uuid().optional(),
  label: z.string().trim().min(1, "Give it a name, e.g. Home").max(40),
  fullName: z.string().trim().min(2, "Enter the recipient's name").max(120),
  phone: z.string().trim().min(7, "Enter a phone number").max(20),
  address: z.string().trim().min(5, "Enter the street address").max(300),
  city: z.string().trim().min(2, "Enter the city").max(100),
  postalCode: z.string().trim().min(3, "Enter the postal code").max(20),
  isDefault: z.boolean(),
});

export async function saveAddressAction(_prev: AccountFormState, formData: FormData): Promise<AccountFormState> {
  const id = text(formData, "id");
  const values = Object.fromEntries([...formData].filter((entry): entry is [string, string] => typeof entry[1] === "string"));
  const parsed = addressFormSchema.safeParse({
    id: id || undefined,
    label: text(formData, "label") || "Home",
    fullName: text(formData, "fullName"),
    phone: text(formData, "phone"),
    address: text(formData, "address"),
    city: text(formData, "city"),
    postalCode: text(formData, "postalCode"),
    isDefault: formData.get("isDefault") === "on",
  });
  if (!parsed.success) {
    return { values, fields: fieldErrors(parsed.error.issues) };
  }
  try {
    await accountApi.saveAddress(parsed.data);
  } catch (error) {
    unstable_rethrow(error);
    if (signedOut(error)) {
      redirect("/account/login?next=/account/addresses");
    }
    return { values, error: toUserErrorMessage(error, "account.address.save") };
  }
  revalidatePath("/account/addresses");
  return { ok: true };
}

export async function deleteAddressAction(formData: FormData): Promise<void> {
  try {
    await accountApi.deleteAddress(text(formData, "id"));
  } catch (error) {
    unstable_rethrow(error);
    if (signedOut(error)) {
      redirect("/account/login?next=/account/addresses");
    }
    toUserErrorMessage(error, "account.address.delete");
  }
  revalidatePath("/account/addresses");
}

/** Puts the items of a past order back in the bag (those still on sale), then opens the cart. */
export async function buyAgainAction(formData: FormData): Promise<void> {
  const order = await orderService.getByOrderNumber(text(formData, "orderNumber"));
  const products = await productService.getByIds([...new Set(order.items.map((item) => item.productId))]);
  const cart = await readCart();
  for (const item of order.items) {
    const product = products.find((candidate) => candidate.id === item.productId);
    if (!product || product.status !== PRODUCT_STATUS.PUBLISHED || product.stock < 1) {
      continue;
    }
    const line = { productId: item.productId, size: item.size, color: item.color, customization: item.customization };
    const limit = Math.min(product.stock, CHECKOUT_LIMITS.maxQuantity);
    const existing = cart.items.find((candidate) => sameCartLine(candidate, line));
    if (existing) {
      existing.quantity = Math.min(limit, existing.quantity + item.quantity);
    } else if (cart.items.length < CHECKOUT_LIMITS.maxItems) {
      cart.items.push({ ...line, colorHex: item.colorHex, quantity: Math.min(limit, item.quantity) });
    }
  }
  await writeCart(cart);
  redirect("/cart");
}

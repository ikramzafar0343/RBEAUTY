"use server";

import { revalidatePath } from "next/cache";
import { redirect, unstable_rethrow } from "next/navigation";

import { choiceStock, PRODUCT_STATUS, variantProblem } from "@/constants/catalog";
import { accountApi } from "@/lib/api/account";
import { orderService } from "@/lib/api/orders";
import { productService } from "@/lib/api/products";
import { AppError } from "@/lib/app-error";
import { readCart, writeCart } from "@/lib/cart-cookie";
import { sameCartLine } from "@/lib/cart-line";
import { toUserErrorMessage } from "@/lib/errors/action-error";
import { saveAddressSchema } from "@/schemas/address";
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

export async function saveAddressAction(_prev: AccountFormState, formData: FormData): Promise<AccountFormState> {
  const id = text(formData, "id");
  const parsed = saveAddressSchema.safeParse({
    id: id || undefined,
    label: text(formData, "label") || "Home",
    fullName: text(formData, "fullName"),
    phone: text(formData, "phone"),
    address: text(formData, "address"),
    address2: text(formData, "address2"),
    city: text(formData, "city"),
    state: text(formData, "state"),
    postalCode: text(formData, "postalCode"),
    isDefault: formData.get("isDefault") === "on",
  });
  if (!parsed.success) {
    return { fields: fieldErrors(parsed.error.issues) };
  }
  try {
    await accountApi.saveAddress(parsed.data);
  } catch (error) {
    unstable_rethrow(error);
    if (signedOut(error)) {
      redirect("/account/login?next=/account/addresses");
    }
    return { error: toUserErrorMessage(error, "account.address.save") };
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
  let short = false;
  for (const item of order.items) {
    const product = products.find((candidate) => candidate.id === item.productId);
    if (!product || product.status !== PRODUCT_STATUS.PUBLISHED || choiceStock(product, item) < 1 || variantProblem(product, item)) {
      short = true;
      continue;
    }
    const line = { productId: item.productId, size: item.size, color: item.color, customization: item.customization };
    const limit = Math.min(choiceStock(product, item), CHECKOUT_LIMITS.maxQuantity);
    const existing = cart.items.find((candidate) => sameCartLine(candidate, line));
    short ||= (existing?.quantity ?? 0) + item.quantity > limit;
    if (existing) {
      existing.quantity = Math.min(limit, existing.quantity + item.quantity);
    } else {
      cart.items.push({ ...line, colorHex: item.colorHex, quantity: Math.min(limit, item.quantity) });
    }
  }
  await writeCart(cart);
  redirect(short ? "/cart?unavailable=1" : "/cart");
}

"use server";

import { revalidatePath } from "next/cache";

import { parseSchema } from "@/lib/parse-schema";
import { readWishlist, writeWishlist } from "@/lib/wishlist-cookie";
import { uuidSchema } from "@/schemas/common";
import { wishlistStateSchema } from "@/schemas/order";

export async function toggleWishlistAction(formData: FormData): Promise<void> {
  const id = parseSchema(uuidSchema, String(formData.get("productId") ?? ""));
  const wishlist = await readWishlist();
  const ids = wishlist.ids.includes(id) ? wishlist.ids.filter((value) => value !== id) : [...wishlist.ids, id];
  await writeWishlist(parseSchema(wishlistStateSchema, { ids }));
  revalidatePath("/", "layout");
  revalidatePath("/wishlist");
}

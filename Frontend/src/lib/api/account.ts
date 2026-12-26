import "server-only";

import { z } from "zod";

import { apiRequest } from "@/lib/api/client";
import { pathSegment, toQuery } from "@/lib/api/path";
import { okSchema, orderListSchema } from "@/lib/api/schemas";
import { cartStateSchema } from "@/schemas/order";

/** The signed-in customer's own data: orders, saved bag, profile, password and address book. */

const accountUserSchema = z.object({
  user: z.object({ id: z.string(), name: z.string(), email: z.string() }),
});

const addressSchema = z
  .object({
    id: z.string(),
    label: z.string(),
    full_name: z.string(),
    phone: z.string(),
    address: z.string(),
    city: z.string(),
    postal_code: z.string(),
    is_default: z.boolean(),
  })
  .transform((row) => ({
    id: row.id,
    label: row.label,
    fullName: row.full_name,
    phone: row.phone,
    address: row.address,
    city: row.city,
    postalCode: row.postal_code,
    isDefault: row.is_default,
  }));

export type SavedAddress = z.output<typeof addressSchema>;

export type AddressInput = {
  id?: string | undefined;
  label: string;
  fullName: string;
  phone: string;
  address: string;
  city: string;
  postalCode: string;
  isDefault: boolean;
};

const addressIdSchema = z.uuid();

export const accountApi = {
  listOrders: async (page = 1, limit = 10) =>
    apiRequest("GET", `/orders${toQuery({ page, limit })}`, { schema: orderListSchema }),
  getBag: async () => apiRequest("GET", "/account/bag", { schema: cartStateSchema }),
  putBag: async (state: z.input<typeof cartStateSchema>) =>
    apiRequest("PUT", "/account/bag", { schema: cartStateSchema, body: state }),
  updateProfile: async (input: { name: string; email: string; currentPassword?: string | undefined }) =>
    apiRequest("PATCH", "/account/profile", { schema: accountUserSchema, body: input }),
  changePassword: async (input: { currentPassword: string; password: string; confirmPassword: string }) =>
    apiRequest("PATCH", "/account/password", { schema: okSchema, body: input }),
  listAddresses: async () => apiRequest("GET", "/account/addresses", { schema: z.array(addressSchema) }),
  saveAddress: async (input: AddressInput) =>
    apiRequest("POST", "/account/addresses", { schema: addressSchema, body: input }),
  deleteAddress: async (id: string) =>
    apiRequest("DELETE", `/account/addresses/${pathSegment(id, addressIdSchema)}`, { schema: okSchema }),
};

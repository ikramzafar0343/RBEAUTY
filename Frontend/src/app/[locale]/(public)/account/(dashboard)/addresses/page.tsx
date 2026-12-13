import type { Metadata } from "next";

import { AddressBook } from "@/features/account/address-book";
import { requireCustomer } from "@/features/account/require-customer";
import { accountApi } from "@/lib/api/account";
import { pageMetadata } from "@/lib/seo/metadata";

export const metadata: Metadata = pageMetadata({
  title: "Addresses",
  description: "Delivery addresses saved to your account.",
  path: "/account/addresses",
  index: false,
});

export default async function AccountAddressesPage() {
  await requireCustomer("/account/addresses");
  const addresses = await accountApi.listAddresses();
  return (
    <section className="account-card" aria-labelledby="addresses-heading">
      <div className="account-card-head">
        <h2 id="addresses-heading" className="account-card-title">
          Delivery addresses
        </h2>
      </div>
      <p className="account-order-meta">Your default address is filled in for you at checkout.</p>
      <AddressBook addresses={addresses} />
    </section>
  );
}

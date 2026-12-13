import type { Metadata } from "next";

import { requireCustomer } from "@/features/account/require-customer";
import { PasswordForm, ProfileForm } from "@/features/account/settings-forms";
import { pageMetadata } from "@/lib/seo/metadata";

export const metadata: Metadata = pageMetadata({
  title: "Account settings",
  description: "Your name, email and password.",
  path: "/account/settings",
  index: false,
});

export default async function AccountSettingsPage() {
  const user = await requireCustomer("/account/settings");
  return (
    <div className="account-stack">
      <section className="account-card" aria-labelledby="profile-heading">
        <h2 id="profile-heading" className="account-card-title">
          Your details
        </h2>
        <ProfileForm name={user.name} email={user.email} />
      </section>
      <section className="account-card" aria-labelledby="password-heading">
        <h2 id="password-heading" className="account-card-title">
          Password
        </h2>
        <PasswordForm />
      </section>
    </div>
  );
}

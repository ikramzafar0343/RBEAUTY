import type { ReactNode } from "react";

import { AccountNav } from "@/features/account/account-nav";
import { requireCustomer } from "@/features/account/require-customer";

export default async function AccountDashboardLayout({ children }: { children: ReactNode }) {
  const user = await requireCustomer("/account");
  const firstName = user.name.trim().split(/\s+/)[0] || user.name;
  return (
    <div className="account-page">
      <div className="mx-auto max-w-[1200px] px-6 md:px-12">
        <header className="account-header">
          <span className="section-intro-eyebrow">Your account</span>
          <h1 className="account-title">Hello, {firstName}</h1>
          <p className="account-subtitle">{user.email}</p>
        </header>
        <div className="account-layout">
          <AccountNav />
          <div className="account-content">{children}</div>
        </div>
      </div>
    </div>
  );
}

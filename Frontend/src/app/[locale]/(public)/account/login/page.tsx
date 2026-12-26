import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { BackLink } from "@/components/ui/back-link";
import { AuthPanel } from "@/features/account/auth-forms";
import { StaffSessionNotice } from "@/features/account/staff-session-notice";
import { pageMetadata } from "@/lib/seo/metadata";
import { getSessionUser, isStaff } from "@/lib/session";

export const metadata: Metadata = pageMetadata({
  title: "Sign in",
  description: "Sign in or create an account to track orders and keep your bag on every device.",
  path: "/account/login",
  index: false,
});

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

function safeNext(raw: string | string[] | undefined): string {
  const value = typeof raw === "string" ? raw : "";
  return value.startsWith("/") && !value.startsWith("//") && !value.startsWith("/\\") ? value : "/account";
}

export default async function AccountLoginPage({ searchParams }: Props) {
  const query = await searchParams;
  const next = safeNext(query.next);
  const user = await getSessionUser();
  if (user && !isStaff(user)) {
    redirect(next);
  }
  return (
    <div className="info-page account-auth-page">
      <div className="mx-auto max-w-[30rem] px-6">
        <BackLink href="/" label="Back to home" />
        <header className="section-intro account-auth-intro">
          <span className="section-intro-eyebrow">Your account</span>
          <h1 className="section-intro-title">Welcome back</h1>
          <p className="section-intro-description">See your orders, track deliveries and pick up your bag where you left it.</p>
        </header>
        {user ? (
          <StaffSessionNotice email={user.email} next={next} />
        ) : (
          <AuthPanel next={next} initialMode={query.mode === "register" ? "register" : "signin"} />
        )}
      </div>
    </div>
  );
}

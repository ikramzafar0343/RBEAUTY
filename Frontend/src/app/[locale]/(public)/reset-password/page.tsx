import type { Metadata } from "next";

import { ResetPasswordForm } from "@/features/account/password-reset-forms";
import { pageMetadata } from "@/lib/seo/metadata";

export const metadata: Metadata = pageMetadata({
  title: "Choose a new password",
  description: "Set a new password for your account.",
  path: "/reset-password",
  index: false,
});

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function ResetPasswordPage({ searchParams }: Props) {
  const { token } = await searchParams;
  return (
    <div className="info-page account-auth-page">
      <div className="mx-auto max-w-[30rem] px-6">
        <header className="section-intro account-auth-intro">
          <span className="section-intro-eyebrow">Your account</span>
          <h1 className="section-intro-title">Choose a new password</h1>
          <p className="section-intro-description">Signing in again is needed on every device afterwards.</p>
        </header>
        <ResetPasswordForm token={typeof token === "string" ? token : ""} />
      </div>
    </div>
  );
}

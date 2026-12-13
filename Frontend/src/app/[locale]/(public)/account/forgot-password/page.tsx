import type { Metadata } from "next";

import { ForgotPasswordForm } from "@/features/account/password-reset-forms";
import { pageMetadata } from "@/lib/seo/metadata";

export const metadata: Metadata = pageMetadata({
  title: "Forgot password",
  description: "Get a link to choose a new password.",
  path: "/account/forgot-password",
  index: false,
});

export default function ForgotPasswordPage() {
  return (
    <div className="info-page account-auth-page">
      <div className="mx-auto max-w-[30rem] px-6">
        <header className="section-intro account-auth-intro">
          <span className="section-intro-eyebrow">Your account</span>
          <h1 className="section-intro-title">Forgot your password?</h1>
          <p className="section-intro-description">Enter your email and we&apos;ll send you a link to choose a new one.</p>
        </header>
        <ForgotPasswordForm />
      </div>
    </div>
  );
}

import Link from "next/link";

import { signOutAction } from "@/features/account/auth-actions";

/**
 * Shown on the shop sign-in page while a staff member is signed in to the admin. The admin and the
 * shop share one session in a browser, so a customer account needs the admin signed out first.
 */
export function StaffSessionNotice({ email, next }: { email: string; next: string }) {
  return (
    <section className="account-staff-notice" aria-labelledby="staff-notice-title">
      <h2 id="staff-notice-title" className="account-staff-notice-title">
        You&apos;re signed in to the store admin
      </h2>
      <p className="account-staff-notice-text">
        {email} is a staff account, so it has no customer orders or bag. To shop with a customer account in
        this browser, sign out of the admin first, or use a private window.
      </p>
      <div className="account-staff-notice-actions">
        <Link href="/admin" className="luxury-button-solid">
          Go to admin
        </Link>
        <form action={signOutAction}>
          <input type="hidden" name="next" value={`/account/login?next=${encodeURIComponent(next)}`} />
          <button type="submit" className="luxury-button-outline">
            Sign out of admin
          </button>
        </form>
      </div>
    </section>
  );
}

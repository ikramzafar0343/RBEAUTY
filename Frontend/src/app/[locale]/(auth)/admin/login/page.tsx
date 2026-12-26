import "@/features/admin/admin.css";

import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { CmsImage } from "@/components/media/cms-image";
import { brandName } from "@/constants/brand";
import { ADMIN_ROLES } from "@/constants/roles";
import { AdminLoginForm } from "@/features/admin/auth/AdminLoginForm";
import { safeAdminPath } from "@/features/admin/model/returnPath";
import { firstParam } from "@/features/admin/model/searchParams";
import { getSessionUser } from "@/lib/session";
import { getStorefront } from "@/lib/storefront";

export const metadata: Metadata = {
  title: "Admin sign in",
  robots: { index: false, follow: false },
};

export default async function AdminLoginPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const next = safeAdminPath(firstParam((await searchParams).next)) ?? "/admin";
  const user = await getSessionUser();
  if (user && ADMIN_ROLES.includes(user.role)) {
    redirect(next);
  }
  const storefront = await getStorefront();
  const banner = storefront.content.authAdminSrc;

  return (
    <main className="admin-root grid lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
      <section
        aria-hidden="true"
        className="relative hidden overflow-hidden bg-(--a-primary) text-white lg:flex lg:flex-col lg:justify-between lg:p-12"
      >
        {banner ? (
          <CmsImage src={banner} alt="" fill sizes="50vw" className="object-cover opacity-35 mix-blend-luminosity" />
        ) : null}
        <div className="absolute inset-0 bg-[linear-gradient(160deg,rgba(17,17,17,0.55)_0%,rgba(10,10,10,0.92)_78%)]" />
        <p className="brand-logo-mark brand-logo-mark--auth relative self-start text-white">
          <span className="brand-logo-mark-text">{brandName}</span>
        </p>
        <div className="relative max-w-md">
          <p className="text-[12px] font-semibold tracking-[0.18em] text-white/70 uppercase">Store admin</p>
          <p className="mt-3 text-[34px] leading-[1.15] font-semibold">Gear up. Groom better — and run the shop.</p>
          <p className="mt-4 text-[15px] leading-relaxed text-white/75">
            Orders, products, discounts and your online store, in one place.
          </p>
        </div>
      </section>

      <section className="flex min-h-dvh flex-col items-center justify-center px-5 py-12">
        <div className="w-full max-w-[400px]">
          <p className="brand-logo-mark brand-logo-mark--inline mb-10 text-(--a-fg) lg:hidden">
            <span className="brand-logo-mark-text">{brandName}</span>
          </p>
          <h1 className="text-[26px] leading-tight font-semibold">Sign in to admin</h1>
          <p className="mt-1.5 mb-8 text-[14.5px] text-(--a-fg-2)">
            Use your staff account. You&apos;ll confirm with your passcode next.
          </p>
          <div className="rounded-[16px] border border-(--a-border) bg-(--a-surface) p-6 shadow-(--a-shadow-card) sm:p-7">
            <AdminLoginForm next={next} />
          </div>
          <p className="mt-8 text-center text-[12.5px] text-(--a-fg-3)">
            {brandName} · Authorised staff only
          </p>
        </div>
      </section>
    </main>
  );
}

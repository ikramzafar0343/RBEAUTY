import { cookies } from "next/headers";
import type { ReactNode } from "react";

import { CursorDot } from "@/components/motion/cursor-dot";
import { SmoothScroll } from "@/components/motion/smooth-scroll";
import { sessionCookieName } from "@/constants/cookies";
import { BagDrawer } from "@/features/cart/bag-drawer";
import { SiteFooter } from "@/features/navigation/site-footer";
import { SiteHeader } from "@/features/navigation/site-header";
import { NewsletterForm } from "@/features/newsletter/newsletter-form";
import { ChatWidgetLoader } from "@/features/support/chat-widget-loader";
import { resolveAndPruneCart } from "@/lib/resolve-cart";
import { getStorefront } from "@/lib/storefront";
import { readWishlist } from "@/lib/wishlist-cookie";

export default async function PublicLayout({ children }: { children: ReactNode }) {
  const [cart, wishlist, storefront, cookieStore] = await Promise.all([
    resolveAndPruneCart(),
    readWishlist(),
    getStorefront(),
    cookies(),
  ]);
  return (
    <div className="flex min-h-screen flex-col">
      <a href="#main-content" className="skip-link">
        Skip to content
      </a>
      <SmoothScroll />
      <CursorDot />
      <SiteHeader
        cartCount={cart.count}
        wishlistCount={wishlist.ids.length}
        signedIn={Boolean(cookieStore.get(sessionCookieName)?.value)}
        megaMenus={storefront.content.megaMenus}
        navLinks={storefront.content.navLinks}
      />
      <BagDrawer />
      <main id="main-content" className="flex-1">
        {children}
      </main>
      <SiteFooter content={storefront.content} newsletter={<NewsletterForm />} />
      <ChatWidgetLoader />
    </div>
  );
}

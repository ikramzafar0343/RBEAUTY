import type { ReactNode } from "react";

import { CursorDot } from "@/components/motion/cursor-dot";
import { SmoothScroll } from "@/components/motion/smooth-scroll";
import { BagDrawer } from "@/features/cart/bag-drawer";
import { SiteFooter } from "@/features/navigation/site-footer";
import { SiteHeader } from "@/features/navigation/site-header";
import { NewsletterForm } from "@/features/newsletter/newsletter-form";
import { ChatWidgetLoader } from "@/features/support/chat-widget-loader";
import { reportError } from "@/lib/errors/action-error";
import { resolveAndPruneCart } from "@/lib/resolve-cart";
import { getShopperUser } from "@/lib/session";
import { getStorefront } from "@/lib/storefront";
import { readWishlist } from "@/lib/wishlist-cookie";

/** Signed in as a shopper? Staff count as signed out here; an API hiccup must not break every page. */
async function shopperSignedIn(): Promise<boolean> {
  try {
    return Boolean(await getShopperUser());
  } catch (error) {
    reportError(error, "storefront.header_session");
    return false;
  }
}

export default async function PublicLayout({ children }: { children: ReactNode }) {
  const [cart, wishlist, storefront, signedIn] = await Promise.all([
    resolveAndPruneCart(),
    readWishlist(),
    getStorefront(),
    shopperSignedIn(),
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
        signedIn={signedIn}
        megaMenus={storefront.content.megaMenus}
        navLinks={storefront.content.navLinks}
      />
      <BagDrawer />
      <main id="main-content" className="flex-1">
        {children}
      </main>
      {/* Before the footer: on the phone bag and checkout the button is a row at this place. */}
      <ChatWidgetLoader />
      <SiteFooter content={storefront.content} newsletter={<NewsletterForm />} />
    </div>
  );
}

import { type StoreCardGlow, storeCardGlowCss } from "@/constants/card-glow";
import { type StorefrontTheme, themeToCss } from "@/constants/storefront";

/** CMS theme + store-wide card glow as `:root` custom properties (values are validated hex/enums). */
export function ThemeStyle({ theme, cardGlow }: { theme: StorefrontTheme; cardGlow: StoreCardGlow }) {
  return <style dangerouslySetInnerHTML={{ __html: `${themeToCss(theme)}${storeCardGlowCss(cardGlow)}` }} />;
}

import type { ComponentType } from "react";

import type { SectionEditorProps } from "../model/editorState";
import type { EditorSectionId } from "../model/sections";
import { CollectionSettings, MatchingLooksSettings } from "./CollectionSettings";
import { BestSellerSettings, CategorySettings, HeroSettings } from "./HeroSettings";
import { ClosingSettings, FaqSettings, FooterSettings, LookbookSettings } from "./LookbookFaqSettings";
import { CheckoutSettings, PagesSettings } from "./PagesCheckoutSettings";
import { NavigationSettings, ThemeSettings } from "./SiteSettings";
import { BrandStorySettings, CustomiseSettings, WhyRbeautySettings } from "./StorySettings";

/** Settings panel rendered in the right-hand pane for each editor section. */
export const SECTION_SETTINGS: Record<EditorSectionId, ComponentType<SectionEditorProps>> = {
  hero: HeroSettings,
  categories: CategorySettings,
  bestSellers: BestSellerSettings,
  whyRbeauty: WhyRbeautySettings,
  customise: CustomiseSettings,
  brandStory: BrandStorySettings,
  lookbook: LookbookSettings,
  faq: FaqSettings,
  closing: ClosingSettings,
  footer: FooterSettings,
  theme: ThemeSettings,
  navigation: NavigationSettings,
  collections: CollectionSettings,
  matchingLooks: MatchingLooksSettings,
  pages: PagesSettings,
  checkout: CheckoutSettings,
};

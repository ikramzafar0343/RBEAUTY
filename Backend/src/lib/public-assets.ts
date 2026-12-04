import { RBEAUTY } from "@/constants/rbeauty-assets";

/** Map retired / legacy asset paths onto current RBEAUTY assets. */
const PUBLIC_ASSET_ALIASES: Record<string, string> = {
  "/assets/images/women.jpg": RBEAUTY.storyPrimary,
  "/assets/images/women.png": RBEAUTY.storyPrimary,
  "/assets/images/aminoAcidGelCleanser.png": RBEAUTY.clippersTrimmers,
  "/assets/images/lumieNightCream.png": RBEAUTY.shearsScissors,
  "/assets/images/cocoVelvetBodyPolish.png": RBEAUTY.stylingProducts,
  "/assets/images/pdrnSerum.png": RBEAUTY.toolsAccessories,
  "/assets/images/clgnCollagenPeelOffMask.png": RBEAUTY.barberKits,
  "/assets/images/vitaminCRadianceSerum.png": RBEAUTY.highlights,
  "/assets/images/newArrival.jpg": RBEAUTY.newArrivals,
  "/assets/images/zermaeWordmark.png": "/assets/images/rbeauty-mark.webp",
  "/assets/images/zermaeWordmarkOnLight.png": "/assets/images/rbeauty-mark.webp",
  "/assets/images/zermaeCaps.png": "/assets/images/rbeauty-mark.webp",
  "/assets/images/zermaeCapsOnLight.png": "/assets/images/rbeauty-mark.webp",
  "/assets/images/saddlera_wordmark.jpg": "/assets/images/rbeauty-mark.webp",
  "/assets/images/saddlera_caps.jpg": "/assets/images/rbeauty-mark.webp",
  "/assets/images/musafir-mark.webp": "/assets/images/rbeauty-mark.webp",
  "/assets/images/musafir-mark-on-dark.webp": "/assets/images/rbeauty-mark-on-dark.webp",
  "/assets/images/musafir-coats-blazers.png": RBEAUTY.clippersTrimmers,
  "/assets/images/musafir-shirts.png": RBEAUTY.shearsScissors,
  "/assets/images/musafir-trousers.png": RBEAUTY.stylingProducts,
  "/assets/images/musafir-shoes.png": RBEAUTY.toolsAccessories,
  "/assets/images/musafir-matching-pairs.png": RBEAUTY.barberKits,
  "/assets/images/musafir-new-arrivals.png": RBEAUTY.newArrivals,
  "/assets/images/musafir-hero.png": RBEAUTY.hero,
  "/assets/images/musafir-story-primary.jpg": RBEAUTY.storyPrimary,
  "/assets/images/musafir-story-secondary.png": RBEAUTY.storySecondary,
  "/assets/images/musafir-story-portrait.png": RBEAUTY.storyPortrait,
  "/assets/images/musafir-auth-login.png": RBEAUTY.authLogin,
  "/assets/images/musafir-auth-register.png": RBEAUTY.authRegister,
  "/assets/images/musafir-about.jpg": RBEAUTY.about,
  "/assets/images/musafir-contact.jpg": RBEAUTY.contact,
  "/assets/images/musafir-faq.png": RBEAUTY.faq,
  "/assets/images/musafir-glow.jpg": RBEAUTY.glow,
  "/assets/images/musafir-highlights.png": RBEAUTY.highlights,
  "/assets/images/rbeauty-collection.png": RBEAUTY.collection,
  "/assets/images/musafir-float-a.png": RBEAUTY.floatA,
  "/assets/images/musafir-float-b.png": RBEAUTY.floatB,
  "/assets/images/musafir-float-c.png": RBEAUTY.floatC,
  "/assets/images/musafir-float-d.png": RBEAUTY.floatD,
  "/assets/images/musafir-float-e.png": RBEAUTY.floatE,
  "/assets/images/musafir-look-01.jpg": RBEAUTY.look01,
  "/assets/images/musafir-look-02.jpg": RBEAUTY.look02,
  "/assets/images/musafir-look-03.jpg": RBEAUTY.look03,
  "/assets/images/musafir-look-04.jpg": RBEAUTY.look04,
  "/assets/images/musafir-look-05.jpg": RBEAUTY.look05,
  "/assets/images/musafir-look-06.jpg": RBEAUTY.look06,
  "/assets/images/western_floral_saddle.png": RBEAUTY.clippersTrimmers,
  "/assets/images/western_floral_bridle.png": RBEAUTY.shearsScissors,
  "/assets/images/western_floral_halter.png": RBEAUTY.stylingProducts,
  "/assets/images/western_floral_new_arrivals.png": RBEAUTY.newArrivals,
  "/assets/images/premium_saddle.jpg": RBEAUTY.clippersTrimmers,
  "/assets/images/premium_saddle.png": RBEAUTY.clippersTrimmers,
  "/assets/images/leather_bridle.jpg": RBEAUTY.shearsScissors,
  "/assets/images/leather_bridle.png": RBEAUTY.shearsScissors,
  "/assets/images/premium_halter.jpg": RBEAUTY.stylingProducts,
  "/assets/images/premium_halter.png": RBEAUTY.stylingProducts,
  "/assets/images/leather_care.jpg": RBEAUTY.faq,
  "/assets/images/leather_care.png": RBEAUTY.faq,
  "/assets/images/saddle_hero.jpg": RBEAUTY.storyPrimary,
  "/assets/images/saddlera_leather_care.png": RBEAUTY.faq,
  "/assets/images/hourse_shoe.png": RBEAUTY.toolsAccessories,
  "/assets/images/hero-horse-alpha-poster.webp": RBEAUTY.hero,
  "/assets/images/hero-horse-poster.webp": RBEAUTY.hero,
  "/assets/images/hero-poster.webp": RBEAUTY.hero,
  "/assets/images/hero-poster.png": RBEAUTY.hero,
  "/assets/videos/heroVideo.mp4": RBEAUTY.hero,
  "/assets/videos/hero-horse-720.mp4": RBEAUTY.hero,
  "/assets/videos/hero-horse-480.mp4": RBEAUTY.hero,
  "/assets/videos/hero-horse-alpha-hd.mp4": RBEAUTY.hero,
  "/assets/videos/hero-horse-alpha-sd.mp4": RBEAUTY.hero,
};

/** Map replaced marketing rasters onto cache-busted filenames (`*.blk1.*`). */
function withAssetVersion(src: string): string {
  const pathOnly = src.split(/[?#]/)[0] ?? src;
  if (!pathOnly.startsWith("/assets/images/")) {
    return pathOnly;
  }
  if (/rbeauty-mark/i.test(pathOnly) || /\.blk1\./i.test(pathOnly)) {
    return pathOnly;
  }
  if (pathOnly.includes("/assets/videos/")) {
    return pathOnly;
  }
  return pathOnly.replace(/(\.[a-z0-9]+)$/i, ".blk1$1");
}

export function resolvePublicAssetSrc(src: string): string {
  const trimmed = String(src ?? "").trim();
  if (!trimmed) {
    return trimmed;
  }
  const pathOnly = trimmed.split(/[?#]/)[0] ?? trimmed;
  const resolved = PUBLIC_ASSET_ALIASES[pathOnly] ?? PUBLIC_ASSET_ALIASES[trimmed] ?? pathOnly;
  return withAssetVersion(resolved);
}

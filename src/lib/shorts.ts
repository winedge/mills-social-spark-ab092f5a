/**
 * YouTube Shorts from @MillsModernSocialTempe, shown on the Events and Party pages.
 * Each video appears on exactly one page (src/lib/shorts.test.ts enforces this).
 * They are embedded from YouTube, not downloaded or re-hosted.
 */
export type Short = { id: string; title: string; orientation?: "landscape" };

export const CHANNEL_SHORTS_URL = "https://www.youtube.com/@MillsModernSocialTempe/shorts";

/** Live music, game day, themed nights and events: the Events page. */
export const EVENT_SHORTS: Short[] = [
  { id: "Axd9TMgpBVE", title: "Seka Aleksić @ Mill's Modern Social Tempe" },
  { id: "WYBeLkhgbUo", title: "Sasa Matic @ Mill's Modern Social Tempe" },
  { id: "Nqkx4ksmnhc", title: "Steelers Nation took over Mill's Modern Social tonight!" },
  { id: "KcfLXTwfhrw", title: "Bollywood Night @ Mill's Modern Social Tempe" },
  { id: "AUQkROEJvyI", title: "Halloween Night @ Mill's Modern Social Tempe" },
  { id: "y7O49_ldx0I", title: "APA Mill's Modern Social Tempe", orientation: "landscape" },
];

/** Parties, weekly nights and celebrations: the Party page. */
export const PARTY_SHORTS: Short[] = [
  { id: "EO_6WgLdlPQ", title: "Thursday Nights @MillsModernSocial" },
  { id: "I2qoQxSvdmQ", title: "Cinco de Mayo @ Mill's Modern Social Tempe" },
  { id: "nDGTFuzEePU", title: "WOLFX x CLUB MODERN @ Mill's Modern Social" },
];

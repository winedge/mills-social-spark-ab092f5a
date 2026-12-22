import { BUSINESS, WEEKLY_HOURS } from "./business-info";

/** The public address after go-live. Canonical links, sitemap and share previews all point here. */
export const SITE_URL = "https://millsmodernsocial.com";
const SHARE_IMAGE = `${SITE_URL}/share.jpg`;

/** Pages listed in the sitemap. */
export const PUBLIC_PATHS = ["/", "/menu", "/events", "/sports", "/play", "/party", "/contact", "/careers", "/privacy"];

/** Title, description, share preview and canonical link for one page. */
export function pageHead(path: string, title: string, description: string) {
  const url = SITE_URL + path;
  return {
    meta: [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { property: "og:url", content: url },
      { property: "og:site_name", content: BUSINESS.name },
      { property: "og:image", content: SHARE_IMAGE },
      { property: "og:image:width", content: "1200" },
      { property: "og:image:height", content: "630" },
      { property: "og:image:alt", content: "Friends sharing food and drinks at Mill's Modern Social in Tempe" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: title },
      { name: "twitter:description", content: description },
      { name: "twitter:image", content: SHARE_IMAGE },
    ],
    links: [{ rel: "canonical", href: url }],
  };
}

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const clock = (h: number) => `${String(h % 24).padStart(2, "0")}:00`;

/** Business details for Google, built from the same hours the site shows. */
export function businessSchema() {
  return {
    "@context": "https://schema.org",
    "@type": "BarOrPub",
    "@id": `${SITE_URL}/#business`,
    name: BUSINESS.name,
    url: SITE_URL,
    image: SHARE_IMAGE,
    telephone: BUSINESS.phoneTel,
    email: "info@millsmodernsocial.com",
    address: {
      "@type": "PostalAddress",
      streetAddress: "83 E Broadway Rd",
      addressLocality: "Tempe",
      addressRegion: "AZ",
      postalCode: "85282",
      addressCountry: "US",
    },
    openingHoursSpecification: DAYS.map((day, i) => ({
      "@type": "OpeningHoursSpecification",
      dayOfWeek: day,
      opens: clock(WEEKLY_HOURS[i][0]),
      closes: clock(WEEKLY_HOURS[i][1]),
    })),
    hasMenu: `${SITE_URL}/menu`,
    sameAs: [BUSINESS.instagramUrl, BUSINESS.facebookUrl],
  };
}

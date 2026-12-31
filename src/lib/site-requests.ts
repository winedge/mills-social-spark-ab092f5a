import { PUBLIC_PATHS, SITE_URL } from "./seo";

/** Old website addresses that people and Google may still use. */
const REDIRECTS: Record<string, string> = {
  "/join-our-team": "/careers",
  "/about": "/",
};

/** A link only bots follow. The web server hangs up on whoever opens it; robots.txt keeps search engines away. */
export const TRAP_PATH = "/guest-list-export";

/** Never listed on Google, even after go-live. */
const PRIVATE_PREFIXES = ["/admin", "/join", "/reset", "/wifi"];

const text = (body: string, type: string) =>
  new Response(body, { headers: { "content-type": `${type}; charset=utf-8`, "cache-control": "public, max-age=3600" } });

/** robots.txt, sitemap.xml and old-address redirects. Null means "let the app handle it". */
export function siteResponse(pathname: string, live: boolean): Response | null {
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
  const target = REDIRECTS[path.toLowerCase()];
  if (target) return new Response(null, { status: 301, headers: { location: target } });

  if (path === "/robots.txt") {
    // Before go-live crawling stays allowed on purpose: a crawler has to load a page to see its noindex header.
    return text(
      live ? `User-agent: *\nDisallow: /admin\nDisallow: ${TRAP_PATH}\nSitemap: ${SITE_URL}/sitemap.xml\n` : "User-agent: *\nDisallow:\n",
      "text/plain",
    );
  }
  if (path === "/sitemap.xml") {
    const urls = PUBLIC_PATHS.map((p) => `  <url><loc>${SITE_URL}${p}</loc></url>`).join("\n");
    return text(
      `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`,
      "application/xml",
    );
  }
  return null;
}

/** Hide everything until go-live; afterwards only the private pages. */
export function shouldHideFromSearch(pathname: string, live: boolean): boolean {
  return !live || PRIVATE_PREFIXES.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}

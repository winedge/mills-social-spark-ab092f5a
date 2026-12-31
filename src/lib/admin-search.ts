/** Every page of the admin panel, as it appears in the address: /admin?page=menu */
export const ADMIN_PAGES = [
  "overview", "reservations", "spaces", "menu", "categories", "party", "sports", "ufc", "nfl",
  "specials", "pulse", "marquee", "hero", "messages", "subscribers", "contactinfo", "settings",
  "unifi", "careers", "applications", "wifi", "wifiguests", "credentials", "team", "trash",
] as const;
export type AdminPageId = (typeof ADMIN_PAGES)[number];

/** Pages with tabs of their own. The first tab is the default and stays out of the address. */
export const PARTY_TABS = ["spaces", "shows", "events-gallery", "party-gallery"] as const;
export const UFC_TABS = ["streaming", "images"] as const;
export const OVERVIEW_TABS = ["traffic", "visitors", "views", "active"] as const;
export const BOOKING_TABS = ["requests", "tonight", "week", "reports"] as const;
export const TEAM_TABS = ["members", "teams", "roles", "activity"] as const;
const TABS: Partial<Record<AdminPageId, readonly string[]>> = { overview: OVERVIEW_TABS, reservations: BOOKING_TABS, party: PARTY_TABS, ufc: UFC_TABS, team: TEAM_TABS };

export type AdminSearch = { page?: AdminPageId; tab?: string };

/**
 * Reads the address safely: anything unknown or mistyped falls back to the overview or the first tab.
 * Both keys are always set, because the router keeps the raw value of any key left out.
 */
export function parseAdminSearch(raw: Record<string, unknown>): AdminSearch {
  const page = ADMIN_PAGES.find((p) => p === raw.page) ?? "overview";
  return {
    page: page === "overview" ? undefined : page,
    tab: TABS[page]?.slice(1).find((t) => t === raw.tab),
  };
}

/** The open tab, or the first one when the address names none. */
export const currentTab = <T extends string>(tabs: readonly [T, ...T[]], tab?: string): T =>
  tabs.find((t) => t === tab) ?? tabs[0];

import { test } from "node:test";
import assert from "node:assert/strict";
import { ADMIN_PAGES, currentTab, parseAdminSearch, PARTY_TABS, UFC_TABS } from "./admin-search";

const OVERVIEW = { page: undefined, tab: undefined };

test("every admin page survives a refresh", () => {
  for (const page of ADMIN_PAGES) {
    assert.deepEqual(parseAdminSearch({ page }), page === "overview" ? OVERVIEW : { page, tab: undefined });
  }
});

test("tabs survive a refresh, and only on the page they belong to", () => {
  assert.equal(parseAdminSearch({ page: "party", tab: "shows" }).tab, "shows");
  assert.equal(parseAdminSearch({ page: "party", tab: "spaces" }).tab, undefined);
  assert.equal(parseAdminSearch({ page: "reservations", tab: "tonight" }).tab, "tonight");
  assert.equal(parseAdminSearch({ page: "ufc", tab: "shows" }).tab, undefined);
  assert.equal(parseAdminSearch({ page: "menu", tab: "shows" }).tab, undefined);
  assert.deepEqual(parseAdminSearch({ tab: "views" }), { page: undefined, tab: "views" });
  assert.equal(currentTab(PARTY_TABS, "party-gallery"), "party-gallery");
  assert.equal(currentTab(UFC_TABS), "streaming");
});

test("a wrong address opens the overview instead of a blank page", () => {
  for (const raw of [{}, { page: "nope" }, { page: 5 }, { page: ["menu"] }, { tab: "shows" }, { page: "toString" }]) {
    const search = parseAdminSearch(raw);
    // The router keeps a bad raw value unless the key is present, so the keys themselves matter.
    assert.ok("page" in search && "tab" in search);
    assert.deepEqual({ ...raw, ...search }, OVERVIEW);
  }
});

import { test } from "node:test";
import assert from "node:assert/strict";
import { shouldHideFromSearch, siteResponse, TRAP_PATH } from "./site-requests";
import { businessSchema, pageHead } from "./seo";

test("old addresses redirect permanently", () => {
  for (const [from, to] of [["/join-our-team", "/careers"], ["/join-our-team/", "/careers"], ["/about", "/"]]) {
    const r = siteResponse(from, false)!;
    assert.equal(r.status, 301);
    assert.equal(r.headers.get("location"), to);
  }
  assert.equal(siteResponse("/", false), null);
  assert.equal(siteResponse("/menu", true), null);
});

test("the demo is hidden from Google; the live site only hides private pages", () => {
  assert.equal(shouldHideFromSearch("/", false), true);
  assert.equal(shouldHideFromSearch("/menu", true), false);
  assert.equal(shouldHideFromSearch("/admin", true), true);
  assert.equal(shouldHideFromSearch("/join", true), true);
  assert.equal(shouldHideFromSearch("/reset", true), true);
  assert.equal(shouldHideFromSearch("/wifi", true), true);
});

test("robots.txt never blocks crawling of public pages", async () => {
  assert.doesNotMatch(await siteResponse("/robots.txt", false)!.text(), /Disallow: \//);
  assert.match(await siteResponse("/robots.txt", true)!.text(), /Sitemap: https:\/\/millsmodernsocial\.com\/sitemap\.xml/);
});

test("search engines are told to stay out of the bot trap", async () => {
  assert.ok((await siteResponse("/robots.txt", true)!.text()).includes(`Disallow: ${TRAP_PATH}\n`));
  assert.ok(!(await siteResponse("/sitemap.xml", true)!.text()).includes(TRAP_PATH));
});

test("sitemap lists the menu at its short address", async () => {
  assert.match(await siteResponse("/sitemap.xml", true)!.text(), /<loc>https:\/\/millsmodernsocial\.com\/menu<\/loc>/);
});

test("schema carries the real address, phone and after-midnight closing", () => {
  const s = businessSchema();
  assert.equal(s.address.streetAddress, "83 E Broadway Rd");
  assert.equal(s.telephone, "+16026895361");
  const thursday = s.openingHoursSpecification.find((d) => d.dayOfWeek === "Thursday")!;
  assert.deepEqual([thursday.opens, thursday.closes], ["11:00", "02:00"]);
});

test("canonical link points at the live domain", () => {
  assert.deepEqual(pageHead("/menu", "t", "d").links, [{ rel: "canonical", href: "https://millsmodernsocial.com/menu" }]);
});

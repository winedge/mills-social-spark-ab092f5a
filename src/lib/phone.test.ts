import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { BUSINESS, telHref } from "./business-info";

test("the phone number dials with the country code however it is written", () => {
  for (const p of [BUSINESS.phone, "602-689-5361", "+1 602-689-5361", BUSINESS.phoneTel]) assert.equal(telHref(p), "tel:+16026895361");
});

test("no other phone number appears anywhere in the site", () => {
  const src = join(import.meta.dirname, "..");
  const pages = readdirSync(src, { recursive: true, encoding: "utf8" }).filter((f) => /\.tsx?$/.test(f) && !/\.test\.|\.gen\./.test(f));
  assert.ok(pages.length > 50);
  for (const file of pages) {
    const text = readFileSync(join(src, file), "utf8");
    for (const [n] of text.matchAll(/(?<![\w/.+-])(?:\+?1[-. ]?)?\(?\d{3}\)?[-. ]\d{3}[-. ]\d{4}(?![\w.-])|\+1\d{10}\b/g))
      assert.equal(telHref(n), "tel:+16026895361", `${file}: ${n}`);
  }
});

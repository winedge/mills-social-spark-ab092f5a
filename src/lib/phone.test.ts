import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { BUSINESS, fullPhoneDigits, telHref } from "./business-info";
import { buildWhatsAppUrl } from "./whatsapp";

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

test("WhatsApp gets the country code a guest left out", () => {
  assert.match(buildWhatsAppUrl("480-555-0100", "Hi"), /^https:\/\/wa\.me\/14805550100\?text=Hi$/);
  assert.deepEqual(
    ["(480) 555-0100", "1 480 555 0100", "+1 480-555-0100", "+91 98765 43210", "011 91 9876543210", "+47 22 12 34 56"].map(fullPhoneDigits),
    ["14805550100", "14805550100", "14805550100", "919876543210", "919876543210", "4722123456"],
  );
});

test("an incomplete number never opens a stranger's chat", () => {
  assert.deepEqual(["09876543210", "555-0100", "", null].map(fullPhoneDigits), ["", "", "", ""]);
  assert.equal(buildWhatsAppUrl("09876543210", "Hi"), "");
  assert.equal(telHref("555-0100"), "tel:5550100");
});

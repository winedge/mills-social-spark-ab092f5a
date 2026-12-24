import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { composeQuoteMessage, mergeSpaces, PARTY_SPACES, parseQuoteMessage, spaceOption } from "./party";

test("quote details become one readable line each, blanks left out", () => {
  assert.equal(
    composeQuoteMessage({ company: " Acme ", eventType: "Team dinners", startTime: "18:00", endTime: "21:00", food: ["Wings", "Sliders"], av: [], budget: "", notes: "Quiet corner" }),
    "Company: Acme\nEvent type: Team dinners\nTime: 18:00 to 21:00\nFood and drinks: Wings, Sliders\nNotes: Quiet corner",
  );
  assert.equal(composeQuoteMessage({}), "");
});

test("quote details can be read back, and notes keep their own lines", () => {
  const message = composeQuoteMessage({ company: "Acme: West", startTime: "18:00", notes: "One\nCompany: not a detail" });
  assert.deepEqual(parseQuoteMessage(message), {
    details: [{ label: "Company", value: "Acme: West" }, { label: "Time", value: "18:00" }],
    notes: "One\nCompany: not a detail",
  });
  assert.deepEqual(parseQuoteMessage(""), { details: [], notes: "" });
});

test("admin edits win over the built-in text, photos stay attached", () => {
  const [bar, extra] = mergeSpaces([
    { name: "Bar Lounge", capacity: "Up to 70", description: "New text" },
    { name: "Patio", capacity: "Up to 40", description: "Outside" },
  ]);
  assert.equal(spaceOption(bar), "Bar Lounge (up to 70)");
  assert.deepEqual(bar.photos, PARTY_SPACES[0].photos);
  assert.deepEqual([extra.goodFor, extra.photos.length], ["Outside", 0]);
  assert.equal(mergeSpaces([]), PARTY_SPACES);
});

test("every room photo exists in both sizes", () => {
  for (const p of PARTY_SPACES.flatMap((s) => s.photos)) {
    for (const f of [`${p}.webp`, `${p}-800.webp`]) assert.ok(existsSync(`public/venue/${f}`), f);
  }
});

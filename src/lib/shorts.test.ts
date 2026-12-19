import { test } from "node:test";
import assert from "node:assert/strict";
import { EVENT_SHORTS, PARTY_SHORTS } from "./shorts";

test("each page has the agreed Shorts", () => {
  assert.equal(EVENT_SHORTS.length, 6);
  assert.equal(PARTY_SHORTS.length, 3);
});

test("no Short appears on both pages", () => {
  const events = new Set(EVENT_SHORTS.map((s) => s.id));
  assert.equal(PARTY_SHORTS.filter((s) => events.has(s.id)).length, 0);
});

test("YouTube IDs are valid and unique within each page", () => {
  const all = [...EVENT_SHORTS, ...PARTY_SHORTS].map((s) => s.id);
  for (const id of all) assert.match(id, /^[A-Za-z0-9_-]{11}$/);
  assert.equal(new Set(all).size, all.length);
});

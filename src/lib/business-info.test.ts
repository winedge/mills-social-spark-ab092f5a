import { test } from "node:test";
import assert from "node:assert/strict";
import { HOURS_LIST, isOpenAt, realLink } from "./business-info";

// Tempe times (UTC-7 all year): 2026-12-21 is a Monday, 2026-12-24 a Thursday.
const at = (y: number, m: number, d: number, h: number, min = 0) => new Date(Date.UTC(y, m - 1, d, h + 7, min));

test("Monday opens at 3PM, not earlier", () => {
  assert.equal(isOpenAt(at(2026, 12, 21, 14, 59)), false);
  assert.equal(isOpenAt(at(2026, 12, 21, 15, 0)), true);
  assert.equal(isOpenAt(at(2026, 12, 21, 21, 59)), true);
  assert.equal(isOpenAt(at(2026, 12, 21, 22, 0)), false);
});

test("Thursday stays open past midnight until 2AM", () => {
  assert.equal(isOpenAt(at(2026, 12, 24, 23, 30)), true);
  assert.equal(isOpenAt(at(2026, 12, 25, 1, 30)), true, "Friday 1:30AM still belongs to Thursday night");
  assert.equal(isOpenAt(at(2026, 12, 25, 2, 0)), false, "Thursday night closes at 2AM");
  assert.equal(isOpenAt(at(2026, 12, 25, 10, 0)), false, "Friday opens at 11AM");
});

test("Monday after midnight is closed (Sunday closes at 10PM)", () => {
  assert.equal(isOpenAt(at(2026, 12, 21, 1, 0)), false);
});

test("hours list runs Monday to Sunday and covers all seven days", () => {
  assert.deepEqual(
    HOURS_LIST.map((h) => h.day),
    ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"],
  );
});

test("summer uses the same offset (Arizona has no daylight saving)", () => {
  // Monday 2027-07-05, 3PM in Tempe is 22:00 UTC.
  assert.equal(isOpenAt(new Date("2027-07-05T21:59:00Z")), false);
  assert.equal(isOpenAt(new Date("2027-07-05T22:00:00Z")), true);
});

test("placeholder links are not treated as links", () => {
  for (const v of ["#", "", " ", null, undefined, "tiktok"]) assert.equal(realLink(v), null);
  assert.equal(realLink(" https://www.tiktok.com/@x "), "https://www.tiktok.com/@x");
});

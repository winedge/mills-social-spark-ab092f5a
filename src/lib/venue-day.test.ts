import { test } from "node:test";
import assert from "node:assert/strict";
import { addDays, isSoldOut, scheduleState, scheduleText, shortDay, showing, venueDay, weekday, weekOf } from "./venue-day";

test("a night out belongs to the day it started, in Tempe time", () => {
  assert.equal(venueDay(Date.parse("2027-01-02T02:00:00Z")), "2027-01-01"); // 7 PM
  assert.equal(venueDay(Date.parse("2027-01-02T08:30:00Z")), "2027-01-01"); // 1:30 AM, still Friday night
  assert.equal(venueDay(Date.parse("2027-01-02T10:59:00Z")), "2027-01-01"); // 3:59 AM
  assert.equal(venueDay(Date.parse("2027-01-02T11:00:00Z")), "2027-01-02"); // 4 AM
});

test("days and weeks", () => {
  assert.equal(addDays("2026-12-31", 1), "2027-01-01");
  assert.equal(weekday("2027-01-01"), 4); // Friday
  assert.deepEqual([weekOf("2027-01-01")[0], weekOf("2027-01-01")[6]], ["2026-12-28", "2027-01-03"]);
  assert.equal(weekOf("2026-12-28")[0], "2026-12-28");
  assert.equal(shortDay("2027-01-01", "2027-02-01"), "Fri, Jan 1");
  assert.equal(shortDay("2026-12-31", "2027-02-01"), "Thu, Dec 31, 2026");
});

test("show and hide dates include both days", () => {
  const today = "2027-01-05";
  assert.equal(scheduleState({}, today), "now");
  assert.equal(scheduleState({ show_from: today, show_until: today }, today), "now");
  assert.equal(scheduleState({ show_from: "2027-01-06" }, today), "later");
  assert.equal(scheduleState({ show_until: "2027-01-04" }, today), "ended");
  assert.deepEqual(showing([{ id: 1 }, { id: 2, show_until: "2027-01-04" }, { id: 3, show_from: null }], today).map((r) => r.id), [1, 3]);
  assert.equal(scheduleText({}, today), "");
  assert.equal(scheduleText({ show_from: "2027-01-01" }, today), "");
  assert.equal(scheduleText({ show_from: "2027-01-06", show_until: "2027-01-08" }, today), "From Wed, Jan 6 to Fri, Jan 8");
  assert.equal(scheduleText({ show_until: "2027-01-08" }, today), "Until Fri, Jan 8");
  assert.equal(scheduleText({ show_until: "2027-01-04" }, today), "Ended Mon, Jan 4");
});

test("sold out counts for one day only", () => {
  assert.equal(isSoldOut({ sold_out_on: "2027-01-05" }, "2027-01-05"), true);
  assert.equal(isSoldOut({ sold_out_on: "2027-01-05" }, "2027-01-06"), false);
  assert.equal(isSoldOut({}, "2027-01-06"), false);
});

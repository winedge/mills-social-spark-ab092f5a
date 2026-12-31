import { test } from "node:test";
import assert from "node:assert/strict";
import { bookingReport, dayTotals, joinTime, onDay, splitTime, statusLabel, toBooking, type Booking } from "./bookings";
import { guestAnswerEmail } from "./guest-answer";
import { problem } from "./problem";

const row = { id: "1", name: "Gina", phone: "6025550100", email: "g@x.com", party_size: 4, status: "new", created_at: "2027-01-01T00:00:00Z" };
const table = (o: Partial<Booking>): Booking => ({ ...toBooking("table", { ...row, date: "2027-01-08", time: "19:00:00" }), ...o });

test("tables and events come out in one shape, also before the database upgrade", () => {
  const t = toBooking("table", { ...row, date: "2027-01-08", time: "19:00:00", special_requests: null });
  assert.deepEqual([t.time, t.guests, t.request, t.note, t.source, t.status_by], ["19:00", 4, "", "", "website", null]);
  const s = toBooking("space", { ...row, event_date: "2027-01-09", space: "Flex Room", message: "Event type: Birthday\nTime: 18:30 to 22:00\nNotes: Cake\nTime: is short", staff_note: "VIP", source: "phone" });
  assert.deepEqual([s.date, s.time, s.space, s.note, s.source], ["2027-01-09", "18:30", "Flex Room", "VIP", "phone"]);
});

test("an event's time can be taken out of the message and put back", () => {
  const message = "Time: 18:30 to 22:00\nEvent type: Birthday\nNotes: Cake";
  const { start, end, rest } = splitTime(message);
  assert.deepEqual([start, end, rest], ["18:30", "22:00", "Event type: Birthday\nNotes: Cake"]);
  assert.equal(joinTime(start, end, rest), message);
  assert.equal(joinTime("", "", "Just text"), "Just text");
  assert.equal(joinTime("19:00", "", ""), "Time: 19:00");
  assert.deepEqual(splitTime("Time: evening\nHi"), { start: "", end: "", rest: "Time: evening\nHi" });
});

test("a day is in time order, after midnight last, without declined and cancelled", () => {
  const all = [table({ name: "Late", time: "00:30" }), table({ name: "Eight", time: "20:00" }), table({ name: "Five", time: "17:00", status: "seated", guests: 6 }),
    table({ name: "No", status: "declined" }), table({ name: "Gone", status: "cancelled" }), table({ name: "Other", date: "2027-01-09" }), table({ name: "Sure", time: "18:00", status: "confirmed", guests: 2 })];
  const day = onDay(all, "2027-01-08");
  assert.deepEqual(day.map((b) => b.name), ["Five", "Sure", "Eight", "Late"]);
  assert.deepEqual(dayTotals(day), { bookings: 2, guests: 8, waiting: 2, seated: 6 });
});

test("reports count real bookings up to today", () => {
  const today = "2027-01-10"; // a Sunday
  const all = [table({ status: "seated", guests: 2 }), table({ status: "seated", guests: 5, time: "20:30" }), table({ status: "no_show", guests: 2, source: "phone" }), table({ status: "confirmed", date: "2027-01-05", guests: 3 }),
    table({ status: "cancelled" }), table({ status: "confirmed", date: "2027-01-11" }), table({ status: "seated", date: "2026-10-01", guests: 50 })];
  const r = bookingReport(all, 30, today);
  assert.deepEqual([r.total, r.guests, r.average, r.noShow, r.marked, r.phone], [4, 12, 3, 33, 3, 1]);
  assert.equal(r.busiestDay, "Friday");
  assert.deepEqual(r.days.map((d) => d.value), [0, 1, 0, 0, 3, 0, 0]);
  assert.deepEqual(r.hours.map((h) => [h.label, h.value]), [["7 PM", 3], ["8 PM", 1]]);
  assert.deepEqual(r.statuses, [{ status: "confirmed", count: 1 }, { status: "seated", count: 2 }, { status: "no_show", count: 1 }, { status: "cancelled", count: 1 }]);
  assert.equal(bookingReport(all, 0, today).total, 5);
  const none = bookingReport([], 30, today);
  assert.deepEqual([none.total, none.average, none.noShow, none.busiestDay, none.hours.length], [0, 0, null, "", 0]);
});

test("the guest reads what staff decided", () => {
  const yes = guestAnswerEmail("confirmed", table({}));
  assert.match(yes.subject, /table is confirmed/);
  assert.deepEqual(yes.content.rows!.filter((r) => r.value).map((r) => r.value), ["Gina", "Friday, January 8, 2027", "7:00 PM", "4"]);
  assert.equal(yes.content.buttons![0].label, "Get directions");
  const no = guestAnswerEmail("declined", table({}), "Try Saturday");
  assert.equal(no.content.quote!.text, "Try Saturday");
  assert.ok(!no.content.buttons!.some((b) => b.label === "Get directions"));
  assert.doesNotMatch(JSON.stringify(no), /staff_note|VIP/);
  assert.equal(statusLabel("seated", "space"), "Took place");
});

test("database problems in plain words", () => {
  assert.match(problem({ message: "TypeError: Failed to fetch" }), /No connection/);
  assert.match(problem({ code: "42501", message: "new row violates row-level security policy" }), /role does not allow/);
  assert.match(problem({ code: "23514", message: 'violates check constraint "daily_specials_show_dates"' }), /last day/);
  assert.equal(problem({ code: "P0001", message: "Nothing was deleted." }), "Nothing was deleted.");
  assert.match(problem(null), /went wrong/);
});

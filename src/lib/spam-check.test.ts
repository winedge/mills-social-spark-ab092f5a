import { test } from "node:test";
import assert from "node:assert/strict";
import { formProblem, isPastDate, isSpam, looksRandom, TRAP_FIELD } from "./spam-check";

test("random-letter names from the December 2026 bot are caught", () => {
  for (const n of ["zAujpMEwWkccevoWgZ", "SYJulYRRnUSeaBAcTYOR"]) assert.equal(looksRandom(n), true, n);
});

test("real names pass", () => {
  for (const n of [
    "Jane Doe", "Ronald McDonald", "DeShawn O'Neil", "JEAN-PIERRE DUBOIS", "MacKenzie VanDerBerg", "DeAndreLaShawn Smith",
    "Akash Vijayan", "Venkatanarasimharajuvaripeta Rao", "josé garcía", "李小龙", "Anne-Marie MacDonald-McKenzie", "LaToya", "BJ", "ASU Alumni Association",
  ]) assert.equal(isSpam({ name: n, userAgent: "Mozilla/5.0" }), false, n);
});

test("the hidden field, links in names and quoted browser names are spam", () => {
  assert.equal(isSpam({ name: "Jane", trap: "x" }), true);
  assert.equal(isSpam({ name: "Win now www.example.com" }), true);
  assert.equal(isSpam({ name: "Wmxvpaaj", userAgent: '"Mozilla/5.0 (Macintosh)"' }), true);
  assert.equal(isSpam({ name: "Jane", userAgent: null }), false);
});

test("a date is past only once the day has ended in Tempe", () => {
  const lateNight = Date.parse("2026-12-30T23:59:00-07:00");
  assert.equal(isPastDate("2026-12-30", lateNight), false);
  assert.equal(isPastDate("2026-12-29", lateNight), true);
  assert.equal(isPastDate("1970-05-31", lateNight), true);
  assert.equal(isPastDate("2027-02-14", lateNight), false);
  assert.equal(isPastDate("", lateNight), false);
});

test("people get a reason and a phone number, never silence", () => {
  const fd = new FormData();
  fd.set("name", "Jane Doe");
  fd.set("event_date", "1970-05-31");
  assert.match(formProblem(fd, { name: "name", date: "event_date" }) ?? "", /hasn't passed/);
  fd.set("event_date", "2099-01-01");
  assert.equal(formProblem(fd, { name: "name", date: "event_date" }), null);
  fd.set(TRAP_FIELD, "yes");
  assert.match(formProblem(fd, { name: "name" }) ?? "", /call us at .*602/);
});

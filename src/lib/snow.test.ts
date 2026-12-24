import { test } from "node:test";
import assert from "node:assert/strict";
import { driftFlake, flakeCount, isSnowing, newFlake, SNOW_ENDS } from "./snow";

test("snow lasts through Christmas Day in Tempe and then stops", () => {
  assert.equal(isSnowing("/", Date.parse("2026-12-25T23:59:00-07:00")), true);
  assert.equal(isSnowing("/", SNOW_ENDS), false);
  assert.equal(isSnowing("/", Date.parse("2027-01-05T12:00:00-07:00")), false);
});

test("staff and Wi-Fi pages stay plain", () => {
  const eve = Date.parse("2026-12-24T18:00:00-07:00");
  assert.deepEqual(["/", "/menu", "/party", "/admin", "/admin/x", "/wifi"].map((p) => isSnowing(p, eve)), [true, true, true, false, false, false]);
});

test("snow stays sparse on every screen and never drifts away", () => {
  assert.ok(flakeCount(375, 812) <= 40);
  assert.equal(flakeCount(3840, 2160), 130);
  const f = newFlake(375, 812);
  for (let i = 0; i < 20_000; i++) driftFlake(f, 0.05, i * 0.05, 375, 812);
  assert.ok(f.x >= -20 && f.x <= 395 && f.y >= -20 && f.y <= 832);
});

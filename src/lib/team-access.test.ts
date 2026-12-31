import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { ADMIN_PAGES } from "./admin-search";
import {
  ADMIN_ACCESS, ago, AREAS, combine, hasAnyAccess, inviteToken, isSetupMissing, isStaffPath, memberState, pageLevel, permissionsFrom, teamError, type Access,
} from "./team-access";

const access = (permissions: Access["permissions"]): Access => ({ admin: false, permissions, name: "Hana", status: "active", teams: [] });
const open = (a: Access) => ADMIN_PAGES.filter((p) => pageLevel(a, p) !== "none");

test("each role opens only its own pages", () => {
  assert.deepEqual(open(access({ bookings: "edit" })), ["overview", "reservations", "spaces"]);
  assert.deepEqual(open(access({ careers: "view" })), ["overview", "careers", "applications"]);
  assert.deepEqual(open(access({})), ["overview"]);
  assert.deepEqual(open(ADMIN_ACCESS), [...ADMIN_PAGES]);
  assert.deepEqual(open(access({ menu: "full" })), ["overview", "menu", "categories", "trash"]);
  assert.equal(pageLevel(access({ menu: "view" }), "menu"), "view");
});

test("no role opens the pages that hold keys, settings or the team itself", () => {
  const everything = access(Object.fromEntries(AREAS.map((a) => [a.id, "full"])));
  assert.deepEqual(ADMIN_PAGES.filter((p) => pageLevel(everything, p) === "none"), ["settings", "unifi", "wifi", "credentials", "team"]);
});

test("someone without a role has no access", () => {
  assert.equal(hasAnyAccess(access({})), false);
  assert.equal(hasAnyAccess(access({ traffic: "view" })), true);
  assert.equal(hasAnyAccess(ADMIN_ACCESS), true);
});

test("several teams add up, and a personal role replaces the team's role", () => {
  assert.deepEqual(combine([{ menu: "view", bookings: "full" }, { menu: "edit" }, { bookings: "none" }]), { menu: "edit", bookings: "full" });
  const roles = [{ id: "r1", name: "Host", description: "", permissions: { bookings: "edit" as const } }, { id: "r2", name: "View", description: "", permissions: { bookings: "view" as const } }];
  const teams = [{ id: "t1", name: "Front", description: "", color: "sky", role_id: "r1" }];
  assert.deepEqual(permissionsFrom([{ team_id: "t1", role_id: null }], teams, roles), { bookings: "edit" });
  assert.deepEqual(permissionsFrom([{ team_id: "t1", role_id: "r2" }], teams, roles), { bookings: "view" });
  assert.deepEqual(permissionsFrom([], teams, roles), {});
});

test("the database setup knows exactly the same areas and levels", () => {
  const sql = readFileSync(new URL("../../supabase/team-setup.sql", import.meta.url), "utf8");
  const check = /e\.area IN \(([^)]+)\)[\s\S]*?e\.area = '(\w+)' AND e\.level = 'view'/.exec(sql)!;
  assert.deepEqual([...check[1].replace(/['\s]/g, "").split(","), check[2]].sort(), AREAS.map((a) => a.id).sort());
  const asked = /unnest\(ARRAY\[([^\]]+)\]\)/.exec(sql)![1].replace(/['\s]/g, "").split(",");
  assert.deepEqual(asked.sort(), AREAS.map((a) => a.id).sort());
});

test("invitation states", () => {
  const now = Date.parse("2027-01-01T12:00:00Z");
  assert.equal(memberState({ status: "active", invite_expires_at: null }, now), "active");
  assert.equal(memberState({ status: "suspended", invite_expires_at: null }, now), "suspended");
  assert.equal(memberState({ status: "invited", invite_expires_at: null }, now), "nolink");
  assert.equal(memberState({ status: "invited", invite_expires_at: "2027-01-05T00:00:00Z" }, now), "invited");
  assert.equal(memberState({ status: "invited", invite_expires_at: "2026-12-31T00:00:00Z" }, now), "expired");
});

test("last seen in plain words", () => {
  const now = Date.parse("2027-01-20T12:00:00Z");
  const at = (min: number) => ago(new Date(now - min * 60_000).toISOString(), now);
  assert.deepEqual([ago(null), at(0), at(12), at(300), at(1500), at(5000)], ["Never", "Just now", "12 min ago", "5 h ago", "1 day ago", "3 days ago"]);
  assert.match(at(60 * 24 * 40), /2026$/);
});

test("database errors say what to do", () => {
  assert.match(teamError({ code: "23505", message: 'violates unique constraint "team_members_email_key"' }), /email is already/);
  assert.match(teamError({ code: "23503", message: "update or delete on table" }), /still in use/);
  assert.equal(teamError({ code: "P0001", message: "You cannot remove your own administrator access." }), "You cannot remove your own administrator access.");
  assert.equal(isSetupMissing({ code: "PGRST205" }), true);
  assert.equal(isSetupMissing({ code: "23505" }), false);
  assert.equal(isSetupMissing(null), false);
});

test("only a complete invitation link counts", () => {
  const token = "a1".repeat(32);
  assert.equal(inviteToken(`#${token}`), token);
  for (const bad of ["", "#", "#abc", `#${token}0`, `#${token.toUpperCase()}`, "#access_token=x"]) assert.equal(inviteToken(bad), null);
});

test("staff pages are kept apart from the public site", () => {
  assert.deepEqual(["/admin", "/admin/", "/join", "/reset", "/", "/menu", "/join-our-team", "/administration"].map(isStaffPath), [true, true, true, true, false, false, false, false]);
});

test("the undo setup files every list under an area that exists", () => {
  const sql = readFileSync(new URL("../../supabase/admin-upgrade.sql", import.meta.url), "utf8");
  const lists = [...sql.slice(sql.indexOf('(tbl, area, label)') - 1200, sql.indexOf('(tbl, area, label)')).matchAll(/\('(\w+)','(\w+)','(\w+)'\)/g)];
  assert.equal(lists.length, 15);
  for (const [, , area] of lists) assert.ok(AREAS.some((a) => a.id === area), area);
});

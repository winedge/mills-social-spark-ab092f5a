import { test } from "node:test";
import assert from "node:assert/strict";
import { INFO_BCC, MAIL_ROUTES, resolveRecipients } from "./mail-routes";

test("each form goes to its own mailbox", () => {
  assert.equal(MAIL_ROUTES.events.to, "events@millsmodernsocial.com");
  assert.equal(MAIL_ROUTES.play.to, "play@millsmodernsocial.com");
  assert.equal(MAIL_ROUTES.party.to, "party@millsmodernsocial.com");
  assert.equal(MAIL_ROUTES.careers.to, "work-mms@millsmodernsocial.com");
});

test("tables, messages and sign-ups go straight to info@, once", () => {
  for (const route of ["table", "contact", "newsletter"] as const) {
    assert.deepEqual(resolveRecipients(route), { to: INFO_BCC, bcc: [] }, route);
  }
});

test("info@ is BCC'd on every form with its own mailbox", () => {
  for (const route of ["events", "play", "party", "careers"] as const) {
    const r = resolveRecipients(route);
    assert.deepEqual(r.bcc, [INFO_BCC], route);
    assert.notEqual(r.to, INFO_BCC, route);
  }
});

test("party submissions go to party@ with info@ BCC", () => {
  assert.deepEqual(resolveRecipients("party"), {
    to: "party@millsmodernsocial.com",
    bcc: ["info@millsmodernsocial.com"],
  });
});

test("resume submissions go to work-mms@ with info@ BCC", () => {
  assert.deepEqual(resolveRecipients("careers"), {
    to: "work-mms@millsmodernsocial.com",
    bcc: ["info@millsmodernsocial.com"],
  });
});

test("extra admin address is added to BCC once, without duplicates", () => {
  const r = resolveRecipients("careers", [
    "Admin@MillsModernSocial.com",
    "info@millsmodernsocial.com",
    "",
    "work-mms@millsmodernsocial.com",
  ]);
  assert.equal(r.to, "work-mms@millsmodernsocial.com");
  assert.deepEqual(r.bcc, ["info@millsmodernsocial.com", "admin@millsmodernsocial.com"]);
});

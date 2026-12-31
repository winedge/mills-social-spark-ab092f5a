import { test } from "node:test";
import assert from "node:assert/strict";
import { emailLink, mailto, niceDate, niceTime, renderEmail } from "./email-template";
import { guestConfirmation } from "./guest-confirmation";
import { MAIL_ROUTES, type MailRoute } from "./mail-routes";
import { careerEmail, inquiryEmail, partyEmail, tableEmail, teamInviteEmail } from "./staff-emails";

const guest = { name: "Sam Lee", email: "sam@example.com", phone: "(480) 555-0100" };

test("text typed into a form can only ever show as text", () => {
  const bad = `<img src=x onerror="alert(1)"><a href='https://evil.example'>`;
  for (const { content } of [
    inquiryEmail({ kind: "contact", name: bad, email: guest.email, phone: bad, subject: bad, message: bad }),
    tableEmail({ ...guest, name: bad, date: bad, time: bad, party_size: 2, special_requests: bad }),
    partyEmail({ ...guest, name: bad, event_date: bad, party_size: 2, space: bad, message: `Company: ${bad}\nNotes: ${bad}` }),
    careerEmail({ ...guest, name: bad, jobTitle: bad, resumeUrl: "", message: bad }),
  ]) {
    const { html } = renderEmail(content);
    assert.doesNotMatch(html, /<img src=x|href='|href="https:\/\/evil/);
    assert.equal(html.match(/<img /g)?.length, 1); // only the logo
  }
});

test("an odd address cannot add recipients to the reply link", () => {
  assert.equal(mailto("a?bcc=x@y.co"), "mailto:a%3Fbcc%3Dx@y.co");
});

test("dates and times read the way guests write them", () => {
  assert.equal(niceDate("2027-01-05"), "Tuesday, January 5, 2027");
  assert.deepEqual(["19:00", "00:30", "12:15:00", "25:00", "soon"].map(niceTime), ["7:00 PM", "12:30 AM", "12:15 PM", "", ""]);
  assert.deepEqual([niceDate("visit evil.example"), niceDate("2027-99-99"), niceDate(undefined)], ["", "", ""]);
});

test("guest emails say it is a request and repeat only dates and counts", () => {
  const { text } = renderEmail(guestConfirmation("table", { date: "2027-01-05", time: "19:00", guests: 4 }).content);
  assert.match(text, /not a confirmed booking/);
  assert.match(text, /Date: Tuesday, January 5, 2027\nTime: 7:00 PM\nGuests: 4/);
  assert.doesNotMatch(renderEmail(guestConfirmation("party", { date: "visit evil.example" }).content).html, /evil/);
});

test("a party request keeps every detail in both versions", () => {
  const { content } = partyEmail({
    ...guest, event_date: "2027-01-05", party_size: 40, space: "Flex Room (up to 100)",
    message: "Company: Acme\nTime: 18:00 to 21:00\nFood and drinks: Wings, Sliders\nNotes: Quiet corner",
  });
  const { html, text } = renderEmail(content);
  for (const v of ["Acme", "6:00 PM to 9:00 PM", "Wings, Sliders", "Quiet corner", "Flex Room (up to 100)", "40", guest.name, guest.email, guest.phone]) {
    assert.ok(html.includes(v), v);
    assert.ok(text.includes(v), v);
  }
});

test("every guest email has a heading, stays under Gmail's cut-off and leaves no blank rows", () => {
  for (const route of Object.keys(MAIL_ROUTES) as MailRoute[]) {
    const { html } = renderEmail(guestConfirmation(route).content);
    assert.match(html, /<h1/);
    assert.ok(html.length < 100_000, route);
    assert.doesNotMatch(html, /undefined|null|Guests/);
  }
});

test("links use the demo address until go-live", () => {
  assert.equal(emailLink("/menu", false), "https://demo.millsmodernsocial.com/menu");
  assert.equal(emailLink("/menu", true), "https://millsmodernsocial.com/menu");
});

test("a team invitation shows the team, the link and nothing a name could smuggle in", () => {
  const link = `https://millsmodernsocial.com/join#${"a1".repeat(32)}`;
  const { subject, content } = teamInviteEmail({ name: "<b>Hana</b>", teams: [{ name: "Front of house", role: "Host" }], link });
  const { html, text } = renderEmail(content);
  assert.ok(html.includes(`href="${link}"`) && text.includes(link));
  assert.ok(html.includes("Front of house (Host)") && !html.includes("<b>Hana"));
  assert.equal(subject.includes("Hana"), false);
});

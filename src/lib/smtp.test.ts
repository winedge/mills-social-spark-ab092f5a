import { test } from "node:test";
import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { buildMessage, sendSmtp, smtpConfig } from "./smtp.server";
import { createThrottle } from "./guest-confirmation";

const cfg = { host: "mail.test", port: 465, user: "info@mms.test", pass: "secret", from: "info@mms.test" };

/** A stand-in mail server that records what it is sent. */
function fakeServer(replies: Record<string, string> = {}) {
  const lines: string[] = [];
  const open = () => {
    const s = new EventEmitter() as any;
    let inData = false;
    const reply = (r: string) => setTimeout(() => s.emit("data", `${r}\r\n`), 0);
    s.setEncoding = () => {};
    s.setTimeout = () => {};
    s.destroy = () => {};
    s.write = (chunk: string) => {
      lines.push(chunk);
      if (inData) { inData = false; return reply(replies.message ?? "250 queued"); }
      const verb = chunk.split(" ")[0].trim();
      if (verb === "DATA") inData = true;
      if (verb !== "QUIT") reply(replies[verb] ?? ({ EHLO: "250-mail.test\r\n250 AUTH PLAIN", AUTH: "235 ok", DATA: "354 go" } as any)[verb] ?? "250 ok");
    };
    reply("220 ready");
    return s;
  };
  return { lines, open: open as any };
}

test("sends once to the mailbox and its BCC, and keeps the BCC out of the headers", async () => {
  const srv = fakeServer();
  await sendSmtp(cfg, { to: "party@mms.test", bcc: ["info@mms.test"], replyTo: "guest@x.com", subject: "New 🎉", text: "Hello" }, srv.open);
  assert.deepEqual(srv.lines.filter((l) => l.startsWith("RCPT")), ["RCPT TO:<party@mms.test>\r\n", "RCPT TO:<info@mms.test>\r\n"]);
  const message = srv.lines.find((l) => l.startsWith("From:"))!;
  assert.match(message, /To: <party@mms\.test>/);
  assert.match(message, /Reply-To: <guest@x\.com>/);
  assert.doesNotMatch(message, /bcc/i);
  assert.ok(message.includes(Buffer.from("Hello").toString("base64")));
});

test("a refused sign-in is an error that does not reveal the password", async () => {
  await assert.rejects(
    sendSmtp(cfg, { to: "a@b.co", subject: "s", text: "t" }, fakeServer({ AUTH: "535 bad credentials" }).open),
    (e: Error) => /sign-in refused: 535/.test(e.message) && !e.message.includes("secret"),
  );
});

test("form input cannot add recipients or headers", () => {
  for (const bad of ["a@b.co\r\nBcc: x@y.co", "a@b.co, c@d.co", "a@b.co> <c@d.co", "nope"]) {
    assert.throws(() => buildMessage("info@mms.test", { to: bad, subject: "s", text: "t" }), /invalid email/);
  }
  const m = buildMessage("info@mms.test", { to: "a@b.co", subject: "Hi\r\nBcc: x@y.co", text: "t" });
  assert.doesNotMatch(m, /^Bcc:/m);
});

test("mail is off until both the mailbox and password are set", () => {
  assert.equal(smtpConfig({}), null);
  assert.equal(smtpConfig({ SMTP_USER: "info@mms.test" }), null);
  assert.equal(smtpConfig({ SMTP_USER: "info@mms.test", SMTP_PASS: "abcd efgh" })!.pass, "abcdefgh");
});

test("confirmations are limited per address and overall", () => {
  const ok = createThrottle(2, 3);
  assert.deepEqual([ok("a@x.co", 0), ok("A@x.co", 1), ok("a@x.co", 2)], [true, true, false]);
  assert.deepEqual([ok("b@x.co", 3), ok("c@x.co", 4)], [true, false]);
  assert.equal(ok("a@x.co", 60 * 60 * 1000 + 5), true);
});

test("a designed email carries plain text, HTML and the logo", () => {
  const m = buildMessage("info@mms.test", { to: "a@b.co", subject: "s", text: "Plain", html: "<p>Designed</p>" });
  const order = ["multipart/alternative", "text/plain", "multipart/related", "text/html", "image/png", "Content-ID: <logo>"].map((x) => m.indexOf(x));
  assert.ok(order.every((at, i) => at > (order[i - 1] ?? 0)), String(order)); // mail apps show the last kind they support
  for (const body of ["Plain", "<p>Designed</p>"]) assert.ok(m.includes(Buffer.from(body).toString("base64")));
  assert.ok(m.split("\r\n").every((l) => l.length <= 998)); // the longest line mail servers accept
  const edges = [...m.matchAll(/boundary="([^"]+)"/g)].map((x) => x[1]);
  assert.equal(edges.length, 2);
  for (const e of edges) assert.ok(m.includes(`--${e}--`));
});

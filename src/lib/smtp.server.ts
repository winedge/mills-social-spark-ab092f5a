import { connect } from "node:tls";
import { EMAIL_LOGO } from "./email-logo";

export type SmtpConfig = { host: string; port: number; user: string; pass: string; from: string };
export type Mail = { to: string; bcc?: string[]; replyTo?: string; subject: string; text: string; /** Shown instead of the text where supported; may use the logo as "cid:logo". */ html?: string };

/** Settings from the server environment, or null when no mailbox has been set up. */
export function smtpConfig(env: Record<string, string | undefined> = process.env): SmtpConfig | null {
  const user = env.SMTP_USER?.trim();
  const pass = env.SMTP_PASS?.replace(/\s+/g, ""); // Google shows app passwords with spaces
  if (!user || !pass) return null;
  return {
    host: env.SMTP_HOST?.trim() || "smtp.gmail.com",
    port: Number(env.SMTP_PORT) || 465,
    user,
    pass,
    from: env.MAIL_FROM?.trim() || user,
  };
}

const ADDRESS = /^[^\s@<>,;:"]+@[^\s@<>,;:"]+\.[^\s@<>,;:"]+$/;
/** Refuse anything that is not one plain address, so form input can never add recipients or headers. */
function address(v: string): string {
  const a = v.trim();
  if (!ADDRESS.test(a)) throw new Error("invalid email address");
  return a;
}
const b64 = (v: string) => Buffer.from(v, "utf8").toString("base64");
const wrap = (v: string) => v.replace(/.{76}/g, "$&\r\n");
const encodedWord = (v: string) => {
  const chars = [...v.replace(/[\r\n]+/g, " ").slice(0, 200)];
  const parts: string[] = [];
  for (let i = 0; i < chars.length; i += 10) parts.push(`=?UTF-8?B?${b64(chars.slice(i, i + 10).join(""))}?=`);
  return parts.join("\r\n ");
};

const part = (type: string, body: string, ...headers: string[]) =>
  [`Content-Type: ${type}`, "Content-Transfer-Encoding: base64", ...headers, "", wrap(body)].join("\r\n");
const multipart = (kind: string, parts: string[]) => {
  const edge = `=_${crypto.randomUUID()}`;
  return [`Content-Type: multipart/${kind}; boundary="${edge}"`, "", ...parts.map((p) => `--${edge}\r\n${p}`), `--${edge}--`].join("\r\n");
};

export function buildMessage(from: string, mail: Mail, now = new Date()): string {
  const text = part("text/plain; charset=utf-8", b64(mail.text));
  return [
    `From: ${encodedWord("Mill's Modern Social")} <${address(from)}>`,
    `To: <${address(mail.to)}>`,
    ...(mail.replyTo ? [`Reply-To: <${address(mail.replyTo)}>`] : []),
    `Subject: ${encodedWord(mail.subject)}`,
    `Date: ${now.toUTCString().replace("GMT", "+0000")}`,
    `Message-ID: <${crypto.randomUUID()}@${from.split("@")[1]}>`,
    "MIME-Version: 1.0",
    mail.html
      ? multipart("alternative", [
          text,
          multipart("related", [
            part("text/html; charset=utf-8", b64(mail.html)),
            part('image/png; name="logo.png"', EMAIL_LOGO.base64, "Content-ID: <logo>", 'Content-Disposition: inline; filename="logo.png"'),
          ]),
        ])
      : text,
  ].join("\r\n");
}

/** Send one message over an encrypted connection. Throws if the mail server refuses any step. */
export async function sendSmtp(cfg: SmtpConfig, mail: Mail, open: typeof connect = connect): Promise<void> {
  const message = buildMessage(cfg.from, mail);
  const recipients = [mail.to, ...(mail.bcc ?? [])].map(address);
  const socket = open({ host: cfg.host, port: cfg.port, servername: cfg.host });
  socket.setEncoding("utf8");

  let buffer = "";
  let wake: (() => void) | null = null;
  let failure: Error | null = null;
  const fail = (e: Error) => { failure ??= e; wake?.(); };
  socket.on("data", (d) => { buffer += d; wake?.(); });
  socket.on("error", fail);
  socket.on("close", () => fail(new Error("mail server closed the connection")));
  socket.setTimeout(15_000, () => fail(new Error("mail server timed out")));

  const expect = async (code: string, step: string) => {
    for (;;) {
      const done = buffer.match(/^(?:\d{3}-.*\r?\n)*(\d{3}) .*\r?\n/);
      if (done) {
        buffer = buffer.slice(done[0].length);
        // The reply text is safe to log; the step name never includes the password.
        if (done[1] !== code) throw new Error(`${step} refused: ${done[0].trim().slice(0, 200)}`);
        return;
      }
      if (failure) throw failure;
      await new Promise<void>((r) => { wake = r; });
      wake = null;
    }
  };
  const say = async (line: string, code: string, step: string) => {
    socket.write(`${line}\r\n`);
    await expect(code, step);
  };

  try {
    await expect("220", "connect");
    await say("EHLO millsmodernsocial.com", "250", "hello");
    await say(`AUTH PLAIN ${b64(`\0${cfg.user}\0${cfg.pass}`)}`, "235", "sign-in");
    await say(`MAIL FROM:<${address(cfg.from)}>`, "250", "sender");
    for (const to of recipients) await say(`RCPT TO:<${to}>`, "250", "recipient");
    await say("DATA", "354", "data");
    await say(`${message}\r\n.`, "250", "message");
    socket.write("QUIT\r\n");
  } finally {
    socket.destroy();
  }
}

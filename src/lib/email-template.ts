import { BUSINESS } from "./business-info";
import { EMAIL_LOGO } from "./email-logo";
import { SITE_URL } from "./seo";

export type EmailRow = { label: string; value: string; href?: string };
export type EmailButton = { label: string; href: string };
export type EmailContent = {
  /** Small line above the heading, also used to sort emails at a glance. */
  eyebrow: string;
  title: string;
  /** The grey line inboxes show next to the subject. */
  preview: string;
  intro: string;
  rows?: EmailRow[];
  /** Free text the guest typed, kept in its own box. */
  quote?: { label: string; text: string };
  /** The first is the main one. */
  buttons?: EmailButton[];
  /** Small print under the card. */
  note: string;
};

/** Where links in emails point: the demo address until SITE_LIVE is switched on. */
export const emailLink = (path: string, live = process.env.SITE_LIVE === "true") =>
  (live ? SITE_URL : "https://demo.millsmodernsocial.com") + path;

/** "2027-01-05" becomes "Tuesday, January 5, 2027"; anything else gives "". */
export function niceDate(v?: string | null): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v ?? "")) return "";
  const d = new Date(`${v}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });
}

/** "19:00" becomes "7:00 PM"; anything else gives "". */
export function niceTime(v?: string | null): string {
  const m = /^([01]\d|2[0-3]):([0-5]\d)(?::\d{2})?$/.exec(v ?? "");
  return m ? `${Number(m[1]) % 12 || 12}:${m[2]} ${Number(m[1]) < 12 ? "AM" : "PM"}` : "";
}

export const mailto = (email: string) => `mailto:${encodeURIComponent(email.trim()).replace("%40", "@")}`;
export const telLink = (phone: string) => `tel:${phone.replace(/[^\d+]/g, "")}`;

/** Everything a visitor typed goes through this, so it can only ever show as text. */
const esc = (v: string) =>
  v.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

const FONT = "font-family:'Helvetica Neue',Helvetica,Arial,sans-serif";
const INK = "#07090d";
const ACCENT = "#38bdf8";
const LINK = "#0369a1";
const MUTED = "#5b6b80";

const rowHtml = (r: EmailRow) => `
            <tr>
              <td width="116" valign="top" style="${FONT};font-size:13px;line-height:20px;color:${MUTED};padding:11px 12px 11px 0;border-bottom:1px solid #e2e8f0">${esc(r.label)}</td>
              <td valign="top" style="${FONT};font-size:15px;line-height:20px;font-weight:600;color:${INK};padding:11px 0;border-bottom:1px solid #e2e8f0;word-break:break-word">${
                r.href ? `<a href="${esc(r.href)}" style="color:${LINK};text-decoration:underline">${esc(r.value)}</a>` : esc(r.value)
              }</td>
            </tr>`;

const buttonHtml = (b: EmailButton, main: boolean) => `
              <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="display:inline-table;margin:0 8px 10px 0"><tr>
                <td align="center" bgcolor="${main ? ACCENT : "#ffffff"}" style="background:${main ? ACCENT : "#ffffff"};border:2px solid ${main ? ACCENT : "#cbd5e1"};border-radius:6px;mso-padding-alt:12px 22px">
                  <a href="${esc(b.href)}" style="display:inline-block;${FONT};font-size:14px;line-height:20px;font-weight:700;color:${INK};text-decoration:none;padding:11px 20px">${esc(b.label)}</a>
                </td>
              </tr></table>`;

/**
 * One email in the venue's style, as HTML and as plain text. Built from tables
 * with inline styles because Outlook and Gmail ignore most modern CSS. The logo
 * is sent inside the email ("cid:logo"), so it shows without loading pictures.
 */
export function renderEmail(c: EmailContent): { html: string; text: string } {
  const rows = (c.rows ?? []).filter((r) => r.value.trim());
  const quote = c.quote?.text.trim() ? c.quote : undefined;
  const buttons = c.buttons ?? [];

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light">
<meta name="supported-color-schemes" content="light">
<title>${esc(c.title)}</title>
</head>
<body style="margin:0;padding:0;background:#e8edf3;-webkit-text-size-adjust:100%">
<div style="display:none;max-height:0;overflow:hidden;mso-hide:all">${esc(c.preview)}${"&#8199;&#65279;&#847; ".repeat(40)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#e8edf3" style="background:#e8edf3">
  <tr><td align="center" style="padding:24px 12px">
    <table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px">
      <tr><td align="center" bgcolor="${INK}" style="background:${INK};padding:26px 24px 24px;border-radius:10px 10px 0 0;border-bottom:4px solid ${ACCENT}">
        <img src="cid:logo" width="${EMAIL_LOGO.width}" height="${EMAIL_LOGO.height}" alt="${esc(BUSINESS.name)}" style="display:block;border:0;${FONT};font-size:22px;font-weight:700;color:#ffffff">
      </td></tr>
      <tr><td bgcolor="#ffffff" style="background:#ffffff;padding:32px 28px 26px">
        <p style="margin:0 0 8px;${FONT};font-size:13px;line-height:18px;font-weight:700;color:${LINK}">${esc(c.eyebrow)}</p>
        <h1 style="margin:0 0 12px;${FONT};font-size:27px;line-height:33px;font-weight:700;color:${INK}">${esc(c.title)}</h1>
        <p style="margin:0 0 22px;${FONT};font-size:16px;line-height:25px;color:#334155">${esc(c.intro)}</p>${
          rows.length
            ? `
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-top:1px solid #e2e8f0;margin:0 0 24px">${rows.map(rowHtml).join("")}
        </table>`
            : ""
        }${
          quote
            ? `
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 24px"><tr>
          <td bgcolor="#f1f5f9" style="background:#f1f5f9;border-radius:8px;padding:16px 18px">
            <p style="margin:0 0 6px;${FONT};font-size:13px;line-height:18px;color:${MUTED}">${esc(quote.label)}</p>
            <p style="margin:0;${FONT};font-size:15px;line-height:23px;color:${INK};word-break:break-word">${esc(quote.text.trim()).replace(/\r?\n/g, "<br>")}</p>
          </td>
        </tr></table>`
            : ""
        }${
          buttons.length
            ? `
        <table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td>${buttons.map((b, i) => buttonHtml(b, i === 0)).join("")}
        </td></tr></table>`
            : ""
        }
      </td></tr>
      <tr><td align="center" bgcolor="${INK}" style="background:${INK};padding:24px 24px 26px;border-radius:0 0 10px 10px">
        <p style="margin:0 0 4px;${FONT};font-size:14px;line-height:22px;font-weight:700;color:#f1f5f9">${esc(BUSINESS.name)}</p>
        <p style="margin:0 0 12px;${FONT};font-size:14px;line-height:22px;color:#a9b7c9">${esc(BUSINESS.address)}<br><a href="tel:${BUSINESS.phoneTel}" style="color:#a9b7c9;text-decoration:none">${esc(BUSINESS.phone)}</a></p>
        <p style="margin:0;${FONT};font-size:14px;line-height:22px"><a href="${BUSINESS.instagramUrl}" style="color:${ACCENT};text-decoration:underline">Instagram</a><span style="color:#475569">&nbsp;&nbsp;|&nbsp;&nbsp;</span><a href="${BUSINESS.facebookUrl}" style="color:${ACCENT};text-decoration:underline">Facebook</a></p>
      </td></tr>
      <tr><td align="center" style="padding:16px 20px 4px">
        <p style="margin:0;${FONT};font-size:12px;line-height:18px;color:${MUTED}">${esc(c.note)}</p>
      </td></tr>
    </table>
  </td></tr>
</table>
</body>
</html>`;

  const text = [
    c.title,
    c.intro,
    rows.map((r) => `${r.label}: ${r.value}`).join("\n"),
    quote ? `${quote.label}:\n${quote.text.trim()}` : "",
    buttons.map((b) => `${b.label}: ${b.href.replace(/^(mailto|tel):/, "")}`).join("\n"),
    [BUSINESS.name, BUSINESS.address, BUSINESS.phone].join("\n"),
    c.note,
  ]
    .filter(Boolean)
    .join("\n\n");

  return { html, text };
}

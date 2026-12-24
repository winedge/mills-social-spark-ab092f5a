/**
 * Where each site form's submissions are emailed.
 *
 * Every form also copies info@ (the BCC mailbox). Pure data + pure function
 * so it can be unit-tested without touching the database.
 */

export const INFO_BCC = "info@millsmodernsocial.com";

export type MailRoute = "table" | "contact" | "events" | "play" | "party" | "careers" | "newsletter";

export const MAIL_ROUTES: Record<MailRoute, { to: string }> = {
  table: { to: INFO_BCC },
  contact: { to: INFO_BCC },
  newsletter: { to: INFO_BCC },
  events: { to: "events@millsmodernsocial.com" },
  play: { to: "play@millsmodernsocial.com" },
  party: { to: "events@millsmodernsocial.com" }, // there is no party@ mailbox
  careers: { to: "work-mms@millsmodernsocial.com" },
};

export type ResolvedRecipients = { to: string; bcc: string[] };

/**
 * Resolve the To and BCC addresses for a form route.
 * `extraBcc` (e.g. the admin-configured notification address) is added to BCC.
 * Addresses are lower-cased, blanks dropped, and duplicates removed; an
 * address never appears in BCC if it is already the To recipient.
 */
export function resolveRecipients(route: MailRoute, extraBcc: string[] = []): ResolvedRecipients {
  const to = MAIL_ROUTES[route].to.trim().toLowerCase();
  const seen = new Set<string>([to]);
  const bcc: string[] = [];
  for (const raw of [INFO_BCC, ...extraBcc]) {
    const addr = (raw ?? "").trim().toLowerCase();
    if (!addr || seen.has(addr)) continue;
    seen.add(addr);
    bcc.push(addr);
  }
  return { to, bcc };
}

import { supabaseAdmin } from "../integrations/supabase/client.server";
import { renderEmail } from "./email-template";
import { createThrottle, guestConfirmation } from "./guest-confirmation";
import { INFO_BCC, resolveRecipients, type MailRoute } from "./mail-routes";
import { sendSmtp, smtpConfig, type Mail } from "./smtp.server";
import type { StaffEmail } from "./staff-emails";

/**
 * Deliver one message. Uses the venue mailbox when SMTP_USER and SMTP_PASS are
 * set on the server; otherwise falls back to the database mail function, which
 * takes one recipient per call and needs the service role key.
 */
async function deliver(label: string, mail: Mail): Promise<boolean> {
  const smtp = smtpConfig();
  if (smtp) {
    try {
      await sendSmtp(smtp, mail);
      return true;
    } catch (e) {
      console.error(`[mail] ${label} failed:`, e instanceof Error ? e.message : e);
      return false;
    }
  }
  let ok = true;
  for (const to_email of [mail.to, ...(mail.bcc ?? [])]) {
    try {
      const { error } = await (supabaseAdmin as any).rpc("send_transactional_email", {
        to_email,
        subject: mail.subject,
        body_text: mail.text,
      });
      if (error) throw new Error(error.message);
    } catch (e) {
      ok = false;
      console.error(`[mail] ${label} failed:`, e instanceof Error ? e.message : e);
    }
  }
  return ok;
}

/**
 * Send one form submission to its route's mailbox, with info@ in BCC. Replying
 * goes straight to the guest. Never throws, so a mail problem cannot block the
 * guest's request (it is already saved).
 */
export async function sendRoutedEmail(
  route: MailRoute,
  { subject, content }: StaffEmail,
  { extraBcc = [], replyTo }: { extraBcc?: string[]; replyTo?: string } = {},
): Promise<boolean> {
  const { to, bcc } = resolveRecipients(route, extraBcc);
  return deliver(`${route} -> ${to}`, { to, bcc, replyTo, subject, ...renderEmail(content) });
}

const mayConfirm = createThrottle();

/** An invitation goes to that person only: its link is secret, so info@ gets no copy. */
export async function sendTeamInvite(email: string, { subject, content }: StaffEmail): Promise<boolean> {
  return deliver("team invitation", { to: email, replyTo: INFO_BCC, subject, ...renderEmail(content) });
}

/** What staff decided about a booking. Replies go to the mailbox that handles that form. */
export async function sendGuestAnswer(route: MailRoute, email: string, { subject, content }: StaffEmail): Promise<boolean> {
  return deliver(`${route} answer`, { to: email, replyTo: resolveRecipients(route).to, subject, ...renderEmail(content) });
}

/** Tell the guest their form arrived. */
export async function sendGuestConfirmation(
  route: MailRoute,
  email: string,
  facts?: { date?: string; time?: string; guests?: number },
): Promise<boolean> {
  if (!mayConfirm(email)) {
    console.warn(`[mail] ${route} confirmation skipped: too many in the last hour`);
    return false;
  }
  const { to: replyTo } = resolveRecipients(route);
  const { subject, content } = guestConfirmation(route, facts);
  return deliver(`${route} confirmation`, { to: email, replyTo, subject, ...renderEmail(content) });
}

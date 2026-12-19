import { supabaseAdmin } from "../integrations/supabase/client.server";
import { resolveRecipients, type MailRoute } from "./mail-routes";

/**
 * Send one form submission to its route's mailbox, plus a copy to every BCC
 * address. The transactional RPC accepts a single recipient per call and has
 * no BCC field, so BCC recipients each get their own copy of the message.
 * Failures are logged per address and never thrown, so a mail problem cannot
 * block the customer's form submission.
 */
export async function sendRoutedEmail(
  route: MailRoute,
  subject: string,
  body: string,
  extraBcc: string[] = [],
): Promise<void> {
  const { to, bcc } = resolveRecipients(route, extraBcc);
  for (const to_email of [to, ...bcc]) {
    try {
      const { error } = await (supabaseAdmin as any).rpc("send_transactional_email", {
        to_email,
        subject,
        body_text: body,
      });
      if (error) console.error(`[mail] ${route} -> ${to_email} failed`, error.message);
    } catch (e) {
      console.error(`[mail] ${route} -> ${to_email} threw`, e);
    }
  }
}

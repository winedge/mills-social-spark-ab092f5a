import { BUSINESS, REQUEST_NOTE } from "./business-info";
import type { MailRoute } from "./mail-routes";

/**
 * The email a guest gets after sending a form. It repeats only dates and
 * counts, never free text: anyone can type any address into a public form, so
 * the message must not be usable to send someone else's words to a stranger.
 */
export function guestConfirmation(
  route: MailRoute,
  facts: { date?: string; time?: string; guests?: number } = {},
): { subject: string; text: string } {
  const details = [
    /^\d{4}-\d{2}-\d{2}$/.test(facts.date ?? "") ? `Date: ${facts.date}` : "",
    /^\d{2}:\d{2}/.test(facts.time ?? "") ? `Time: ${facts.time!.slice(0, 5)}` : "",
    Number.isInteger(facts.guests) ? `Guests: ${facts.guests}` : "",
  ].filter(Boolean);

  const [subject, intro] = {
    table: ["We got your table request", `Thanks for your table request. ${REQUEST_NOTE}`],
    party: ["We got your event request", `Thanks for your event request. ${REQUEST_NOTE}`],
    events: ["We got your event inquiry", `Thanks for your event inquiry. ${REQUEST_NOTE}`],
    play: ["We got your game floor request", `Thanks for your game floor request. ${REQUEST_NOTE}`],
    contact: ["We got your message", "Thanks for your message. Our team will reply within one business day."],
    careers: ["We got your application", "Thanks for applying to join our team. We'll contact you if there is a match."],
    newsletter: ["You're on the list", "Thanks for signing up for news from Mill's Modern Social. To stop these emails at any time, reply to this message and ask to be removed."],
  }[route];

  return {
    subject: `${subject} - ${BUSINESS.name}`,
    text: [
      "Hi,",
      "",
      intro,
      ...(details.length ? ["", ...details] : []),
      "",
      `Questions? Call ${BUSINESS.phone}.`,
      "",
      BUSINESS.name,
      BUSINESS.address,
      "",
      "If you didn't send this, you can ignore this email.",
    ].join("\n"),
  };
}

const HOUR = 60 * 60 * 1000;

/** Limits confirmations per address and overall, so the forms can't be used to flood an inbox. */
export function createThrottle(perAddress = 3, overall = 100) {
  let sent: { to: string; at: number }[] = [];
  return (to: string, now = Date.now()): boolean => {
    const key = to.trim().toLowerCase();
    sent = sent.filter((s) => now - s.at < HOUR);
    if (sent.length >= overall || sent.filter((s) => s.to === key).length >= perAddress) return false;
    sent.push({ to: key, at: now });
    return true;
  };
}

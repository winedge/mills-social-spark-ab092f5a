import { BUSINESS, REQUEST_NOTE } from "./business-info";
import { emailLink, niceDate, niceTime, type EmailContent } from "./email-template";
import type { MailRoute } from "./mail-routes";

type GuestCopy = { subject: string; eyebrow: string; title: string; intro: string; button?: [label: string, path: string] };

const COPY: Record<MailRoute, GuestCopy> = {
  table: { subject: "We got your table request", eyebrow: "Table request", title: "We got your table request", intro: `Thanks for choosing Mill's. ${REQUEST_NOTE}`, button: ["See the menu", "/menu"] },
  party: { subject: "We got your event request", eyebrow: "Party request", title: "We got your event request", intro: `Thanks for thinking of Mill's for your event. ${REQUEST_NOTE}`, button: ["See our spaces", "/party"] },
  events: { subject: "We got your event inquiry", eyebrow: "Event inquiry", title: "We got your event inquiry", intro: `Thanks for getting in touch. ${REQUEST_NOTE}`, button: ["See upcoming events", "/events"] },
  play: { subject: "We got your game floor request", eyebrow: "Game floor request", title: "We got your game floor request", intro: `Thanks for choosing Mill's. ${REQUEST_NOTE}`, button: ["See the game floor", "/play"] },
  contact: { subject: "We got your message", eyebrow: "Contact", title: "We got your message", intro: "Thanks for getting in touch. Our team will reply within one business day.", button: ["Visit our website", "/"] },
  careers: { subject: "We got your application", eyebrow: "Job application", title: "We got your application", intro: "Thanks for applying to join our team. We'll contact you if there is a match." },
  newsletter: { subject: "You're on the list", eyebrow: "Newsletter", title: "You're on the list", intro: "Thanks for signing up for news from Mill's Modern Social.", button: ["See upcoming events", "/events"] },
};

/**
 * The email a guest gets after sending a form. It repeats only dates and
 * counts, never free text: anyone can type any address into a public form, so
 * the message must not be usable to send someone else's words to a stranger.
 */
export function guestConfirmation(
  route: MailRoute,
  facts: { date?: string; time?: string; guests?: number } = {},
): { subject: string; content: EmailContent } {
  const copy = COPY[route];
  return {
    subject: `${copy.subject} - ${BUSINESS.name}`,
    content: {
      eyebrow: copy.eyebrow,
      title: copy.title,
      preview: copy.intro,
      intro: copy.intro,
      rows: [
        { label: "Date", value: niceDate(facts.date) },
        { label: "Time", value: niceTime(facts.time) },
        { label: route === "play" ? "Players" : "Guests", value: Number.isInteger(facts.guests) ? String(facts.guests) : "" },
      ],
      buttons: [
        ...(copy.button ? [{ label: copy.button[0], href: emailLink(copy.button[1]) }] : []),
        { label: `Call ${BUSINESS.phone}`, href: `tel:${BUSINESS.phoneTel}` },
      ],
      note:
        route === "newsletter"
          ? "To stop these emails at any time, reply and ask to be removed. If you didn't sign up, you can ignore this email."
          : "If you didn't send this request, you can ignore this email.",
    },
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

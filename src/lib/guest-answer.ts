import type { Booking, BookingKind } from "./bookings";
import { BUSINESS } from "./business-info";
import { niceDate, niceTime } from "./email-template";
import type { StaffEmail } from "./staff-emails";

/** What staff can tell a guest by email. The first three follow the booking's status. */
export type Answer = "confirmed" | "declined" | "cancelled" | "changed";

const COPY: Record<BookingKind, Record<Answer, { subject: string; title: string; intro: string }>> = {
  table: {
    confirmed: { subject: "Your table is confirmed", title: "Your table is confirmed", intro: "We have saved your table and look forward to seeing you." },
    changed: { subject: "Your table booking has changed", title: "Your booking has changed", intro: "Here are the new details of your table. If something is not right, please reply or call us." },
    declined: { subject: "About your table request", title: "We can't offer this table", intro: "Sorry, we don't have a table for you at this time. Please reply or call us, and we will gladly help you find another day or time." },
    cancelled: { subject: "Your table booking is cancelled", title: "Your booking is cancelled", intro: "Your table at Mill's is cancelled. If this is a surprise, please reply or call us." },
  },
  space: {
    confirmed: { subject: "Your event is confirmed", title: "Your event is confirmed", intro: "We have saved the date and look forward to hosting you." },
    changed: { subject: "Your event booking has changed", title: "Your event has changed", intro: "Here are the new details of your event. If something is not right, please reply or call us." },
    declined: { subject: "About your event request", title: "We can't host this one", intro: "Sorry, we can't host your event on this date. Please reply or call us, and we will gladly help you find another day." },
    cancelled: { subject: "Your event is cancelled", title: "Your event is cancelled", intro: "Your event at Mill's is cancelled. If this is a surprise, please reply or call us." },
  },
};

export const DIRECTIONS_URL = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(`${BUSINESS.name}, ${BUSINESS.address}`)}`;

/** The email a guest gets when staff answer or change their booking. */
export function guestAnswerEmail(answer: Answer, b: Pick<Booking, "kind" | "name" | "date" | "time" | "guests" | "space">, message = ""): StaffEmail {
  const copy = COPY[b.kind][answer];
  const coming = answer === "confirmed" || answer === "changed";
  return {
    subject: `${copy.subject} - ${BUSINESS.name}`,
    content: {
      eyebrow: b.kind === "table" ? "Table booking" : "Event booking",
      title: copy.title,
      preview: [niceDate(b.date), b.kind === "table" ? niceTime(b.time) : ""].filter(Boolean).join(", "),
      intro: copy.intro,
      rows: [
        { label: "Name", value: b.name },
        { label: "Date", value: niceDate(b.date) },
        { label: "Time", value: niceTime(b.time) },
        { label: "Guests", value: String(b.guests) },
        { label: "Space", value: b.space },
      ],
      quote: { label: "A note from our team", text: message },
      buttons: [
        ...(coming ? [{ label: "Get directions", href: DIRECTIONS_URL }] : []),
        { label: `Call ${BUSINESS.phone}`, href: `tel:${BUSINESS.phoneTel}` },
      ],
      note: coming ? "Plans changed? Reply to this email or call us, so we can give your place to someone else." : "Reply to this email to reach our team.",
    },
  };
}

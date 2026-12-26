import { fullPhoneDigits } from "./business-info";

/** Opens a chat with the message ready to send, or "" if the number is incomplete. */
export function buildWhatsAppUrl(number: string, message: string): string {
  const digits = fullPhoneDigits(number);
  if (!digits) return "";
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

export type TableBooking = {
  name: string;
  phone: string;
  email: string;
  date: string;
  time: string;
  party_size: number;
  special_requests?: string | null;
};

export type SpaceBooking = {
  name: string;
  phone: string;
  email: string;
  event_date: string;
  party_size: number;
  space: string;
  message?: string | null;
};

export function formatReservationMessage(r: TableBooking): string {
  return [
    "🍽️ *New Table Reservation - Mill's Modern Social*",
    "",
    `👤 *Name:* ${r.name}`,
    `📞 *Phone:* ${r.phone}`,
    `📧 *Email:* ${r.email}`,
    `📅 *Date:* ${r.date}`,
    `🕒 *Time:* ${r.time}`,
    `👥 *Party:* ${r.party_size} guests`,
    r.special_requests ? `📝 *Notes:* ${r.special_requests}` : "",
  ]
    .filter(Boolean)
    .join("\n");
}

export function formatSpaceMessage(r: SpaceBooking): string {
  return [
    "🎉 *New Space Reservation - Mill's Modern Social*",
    "",
    `👤 *Name:* ${r.name}`,
    `📞 *Phone:* ${r.phone}`,
    `📧 *Email:* ${r.email}`,
    `📅 *Event Date:* ${r.event_date}`,
    `👥 *Party:* ${r.party_size} guests`,
    `📍 *Space:* ${r.space}`,
    r.message ? `📝 *Notes:* ${r.message}` : "",
  ]
    .filter(Boolean)
    .join("\n");
}

/** Sent to the CUSTOMER right after they ask for a table; staff confirm it later. */
export function formatTableReceived(r: TableBooking): string {
  return [
    `Hi ${r.name}! 🍻`,
    "",
    "We've received your table request at *Mill's Modern Social*:",
    `📅 ${r.date}  •  🕒 ${r.time}`,
    `👥 ${r.party_size} guests`,
    "",
    "This is a request, not a confirmed booking. Our events team will reply within one business day.",
  ].join("\n");
}

/** Confirmation sent to the CUSTOMER's WhatsApp once staff confirm. */
export function formatTableConfirmation(r: TableBooking): string {
  return [
    `Hi ${r.name}! 🍻`,
    "",
    "Your table at *Mill's Modern Social* is confirmed:",
    `📅 ${r.date}  •  🕒 ${r.time}`,
    `👥 ${r.party_size} guests`,
    "",
    "📍 83 E Broadway Rd, Tempe, AZ",
    "Reply to this message if anything changes. See you soon!",
  ].join("\n");
}

export function formatSpaceConfirmation(r: SpaceBooking): string {
  return [
    `Hi ${r.name}! 🎉`,
    "",
    "We've received your space request at *Mill's Modern Social*:",
    `📍 ${r.space}`,
    `📅 ${r.event_date}  •  👥 ${r.party_size} guests`,
    "",
    "Our events team will confirm the details shortly. Thanks for choosing us!",
  ].join("\n");
}

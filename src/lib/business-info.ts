/**
 * Single source of truth for the venue's public details. Used as the
 * fallback when the database has no value, so a page never shows stale or
 * placeholder details before the database loads.
 */

export const BUSINESS = {
  name: "Mill's Modern Social",
  address: "83 E Broadway Rd, Tempe, AZ 85282",
  phone: "(602) 689-5361",
  phoneTel: "+16026895361",
  instagramUrl: "https://www.instagram.com/millsmodernsocial",
  facebookUrl: "https://www.facebook.com/MillsModernSocial",
} as const;

/** Opening and closing hour (24h clock, closing hour may be >24 for after-midnight). Index 0 = Sunday, matching Date.getDay(). */
export const WEEKLY_HOURS: Record<number, [number, number]> = {
  0: [11, 22], // Sunday 11AM to 10PM
  1: [15, 22], // Monday 3PM to 10PM
  2: [11, 22], // Tuesday 11AM to 10PM
  3: [11, 22], // Wednesday 11AM to 10PM
  4: [11, 26], // Thursday 11AM to 2AM
  5: [11, 26], // Friday 11AM to 2AM
  6: [11, 26], // Saturday 11AM to 2AM
};

/** Hours in display order, Monday to Sunday. */
export const HOURS_LIST: { day: string; text: string; index: number }[] = [
  { day: "Monday", text: "3PM to 10PM", index: 1 },
  { day: "Tuesday", text: "11AM to 10PM", index: 2 },
  { day: "Wednesday", text: "11AM to 10PM", index: 3 },
  { day: "Thursday", text: "11AM to 2AM", index: 4 },
  { day: "Friday", text: "11AM to 2AM", index: 5 },
  { day: "Saturday", text: "11AM to 2AM", index: 6 },
  { day: "Sunday", text: "11AM to 10PM", index: 0 },
];

/** Two-line summary for footers and the contact page. */
export const HOURS_SUMMARY: [string, string] = [
  "MON 3PM to 10PM · TUE to WED 11AM to 10PM",
  "THU to SAT 11AM to 2AM · SUN 11AM to 10PM",
];

/** Arizona has no daylight saving time, so Tempe is always UTC-7. */
const TEMPE_OFFSET_MS = -7 * 60 * 60 * 1000;

/**
 * Is the venue open at `date`, in Tempe time wherever the visitor is? A night
 * that runs past midnight (e.g. Thursday until 2AM) also counts as open in the
 * early hours of the following day.
 */
export function isOpenAt(date: Date): boolean {
  const tempe = new Date(date.getTime() + TEMPE_OFFSET_MS); // read with getUTC* only
  const minutes = tempe.getUTCHours() * 60 + tempe.getUTCMinutes();
  const today = WEEKLY_HOURS[tempe.getUTCDay()];
  if (today && minutes >= today[0] * 60 && minutes < today[1] * 60) return true;

  const yesterday = WEEKLY_HOURS[(tempe.getUTCDay() + 6) % 7];
  return !!yesterday && yesterday[1] > 24 && minutes < (yesterday[1] - 24) * 60;
}

/**
 * A phone number as digits with its country code, as WhatsApp and dialers need
 * it. Guests rarely type the code, so a plain 10-digit number is taken as US.
 * Returns "" when the number can't be completed safely (too short, or a foreign
 * number typed without its country code).
 */
export function fullPhoneDigits(phone: string | null | undefined): string {
  const typed = (phone ?? "").trim();
  const digits = typed.replace(/\D/g, "").replace(/^(011|00)/, "");
  if (digits.length < 10 || digits.length > 15 || digits.startsWith("0")) return "";
  const hasCode = typed.startsWith("+") || /^(011|00)/.test(typed);
  return digits.length === 10 && !hasCode ? `1${digits}` : digits;
}

/** Tap-to-call link. A number that can't be completed is dialled exactly as typed. */
export function telHref(phone: string): string {
  const full = fullPhoneDigits(phone);
  return full ? `tel:+${full}` : `tel:${phone.replace(/[^\d+]/g, "")}`;
}

/** A usable web link, or null for blanks and "#" placeholders, so no icon opens nothing. */
export function realLink(url: string | null | undefined): string | null {
  const v = (url ?? "").trim();
  return /^https?:\/\/\S+$/i.test(v) ? v : null;
}

/** Shown on every booking and event form. */
export const REQUEST_NOTE =
  "This is a request, not a confirmed booking. Our events team will reply within one business day.";

/**
 * Weekly events. Only confirmed ones are shown on the site; set `confirmed`
 * to true once the venue says the event really runs.
 */
export const WEEKLY_EVENTS = {
  dartLeague: { label: "Dart league · Tuesdays 7PM", confirmed: false },
  nineBall: { label: "9-ball night · Wednesdays", confirmed: false },
  boardGames: { label: "Board game night · Sundays 6PM", confirmed: false },
  liveMusic: { label: "Live music Thursday to Saturday", confirmed: false },
  djNights: { label: "DJ nights every weekend", confirmed: false },
  noCover: { label: "No cover before 9PM", confirmed: false },
  ufcSaturday: { label: "UFC fight night · every Saturday", confirmed: false },
} as const satisfies Record<string, { label: string; confirmed: boolean }>;

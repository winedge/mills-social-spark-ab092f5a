/**
 * Days as the venue lives them: Tempe time, and a night out belongs to the day it
 * started. So at 1 AM on Saturday it is still "Friday" here, wherever the reader is.
 */
const TEMPE_OFFSET_H = -7; // Arizona has no daylight saving time
const NEW_DAY_AT_H = 4;

/** Today at the venue, as "2027-01-05". */
export const venueDay = (now: Date | number = Date.now()) =>
  new Date(Number(now) + (TEMPE_OFFSET_H - NEW_DAY_AT_H) * 3_600_000).toISOString().slice(0, 10);

export const addDays = (day: string, n: number) => new Date(Date.parse(`${day}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);

/** 0 = Monday … 6 = Sunday. */
export const weekday = (day: string) => (new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7;

/** Monday to Sunday around a day. */
export const weekOf = (day: string) => Array.from({ length: 7 }, (_, i) => addDays(day, i - weekday(day)));

/** "Thu, Dec 31", with the year when it is not this one. */
export const shortDay = (day: string, today = venueDay()) =>
  new Date(`${day}T00:00:00Z`).toLocaleDateString("en-US", {
    weekday: "short", month: "short", day: "numeric", timeZone: "UTC", ...(day.slice(0, 4) === today.slice(0, 4) ? {} : { year: "numeric" as const }),
  });

/** "Dec 31, 3:10 PM", always in Tempe time. */
export const venueStamp = (iso: string) =>
  new Date(iso).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: "America/Phoenix" });

/** Rows the panel may give a first and last day on the website. */
export type Scheduled = { show_from?: string | null; show_until?: string | null };

export const scheduleState = (r: Scheduled, today = venueDay()): "now" | "later" | "ended" =>
  r.show_until && r.show_until < today ? "ended" : r.show_from && r.show_from > today ? "later" : "now";

/** Only what should be on the website today. */
export const showing = <T extends Scheduled>(rows: T[], today = venueDay()) => rows.filter((r) => scheduleState(r, today) === "now");

/** What the panel says about it, or "" when there are no dates. */
export function scheduleText(r: Scheduled, today = venueDay()): string {
  const state = scheduleState(r, today);
  if (state === "ended") return `Ended ${shortDay(r.show_until!, today)}`;
  if (state === "later") return `From ${shortDay(r.show_from!, today)}${r.show_until ? ` to ${shortDay(r.show_until, today)}` : ""}`;
  return r.show_until ? `Until ${shortDay(r.show_until, today)}` : "";
}

export const isSoldOut = (item: { sold_out_on?: string | null }, today = venueDay()) => item.sold_out_on === today;

import { niceTime } from "./email-template";
import { addDays, venueDay, weekday } from "./venue-day";

/** Table reservations and party requests, in one shape for the admin panel. */
export type BookingKind = "table" | "space";
export type BookingStatus = "new" | "confirmed" | "declined" | "seated" | "no_show" | "cancelled" | "handled";
export type Booking = {
  kind: BookingKind; id: string; name: string; phone: string; email: string;
  date: string; /** "19:00", or "" when none was given. */ time: string; guests: number; space: string;
  request: string; note: string; source: string; status: BookingStatus;
  created_at: string; status_at: string | null; status_by: string | null; emailed: string | null; emailed_at: string | null;
};

export const BOOKING_TABLE = { table: "reservations", space: "space_reservations" } as const;
export const STATUSES: BookingStatus[] = ["new", "confirmed", "seated", "no_show", "declined", "cancelled", "handled"];
export const statusLabel = (s: string, kind: BookingKind) =>
  ({ new: "New", confirmed: "Confirmed", declined: "Declined", seated: kind === "table" ? "Seated" : "Took place", no_show: "No-show", cancelled: "Cancelled", handled: "Handled" })[s] ?? s;
export const SOURCES = [{ value: "phone", label: "Phone call" }, { value: "walkin", label: "In person" }];
export const sourceLabel = (s: string) => (s === "website" ? "Website" : SOURCES.find((o) => o.value === s)?.label ?? s);

/** An event's times are a line in its message ("Time: 19:00 to 23:00"); these take it out and put it back. */
export function splitTime(message: string): { start: string; end: string; rest: string } {
  const [start = "", end = ""] = /^Time: (.*)$/m.exec(message)?.[1].match(/\d{2}:\d{2}/g) ?? [];
  return { start, end, rest: start ? message.replace(/^Time: .*\n?/m, "") : message };
}
export const joinTime = (start: string, end: string, rest: string) =>
  [start && `Time: ${[start, end].filter(Boolean).join(" to ")}`, rest.trim()].filter(Boolean).join("\n");

const extras = (r: any) => ({
  note: r.staff_note ?? "", source: r.source ?? "website", status: r.status, created_at: r.created_at,
  status_at: r.status_at ?? null, status_by: r.status_by ?? null, emailed: r.emailed ?? null, emailed_at: r.emailed_at ?? null,
});
const base = (r: any) => ({ id: r.id, name: r.name, phone: r.phone, email: r.email, guests: r.party_size, ...extras(r) });

export function toBooking(kind: BookingKind, r: any): Booking {
  if (kind === "table") return { kind, ...base(r), date: r.date, time: String(r.time ?? "").slice(0, 5), space: "", request: r.special_requests ?? "" };
  return { kind, ...base(r), date: r.event_date, time: splitTime(r.message ?? "").start, space: r.space, request: r.message ?? "" };
}

export const showTime = (time: string) => niceTime(time) || "No time";

/** Still expected, or already there: what a day at the door is made of. */
const COMING: BookingStatus[] = ["new", "confirmed", "seated", "no_show", "handled"];

/** A guest who books Friday at 12:30 AM means the end of Friday night, so that comes last. No time comes first. */
const clock = (b: Booking) => (b.time && b.time < "04:00" ? `9${b.time}` : b.time);

/** One day's bookings in time order. */
export const onDay = (all: Booking[], day: string) =>
  all.filter((b) => b.date === day && COMING.includes(b.status)).sort((a, b) => clock(a).localeCompare(clock(b)) || a.name.localeCompare(b.name));

const guests = (list: Booking[]) => list.reduce((n, b) => n + b.guests, 0);
export function dayTotals(list: Booking[]) {
  const coming = list.filter((b) => b.status === "confirmed" || b.status === "seated" || b.status === "handled");
  return { bookings: coming.length, guests: guests(coming), waiting: list.filter((b) => b.status === "new").length, seated: guests(list.filter((b) => b.status === "seated")) };
}

const DAY_NAMES = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
export type Bar = { label: string; name: string; value: number };
export type Report = {
  total: number; guests: number; average: number; /** Share of guests who did not come, or null while nobody has been marked. */ noShow: number | null; marked: number;
  days: Bar[]; hours: Bar[]; busiestDay: string; busiestHour: string; statuses: { status: BookingStatus; count: number }[]; phone: number;
};

/** Bookings for dates in the last `days` days (0 = all of them, up to today). Declined and cancelled ones do not count as busy. */
export function bookingReport(all: Booking[], days: number, today = venueDay()): Report {
  const inRange = all.filter((b) => b.date <= today && (!days || b.date > addDays(today, -days)));
  const real = inRange.filter((b) => b.status !== "declined" && b.status !== "cancelled");
  const seated = inRange.filter((b) => b.status === "seated").length;
  const missed = inRange.filter((b) => b.status === "no_show").length;
  const perDay = DAY_NAMES.map((name, i) => ({ label: name.slice(0, 3), name, value: real.filter((b) => weekday(b.date) === i).length }));
  const used = real.filter((b) => b.time).map((b) => Number(b.time.slice(0, 2))).map((h) => (h < 4 ? h + 24 : h));
  const first = used.reduce((a, b) => Math.min(a, b), 99), last = used.reduce((a, b) => Math.max(a, b), 0);
  const perHour = used.length ? Array.from({ length: last - first + 1 }, (_, i) => first + i).map((h) => {
    const time = niceTime(`${String(h % 24).padStart(2, "0")}:00`);
    return { label: time.replace(":00 ", " "), name: time, value: used.filter((x) => x === h).length };
  }) : [];
  const top = (bars: Bar[]) => bars.reduce((a, b) => (b.value > a.value ? b : a), { label: "", name: "", value: 0 });
  return {
    total: real.length, guests: guests(real), average: real.length ? Math.round((guests(real) / real.length) * 10) / 10 : 0,
    noShow: seated + missed ? Math.round((missed / (seated + missed)) * 100) : null, marked: seated + missed,
    days: perDay, hours: perHour, busiestDay: top(perDay).name, busiestHour: top(perHour).label,
    statuses: STATUSES.map((status) => ({ status, count: inRange.filter((b) => b.status === status).length })).filter((s) => s.count > 0),
    phone: real.filter((b) => b.source !== "website").length,
  };
}

import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Answer } from "./guest-answer";

export type GuestEmailResult = { sent: true; to: string } | { sent: false; why: "no-email" | "past" | "failed" };

/**
 * Staff action: email the guest what the booking says now (confirmed, declined or
 * cancelled), or that its details changed. The text follows the saved booking, so the
 * email can never say something the panel does not.
 */
export const emailBookingGuest = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: unknown) => z.object({
    kind: z.enum(["table", "space"]), id: z.string().uuid(), changed: z.boolean().optional(), message: z.string().max(1000).optional(),
  }).parse(raw))
  .handler(async ({ data, context }): Promise<GuestEmailResult> => {
    const db = context.supabase as any;
    const { mayAccess } = await import("./team-access.server");
    if (!(await mayAccess(db, context.userId, "bookings", "edit"))) throw new Error("Your role does not allow this.");

    const { BOOKING_TABLE, toBooking } = await import("./bookings");
    const table = BOOKING_TABLE[data.kind];
    const { data: row, error } = await db.from(table).select("*").eq("id", data.id).maybeSingle();
    if (error) throw new Error(error.message);
    if (!row) throw new Error("This booking no longer exists.");
    const booking = toBooking(data.kind, row);
    if (!["confirmed", "declined", "cancelled"].includes(booking.status)) throw new Error("There is nothing to tell the guest yet.");
    if (!z.string().email().safeParse(booking.email).success) return { sent: false, why: "no-email" };
    const { venueDay } = await import("./venue-day");
    if (booking.date < venueDay()) return { sent: false, why: "past" };

    const answer = (data.changed && booking.status === "confirmed" ? "changed" : booking.status) as Answer;
    const { guestAnswerEmail } = await import("./guest-answer");
    const { sendGuestAnswer } = await import("./mail.server");
    const sent = await sendGuestAnswer(data.kind === "table" ? "table" : "party", booking.email, guestAnswerEmail(answer, booking, data.message));
    if (!sent) return { sent: false, why: "failed" };
    // Only a note for the panel: the email is out, so a problem here must not look like a failure.
    await db.from(table).update({ emailed: answer, emailed_at: new Date().toISOString() }).eq("id", data.id);
    return { sent: true, to: booking.email };
  });

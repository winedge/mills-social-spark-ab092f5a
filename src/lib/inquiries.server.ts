import { supabase } from "../integrations/supabase/client";
import { supabaseAdmin } from "../integrations/supabase/client.server";
import { sendGuestConfirmation, sendRoutedEmail } from "./mail.server";

export type InquiryKind = "contact" | "events" | "play";

export type InquiryPayload = {
  kind: InquiryKind;
  name: string;
  email: string;
  phone?: string;
  eventDate?: string;
  guests?: number;
  subject?: string;
  message?: string;
};

const LABEL: Record<InquiryKind, string> = {
  contact: "Contact Message",
  events: "Event Inquiry",
  play: "Game Floor Booking",
};

async function getAdminWhatsApp(): Promise<string> {
  const { data } = await supabaseAdmin
    .from("site_settings")
    .select("whatsapp_number")
    .eq("id", 1)
    .maybeSingle();
  return (data as any)?.whatsapp_number?.replace(/[^\d]/g, "") ?? "";
}

export async function notifyInquiry(p: InquiryPayload) {
  const subject = `📥 New ${LABEL[p.kind]}: ${p.name}`;
  const body = [
    `New ${LABEL[p.kind].toLowerCase()} received.`,
    ``,
    `Name: ${p.name}`,
    `Email: ${p.email}`,
    p.phone ? `Phone: ${p.phone}` : "",
    p.eventDate ? `Preferred date: ${p.eventDate}` : "",
    p.guests ? `Guests: ${p.guests}` : "",
    p.subject ? `Subject: ${p.subject}` : "",
    p.message ? `Message: ${p.message}` : "",
  ]
    .filter(Boolean)
    .join("\n");

  await Promise.all([
    sendRoutedEmail(p.kind, subject, body, { replyTo: p.email }),
    sendGuestConfirmation(p.kind, p.email, { date: p.eventDate, guests: p.guests }),
  ]);

  try {
    const wa = await getAdminWhatsApp();
    if (wa) {
      const { sendWhatsApp } = await import("./notify.server");
      await sendWhatsApp(wa, `*${LABEL[p.kind]}* - Mill's\n\n${body}`, true);
    }
  } catch {
    // non-fatal
  }
}

export async function saveInquiry(p: InquiryPayload) {
  if (p.kind !== "contact") {
    // Saved as an ordinary visitor (the table allows public inserts), so the form
    // keeps working even when the server has no service role key.
    const { error } = await (supabase as any).from("inquiries").insert({
      kind: p.kind,
      name: p.name,
      email: p.email,
      phone: p.phone ?? "",
      event_date: p.eventDate || null,
      guests: p.guests ?? null,
      subject: p.subject ?? "",
      message: p.message ?? "",
    });
    if (error) throw new Error(`Could not save inquiry: ${error.message}`);
  }
  await notifyInquiry(p);
}

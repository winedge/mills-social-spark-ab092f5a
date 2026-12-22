import { supabaseAdmin } from "../integrations/supabase/client.server";
import { sendGuestConfirmation, sendRoutedEmail } from "./mail.server";

export type CareerApplication = {
  fullName: string;
  email: string;
  phone: string;
  jobTitle: string;
  resumeUrl: string;
  message?: string;
};

async function getConfiguredNotificationEmail(): Promise<string[]> {
  try {
    const { data } = await supabaseAdmin
      .from("site_settings")
      .select("notification_email")
      .eq("id", 1)
      .maybeSingle();
    const configured = (data as any)?.notification_email;
    return configured ? [configured] : [];
  } catch {
    return []; // no service role key: work-mms@ and info@ still get the email
  }
}

async function getAdminWhatsApp(): Promise<string> {
  try {
    const { data } = await supabaseAdmin
      .from("site_settings")
      .select("whatsapp_number")
      .eq("id", 1)
      .maybeSingle();
    return (data as any)?.whatsapp_number?.replace(/[^\d]/g, "") ?? "";
  } catch {
    return "";
  }
}

export async function notifyCareerApplication(app: CareerApplication) {
  const configuredEmails = await getConfiguredNotificationEmail();
  const adminWhatsApp = await getAdminWhatsApp();

  const subject = `📄 New Career Application: ${app.fullName}`;
  const body = [
    `New application received for: ${app.jobTitle}`,
    ``,
    `Name: ${app.fullName}`,
    `Email: ${app.email}`,
    `Phone: ${app.phone}`,
    app.message ? `Message: ${app.message}` : "",
    // Resumes are private, so the file opens from the admin panel rather than a link.
    app.resumeUrl ? "Resume: attached. Open it in the admin panel under Job Applications." : "Resume: not attached",
  ].filter(Boolean).join("\n");

  await sendRoutedEmail("careers", subject, body, { extraBcc: configuredEmails, replyTo: app.email });
  await sendGuestConfirmation("careers", app.email);

  // WhatsApp Notification (using existing logic)
  if (adminWhatsApp) {
    const { sendWhatsApp } = await import("./notify.server");
    const waBody = [
      `📄 *New Career Application* - Mill's`,
      ``,
      `👤 *Name:* ${app.fullName}`,
      `💼 *Role:* ${app.jobTitle}`,
      `📧 *Email:* ${app.email}`,
      `📎 *Resume:* ${app.resumeUrl ? "in the admin panel" : "not attached"}`
    ].join("\n");
    await sendWhatsApp(adminWhatsApp, waBody, true);
  }
}

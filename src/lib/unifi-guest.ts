import { z } from "zod";
import { unifiBaseUrl } from "./unifi-config";

export const macAddressSchema = z.string().regex(/^(?:[0-9a-f]{2}:){5}[0-9a-f]{2}$/i).transform((s) => s.toLowerCase());
export const guestSignInSchema = z.object({
  firstName: z.string().trim().min(1).max(60),
  lastName: z.string().trim().min(1).max(60),
  email: z.email().max(254),
  marketingConsent: z.boolean().default(false),
  phone: z.string().trim().max(20).regex(/^\+?[0-9 ()-]{7,20}$/).optional().or(z.literal("")),
  smsConsent: z.boolean().default(false),
  birthMonth: z.number().int().min(1).max(12).optional(),
  birthDay: z.number().int().min(1).max(31).optional(),
  mac: macAddressSchema,
  ap: macAddressSchema,
}).refine((d) => !d.smsConsent || !!d.phone, { message: "Add a phone number to receive texts." }).refine((d) => (d.birthMonth === undefined) === (d.birthDay === undefined), { message: "Choose both month and day for your birthday." });

export const connectedGuestSchema = z.object({
  id: z.uuid(), type: z.literal("WIRELESS"), macAddress: macAddressSchema,
  uplinkDeviceId: z.uuid(), access: z.object({ type: z.literal("GUEST"), authorized: z.boolean() }),
});

export function unifiSiteUrl(consoleId: string, siteId: string) {
  return `${unifiBaseUrl(consoleId)}/sites/${z.uuid().parse(siteId)}`;
}

// A configured exact venue address is mandatory for authorization, even though
// the earlier informational network check can be inactive before configuration.
export function canAuthorizeVenueIp(ip: string | null, addresses: string[]) {
  if (!ip || !addresses.length) return false;
  const normalize = (s: string) => s.trim().replace(/^::ffff:/i, "").toLowerCase();
  return addresses.some((s) => !s.includes("*") && normalize(s) === normalize(ip));
}
export const WIFI_MARKETING_CONSENT_TEXT = "Send me Mill's Modern Social offers, events & specials. Unsubscribe anytime.";
export const WIFI_SMS_CONSENT_TEXT = "I agree to receive recurring marketing texts from Mill's Modern Social. Msg & data rates may apply. Reply STOP to opt out.";

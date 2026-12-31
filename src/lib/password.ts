import { supabase } from "@/integrations/supabase/client";
import { SITE_URL } from "./seo";

export const MIN_PASSWORD = 8;

/** Emails a link to choose a new password. Says nothing about whether that address has a login. */
export async function sendPasswordLink(email: string) {
  const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${SITE_URL}/reset` });
  if (error) throw error;
}

/**
 * Runs before anything else on every page. When the login server does not know the /reset address, its link
 * opens the homepage instead; this moves the visitor on, before the key in the address is used up there.
 */
export const RESET_REDIRECT = `/[#&](type=recovery|error_code=otp_expired)/.test(location.hash)&&location.pathname!=="/reset"&&location.replace("/reset"+location.hash)`;

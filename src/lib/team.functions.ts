import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/**
 * Makes a fresh invitation link for someone on the Members list and, if asked, emails it.
 * The database hands out a link to administrators only, and the email goes to the address on the list.
 */
export const inviteTeamMember = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: unknown) => z.object({ memberId: z.string().uuid(), sendEmail: z.boolean() }).parse(raw))
  .handler(async ({ data, context }): Promise<{ link: string; sent: boolean }> => {
    const db = context.supabase as any;
    const { data: token, error } = await db.rpc("team_invite", { _member: data.memberId });
    if (error) throw new Error(error.message);

    const { emailLink } = await import("./email-template");
    // Behind the # so the secret never reaches a server log.
    const link = emailLink(`/join#${token}`);
    if (!data.sendEmail) return { link, sent: false };

    const { data: invite } = await db.rpc("team_invite_info", { _token: token });
    if (invite?.status !== "ok") return { link, sent: false };
    const { teamInviteEmail } = await import("./staff-emails");
    const { sendTeamInvite } = await import("./mail.server");
    return { link, sent: await sendTeamInvite(invite.email, teamInviteEmail({ ...invite, link })) };
  });

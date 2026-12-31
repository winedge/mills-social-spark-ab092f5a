import { createFileRoute, useNavigate, useRouterState } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Input } from "@/components/admin-ui";
import { BUSINESS } from "@/lib/business-info";
import { MIN_PASSWORD } from "@/lib/password";
import { inviteToken } from "@/lib/team-access";
import logo from "@/assets/mills-logo.png";

export const Route = createFileRoute("/join")({
  head: () => ({
    meta: [
      { title: "Join the team | Mill's Modern Social" },
      { name: "description", content: "Accept your invitation to the Mill's team." },
      { name: "robots", content: "noindex, nofollow" },
      { name: "referrer", content: "no-referrer" },
    ],
  }),
  component: JoinPage,
});

type Invite = { status: "ok"; name: string; email: string; teams: { name: string; role: string }[] } | { status: "expired" | "invalid" | "offline" };
const button = "w-full bg-accent text-primary-foreground py-3 font-bold uppercase tracking-widest text-sm hover:brightness-110 disabled:opacity-60";

function JoinPage() {
  const navigate = useNavigate();
  // The secret sits behind the #, which browsers keep to themselves.
  const token = inviteToken(useRouterState({ select: (s) => s.location.hash }));
  const [invite, setInvite] = useState<Invite | null>(null);
  const [signedInAs, setSignedInAs] = useState<string | null>(null);
  const [hasAccount, setHasAccount] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmEmail, setConfirmEmail] = useState(false);

  useEffect(() => {
    let current = true;
    setInvite(null); setError(null); setHasAccount(false);
    (async () => {
      const [{ data: auth }, info] = await Promise.all([
        supabase.auth.getSession(),
        token ? (supabase as any).rpc("team_invite_info", { _token: token }) : { data: { status: "invalid" }, error: null },
      ]);
      if (!current) return;
      setSignedInAs(auth.session?.user.email ?? null);
      setInvite(info.error ? { status: "offline" } : info.data);
    })();
    return () => { current = false; };
  }, [token]);

  /** Signed in as the right person: use up the link and open the panel. */
  const accept = async () => {
    const { error: failed } = await (supabase as any).rpc("team_accept_invite", { _token: token });
    if (failed) throw failed;
    await navigate({ to: "/admin", replace: true });
  };

  const guard = async (work: () => Promise<void>) => {
    setBusy(true); setError(null);
    try { await work(); }
    catch (e: any) { setError(e?.message || "Something went wrong. Please try again."); }
    finally { setBusy(false); }
  };

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (invite?.status !== "ok") return;
    const fd = new FormData(e.currentTarget);
    const { email, name } = invite;
    const password = String(fd.get("password"));
    void guard(async () => {
      if (!hasAccount) {
        if (password !== fd.get("again")) throw new Error("The two passwords are not the same.");
        const { data, error: failed } = await supabase.auth.signUp({ email, password, options: { data: { name } } });
        // Someone who already has a login here signs in with it instead.
        if (failed?.code === "user_already_exists" || /already registered/i.test(failed?.message ?? "") || (data.user && data.user.identities?.length === 0)) {
          setHasAccount(true);
          return;
        }
        if (failed) throw failed;
        if (!data.session) { setConfirmEmail(true); return; }
      } else {
        const { error: failed } = await supabase.auth.signInWithPassword({ email, password });
        if (failed) throw failed;
      }
      setSignedInAs(email);
      await accept();
    });
  };

  return (
    <div className="min-h-screen bg-background text-foreground grid place-items-center px-4 py-10">
      <div className="w-full max-w-md border border-border bg-surface p-8">
        <img src={logo} alt="Mill's Modern Social" className="h-14 mx-auto mb-6" />
        {!invite ? <Loader2 className="size-8 mx-auto animate-spin text-accent" /> : invite.status !== "ok" ? (
          <Message
            title={invite.status === "offline" ? "Couldn't connect" : invite.status === "expired" ? "This invitation has expired" : "This link doesn't work"}
            text={invite.status === "offline" ? "Please check your internet connection and reload this page."
              : invite.status === "expired" ? "Invitations work for 7 days. Ask the person who invited you for a new one."
              : "It may have been used already, or replaced by a newer invitation. Use the link in your latest email, or ask for a new one."}
          >
            {invite.status === "invalid" && signedInAs && <a href="/admin" className={`${button} mt-6 block`}>Open the admin panel</a>}
          </Message>
        ) : confirmEmail ? (
          <Message title="Check your email" text={`We sent a message to ${invite.email}. Confirm your address there, then open your invitation link again.`} />
        ) : (
          <>
            <h1 className="font-display text-3xl uppercase text-center">Welcome, {invite.name}</h1>
            <p className="mt-2 mb-6 text-center text-sm text-muted-foreground">You are invited to the {BUSINESS.name} team.</p>
            {invite.teams.length > 0 && (
              <ul className="mb-6 divide-y divide-border/60 border border-border text-sm">
                {invite.teams.map((t) => <li key={t.name} className="flex justify-between gap-4 px-4 py-2.5"><span>{t.name}</span><span className="text-accent">{t.role}</span></li>)}
              </ul>
            )}
            {signedInAs && signedInAs.toLowerCase() !== invite.email ? (
              <div className="space-y-4 text-sm">
                <p>You are signed in as <strong className="break-all">{signedInAs}</strong>, but this invitation is for <strong className="break-all">{invite.email}</strong>.</p>
                <button disabled={busy} className={button} onClick={() => guard(async () => { await supabase.auth.signOut({ scope: "local" }); setSignedInAs(null); })}>Sign out and continue</button>
              </div>
            ) : signedInAs ? (
              <button disabled={busy} className={button} onClick={() => guard(accept)}>{busy ? "Joining…" : "Join the team"}</button>
            ) : (
              <form onSubmit={submit} className="space-y-4">
                <Input label="Email" name="email" type="email" value={invite.email} readOnly autoComplete="username" />
                {hasAccount && <p className="text-sm text-muted-foreground">You already have a login with this email. Enter its password to join.</p>}
                <Input key={hasAccount ? "current" : "new"} label={hasAccount ? "Password" : `Choose a password (at least ${MIN_PASSWORD} characters)`} name="password" type="password" required
                  minLength={hasAccount ? undefined : MIN_PASSWORD} autoComplete={hasAccount ? "current-password" : "new-password"} />
                {!hasAccount && <Input label="Password again" name="again" type="password" required autoComplete="new-password" />}
                <button disabled={busy} className={button}>{busy ? "Joining…" : "Join the team"}</button>
              </form>
            )}
            {error && <p role="alert" className="mt-4 text-sm text-red-400">{error}</p>}
          </>
        )}
      </div>
    </div>
  );
}

function Message({ title, text, children }: { title: string; text: string; children?: React.ReactNode }) {
  return (
    <div className="text-center">
      <h1 className="font-display text-2xl uppercase">{title}</h1>
      <p className="mt-2 text-sm text-muted-foreground break-words">{text}</p>
      {children}
    </div>
  );
}

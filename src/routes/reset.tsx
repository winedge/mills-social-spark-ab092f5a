import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Input } from "@/components/admin-ui";
import { problem } from "@/lib/problem";
import { MIN_PASSWORD, sendPasswordLink } from "@/lib/password";
import logo from "@/assets/mills-logo.png";

export const Route = createFileRoute("/reset")({
  head: () => ({
    meta: [
      { title: "Password | Mill's Modern Social" },
      { name: "description", content: "Choose a new password for the admin panel." },
      { name: "robots", content: "noindex, nofollow" },
      { name: "referrer", content: "no-referrer" },
    ],
  }),
  component: ResetPage,
});

const button = "block w-full bg-accent text-primary-foreground py-3 text-center font-bold uppercase tracking-widest text-sm hover:brightness-110 disabled:opacity-60";

/** Forgot password: asks for the email. Signed in, or arriving with the emailed link: asks for the new password. */
function ResetPage() {
  const [email, setEmail] = useState<string | null | undefined>(undefined); // who is signed in; undefined until known
  const [expired, setExpired] = useState(false);
  const [sentTo, setSentTo] = useState("");
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    // Read the address first: the sign-in below takes the emailed key out of it.
    const failedLink = /[#&]error(_code)?=/.test(window.location.hash);
    const { data: sub } = supabase.auth.onAuthStateChange((_e, session) => setEmail(session?.user.email ?? null));
    supabase.auth.getSession().then(({ data }) => { setExpired(failedLink); setEmail(data.session?.user.email ?? null); });
    return () => sub.subscription.unsubscribe();
  }, []);

  const submit = (work: (fd: FormData) => Promise<void>) => async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    setBusy(true); setError("");
    try { await work(fd); } catch (err) { setError(problem(err)); } finally { setBusy(false); }
  };
  const ask = submit(async (fd) => {
    const to = String(fd.get("email")).trim();
    await sendPasswordLink(to);
    setSentTo(to);
  });
  const change = submit(async (fd) => {
    const password = String(fd.get("password"));
    if (password !== fd.get("again")) throw new Error("The two passwords are not the same.");
    const { error: failed } = await supabase.auth.updateUser({ password });
    if (failed) throw failed;
    setDone(true);
  });

  return (
    <div className="min-h-screen bg-background text-foreground grid place-items-center px-4 py-10">
      <div className="w-full max-w-md border border-border bg-surface p-8">
        <img src={logo} alt="Mill's Modern Social" className="h-14 mx-auto mb-6" />
        {email === undefined ? <Loader2 className="size-8 mx-auto animate-spin text-accent" /> : done ? (
          <Text title="Password changed" text="Use the new password from now on.">
            <Link to="/admin" className={`${button} mt-6`}>Open the admin panel</Link>
          </Text>
        ) : email && !expired ? (
          <form onSubmit={change} className="space-y-4">
            <Text title="New password" text="Choose the password you want to sign in with." />
            <Input label="Email" name="email" type="email" value={email} readOnly autoComplete="username" />
            <Input name="password" type="password" label={`New password (at least ${MIN_PASSWORD} characters)`} required minLength={MIN_PASSWORD} autoComplete="new-password" />
            <Input name="again" type="password" label="New password again" required autoComplete="new-password" />
            <button disabled={busy} className={button}>{busy ? "Saving…" : "Save password"}</button>
          </form>
        ) : sentTo ? (
          <Text title="Check your email" text={`If ${sentTo} has a login here, a link to choose a new password is on its way. It can take a few minutes. Please look in the spam folder too.`} />
        ) : (
          <form onSubmit={ask} className="space-y-4">
            <Text title={expired ? "This link has expired" : "Forgot password"} text={expired ? "Links work once and for a short time. Enter your email to get a new one." : "Enter the email you sign in with. We send you a link to choose a new password."} />
            <Input name="email" type="email" label="Email" required autoComplete="email" />
            <button disabled={busy} className={button}>{busy ? "Sending…" : "Send link"}</button>
          </form>
        )}
        {error && <p role="alert" className="mt-4 text-sm text-red-400">{error}</p>}
        {!done && <p className="mt-6 text-center"><Link to="/admin" className="text-sm text-muted-foreground underline hover:text-accent">Back to the admin panel</Link></p>}
      </div>
    </div>
  );
}

function Text({ title, text, children }: { title: string; text: string; children?: React.ReactNode }) {
  return (
    <div className="text-center">
      <h1 className="font-display text-3xl uppercase">{title}</h1>
      <p className="mt-2 text-sm text-muted-foreground break-words">{text}</p>
      {children}
    </div>
  );
}

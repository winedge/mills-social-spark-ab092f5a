import { useEffect, useState, type FormEvent } from "react";
import { CallLink } from "@/components/call-link";
import { checkWifiAccess } from "@/lib/wifi-access.functions";
import { getGuestPortalStatus, signInGuestWifi } from "@/lib/unifi-guest.functions";
import { useServerFn } from "@tanstack/react-start";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowUpRight, Check, Info, Mail, ShieldCheck } from "lucide-react";
const millsLogo = { url: "/mills-logo.webp" };
import venuePhoto from "@/assets/hero-bar.jpg";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { useWifiSettings } from "@/lib/wifi-settings";

export const Route = createFileRoute("/wifi")({
  head: () => ({
    meta: [
      { title: "Guest Wi-Fi | Mill's Modern Social" },
      {
        name: "description",
        content: "Guest Wi-Fi sign-in and privacy information for Mill's Modern Social in Tempe, Arizona.",
      },
      { property: "og:title", content: "Guest Wi-Fi | Mill's Modern Social" },
      {
        property: "og:description",
        content: "Connect at Mill's Modern Social in Tempe and review guest Wi-Fi privacy information.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "referrer", content: "no-referrer" },
    ],
  }),
  component: GuestWifiPage,
});

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

function GuestWifiPage() {
  const signIn = useServerFn(signInGuestWifi);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [connected, setConnected] = useState(false);
  const [device, setDevice] = useState({ mac: "", ap: "" });
  const [message, setMessage] = useState("");
  const [privacyOpen, setPrivacyOpen] = useState(false);
  const [statusChecked, setStatusChecked] = useState(false);
  const settings = useWifiSettings();
  const [onNetwork, setOnNetwork] = useState<boolean | null>(null);
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setDevice({ mac: params.get("id") ?? "", ap: params.get("ap") ?? "" });
    // Device identifiers must not remain in browser history or referrer URLs.
    window.history.replaceState(null, "", window.location.pathname);
    checkWifiAccess().then((r) => setOnNetwork(r.active && r.allowed)).catch(() => setOnNetwork(false));
    getGuestPortalStatus().then((s) => setReady(s.ready)).catch(() => setReady(false)).finally(() => setStatusChecked(true));
  }, []);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (onNetwork === false) {
      setMessage("Please connect to the Mill's guest Wi-Fi network first, then try again.");
      return;
    }
    if (!ready || !device.mac || !device.ap) { setMessage("Join the restaurant guest Wi-Fi and open the sign-in page shown by your device. Your details were not saved."); return; }
    const form = event.currentTarget;
    const values = new FormData(form);
    setBusy(true); setMessage("");
    try {
      await signIn({ data: { firstName: String(values.get("firstName") ?? "").trim(), lastName: String(values.get("lastName") ?? "").trim(), email: String(values.get("email") ?? "").trim(), marketingConsent: values.get("marketingConsent") === "on", phone: String(values.get("phone") ?? "").trim(), smsConsent: values.get("smsConsent") === "on", ...(values.get("birthMonth") && values.get("birthDay") ? { birthMonth: Number(values.get("birthMonth")), birthDay: Number(values.get("birthDay")) } : {}), ...device } });
      setConnected(true); form.reset(); setMessage("You’re connected. Enjoy your time at Mill's!");
    } catch (error) { setMessage(error instanceof Error ? error.message : "Could not confirm internet access. Please ask a Mill's team member."); }
    finally { setBusy(false); }
  };

  return (
    <main className="min-h-svh bg-background text-foreground lg:grid lg:grid-cols-[minmax(0,1fr)_35rem]">
      <section className="relative isolate flex min-h-[230px] items-center justify-center overflow-hidden text-center px-6 pb-7 pt-20 sm:px-10 lg:min-h-svh lg:px-14 lg:pb-14 lg:pt-24">
        <img
          src={venuePhoto}
          alt="Inside Mill's Modern Social"
          className="absolute inset-0 -z-20 h-full w-full object-cover object-center"
        />
        <div className="absolute inset-0 -z-10 bg-gradient-to-t from-background via-background/65 to-background/25 lg:bg-gradient-to-r lg:from-background/80 lg:via-background/30 lg:to-background/20" />
        <nav aria-label="Mills website" className="absolute inset-x-0 top-0 flex justify-center gap-2 p-4">
          {([["/", "Home"], ["/menu", "Menu"], ["/events", "Events"], ["/contact", "Contact"]] as const).map(([to, label]) => (
            <Link key={to} to={to} className="rounded-full border border-border bg-background/70 px-4 py-2 text-xs font-semibold uppercase tracking-wider text-foreground backdrop-blur hover:border-accent hover:text-accent">{label}</Link>
          ))}
        </nav>
        <div className="mx-auto flex w-full max-w-2xl flex-col items-center animate-slide-up">
          <img src={millsLogo.url} alt="Mill's Modern Social" className="mb-8 h-auto w-52 object-contain sm:w-60 lg:mb-16" />
          <p className="mb-3 font-mono text-xs uppercase text-accent">83 E Broadway Rd · Tempe, AZ · <CallLink className="whitespace-nowrap underline underline-offset-4" /></p>
          <h1 className="@container mx-auto w-full max-w-2xl font-wifi-display font-semibold uppercase leading-[1.1]">
            <span className="block whitespace-nowrap text-[28px] @min-[340px]:text-4xl @min-[460px]:text-5xl @min-[560px]:text-6xl">Good times.</span>
            <span className="block whitespace-nowrap text-[28px] @min-[340px]:text-4xl @min-[460px]:text-5xl @min-[560px]:text-6xl">Great connection.</span>
          </h1>
          <p className="mx-auto mt-4 hidden max-w-lg text-sm text-foreground/80 sm:block lg:text-base">
            Join us for the game, stay for the company, and get online while you’re here.
          </p>
        </div>
      </section>

      <section className="flex min-h-[calc(100svh-230px)] items-center justify-center px-6 pb-9 pt-[max(2.25rem,calc(env(safe-area-inset-top)_+_1.5rem))] sm:px-10 lg:min-h-svh lg:px-12 lg:py-12">
        <div className="w-full max-w-md animate-slide-up">
          <h2 className="font-display text-4xl uppercase leading-none sm:text-5xl">Connect to Wi-Fi</h2>
          <p className="mt-3 text-sm leading-6 text-muted-foreground">
            {settings.welcomeText}
          </p>

          {statusChecked && !ready && (
            <div className="mt-6 flex gap-3 border border-border bg-surface/70 p-4 text-sm leading-5 text-muted-foreground" role="status">
              <Info className="mt-0.5 size-4 shrink-0 text-accent" aria-hidden="true" />
              <p>Guest Wi-Fi sign-in is being set up. Please ask a team member for help connecting.</p>
            </div>
          )}

          {ready && onNetwork === false && (
            <div className="mt-6 flex gap-3 border border-border bg-surface/70 p-4 text-sm leading-5 text-muted-foreground" role="status">
              <Info className="mt-0.5 size-4 shrink-0 text-accent" aria-hidden="true" />
              <p>Join the network “{settings.networkName}” on your device, then reopen this page.</p>
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-5">
            <div className="grid grid-cols-2 gap-3">
              <label className="block space-y-2">
                <span className="text-sm font-semibold">First name</span>
                <input name="firstName" autoComplete="given-name" maxLength={60} required placeholder="First name" className="h-12 w-full rounded-md border border-input bg-background px-4 text-base text-foreground outline-none transition focus-visible:ring-2 focus-visible:ring-ring" />
              </label>
              <label className="block space-y-2">
                <span className="text-sm font-semibold">Last name</span>
                <input name="lastName" autoComplete="family-name" maxLength={60} required placeholder="Last name" className="h-12 w-full rounded-md border border-input bg-background px-4 text-base text-foreground outline-none transition focus-visible:ring-2 focus-visible:ring-ring" />
              </label>
            </div>
            <label className="block space-y-2">
              <span className="text-sm font-semibold">Email address</span>
              <input
                type="email"
                name="email"
                autoComplete="email"
                maxLength={254}
                required
                placeholder="you@example.com"
                className="h-12 w-full rounded-md border border-input bg-background px-4 text-base text-foreground outline-none transition focus-visible:ring-2 focus-visible:ring-ring"
                aria-describedby="wifi-email-help"
              />
              <span id="wifi-email-help" className="block text-xs leading-5 text-muted-foreground">
                We'll only send offers if you opt in below. See our{" "}
                <button type="button" onClick={() => setPrivacyOpen(true)} className="font-semibold text-accent underline underline-offset-2">Privacy Policy</button>.
              </span>
            </label>

            <label className="block space-y-2">
              <span className="text-sm font-semibold">Mobile number <span className="font-normal text-muted-foreground">(optional)</span></span>
              <input type="tel" name="phone" autoComplete="tel" inputMode="tel" maxLength={20} pattern="\+?[0-9 ()\-]{7,20}" placeholder="Your mobile number" className="h-12 w-full rounded-md border border-input bg-background px-4 text-base text-foreground outline-none transition focus-visible:ring-2 focus-visible:ring-ring" />
            </label>

            <fieldset className="space-y-2">
              <legend className="text-sm font-semibold">Birthday <span className="font-normal text-muted-foreground">(optional, for a birthday treat)</span></legend>
              <div className="grid grid-cols-[minmax(0,2fr)_minmax(0,1fr)] gap-3">
                <select name="birthMonth" aria-label="Birthday month" defaultValue="" className="h-12 w-full rounded-md border border-input bg-background px-4 text-base text-foreground outline-none transition focus-visible:ring-2 focus-visible:ring-ring">
                  <option value="">Month</option>
                  {MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
                </select>
                <select name="birthDay" aria-label="Birthday day" defaultValue="" className="h-12 w-full rounded-md border border-input bg-background px-4 text-base text-foreground outline-none transition focus-visible:ring-2 focus-visible:ring-ring">
                  <option value="">Day</option>
                  {Array.from({ length: 31 }, (_, i) => <option key={i} value={i + 1}>{i + 1}</option>)}
                </select>
              </div>
            </fieldset>

            <div className="space-y-3">
              <label className="flex cursor-pointer items-start gap-2 text-xs leading-[1.5] text-foreground">
                <input type="checkbox" name="marketingConsent" className="mt-0.5 size-3.5 shrink-0 accent-accent" />
                <span>Send me Mill's Modern Social offers, events &amp; specials. Unsubscribe anytime.</span>
              </label>
              <label className="flex cursor-pointer items-start gap-2 text-xs leading-[1.5] text-foreground">
                <input type="checkbox" name="smsConsent" className="mt-0.5 size-3.5 shrink-0 accent-accent" />
                <span>I agree to receive recurring marketing texts from Mill's Modern Social. Msg &amp; data rates may apply. Reply STOP to opt out.</span>
              </label>
            </div>
            <p className="text-xs leading-5 text-muted-foreground">Wi-Fi is free whether you tick these boxes or not.</p>

            <Button type="submit" size="lg" disabled={onNetwork !== true || !ready || !device.mac || !device.ap || busy || connected} className="h-12 w-full rounded-md bg-accent font-bold text-accent-foreground hover:bg-accent/90">
              {connected ? "Connected" : busy ? "Connecting…" : "Connect to Wi-Fi"}
              <ArrowUpRight aria-hidden="true" />
            </Button>
            {message && (
              <p className="border border-border bg-surface p-3 text-sm leading-5 text-foreground" role="alert">
                {message}
              </p>
            )}
          </form>

          <Dialog open={privacyOpen} onOpenChange={setPrivacyOpen}>
            <DialogTrigger className="group mt-7 flex w-full cursor-pointer items-center gap-2 border-t border-border pt-5 text-left text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
              <ShieldCheck className="size-4 text-accent" aria-hidden="true" />
              Your privacy
              <span className="ml-auto text-xs text-muted-foreground">View details</span>
            </DialogTrigger>
            <DialogContent className="max-h-[85svh] w-[calc(100%-2rem)] max-w-xl overflow-y-auto rounded-lg border-border bg-background p-6 sm:p-7">
              <DialogHeader className="text-left">
                <DialogTitle className="flex items-center gap-2 font-display text-2xl uppercase leading-none">
                  <ShieldCheck className="size-5 shrink-0 text-accent" aria-hidden="true" />
                  Your privacy
                </DialogTitle>
                <DialogDescription className="text-xs leading-5">
                  How Mill’s Modern Social handles guest Wi-Fi sign-in information.
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-3 text-xs leading-5 text-muted-foreground">
              <p>Mill’s Modern Social, 83 E Broadway Rd, Tempe, AZ 85282, runs this sign-in page. Wi-Fi equipment is Ubiquiti UniFi; Spectrum supplies internet. Wi-Fi is free and never depends on marketing choices.</p>
              <p><strong className="text-foreground">What we collect:</strong> first and last name and email (required); mobile number and birthday month and day (optional, no year); whether you opted in to marketing emails and texts, the exact consent wording shown and the time you agreed; device and access point identifiers and your public internet address to confirm you are on the venue network. No precise location, analytics or advertising trackers.</p>
              <p><strong className="text-foreground">Why:</strong> to provide and secure guest Wi-Fi and keep a guest list. Offers, events and specials are emailed only if you tick the email box, and marketing texts are sent only if you tick the text box. Your birthday is used only to send a birthday offer if you opted in. Consent is never required for access.</p>
              <p><strong className="text-foreground">How to unsubscribe:</strong> use the unsubscribe link in any email, reply STOP to any text, or email us at the address below and we will remove you. Msg and data rates may apply to texts.</p>
              <p><strong className="text-foreground">Who sees it:</strong> Mills staff with admin access, our website host, and any email or text service we use to send messages you opted in to. Ubiquiti receives device identifiers only, never your name or contact details. We do not sell your information.</p>
              <p><strong className="text-foreground">How long:</strong> kept until you ask us to delete it. Unsubscribing stops marketing; your consent record is kept as proof of your choice. Hosting and UniFi may keep separate connection logs.</p>
              <p><strong className="text-foreground">Your rights:</strong> where applicable, access, correction, deletion, restriction, objection and portability, and a complaint to your data protection authority.</p>
              <a
                href={`mailto:${settings.privacyEmail}?subject=Guest%20Wi-Fi%20privacy%20question`}
                className="inline-flex min-h-8 items-center gap-1 font-semibold text-accent underline-offset-4 hover:underline"
              >
                <Mail className="size-3.5" aria-hidden="true" />
                Privacy questions: {settings.privacyEmail}
                <ArrowUpRight className="size-3.5" aria-hidden="true" />
              </a>
              </div>
            </DialogContent>
          </Dialog>

          <p className="mt-7 flex items-center gap-2 text-xs text-muted-foreground">
            <Check className="size-3.5 text-accent" aria-hidden="true" />
            Free guest access · Network “{settings.networkName}”
          </p>
        </div>
      </section>
    </main>
  );
}
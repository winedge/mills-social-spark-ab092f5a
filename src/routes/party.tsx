import { useEffect, useMemo, useRef, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Beer, Briefcase, Cake, GraduationCap, Handshake, Sparkles } from "lucide-react";
import { CorporateEvents } from "@/components/corporate-events";
import LightRays from "@/components/LightRays";
import { QuoteForm } from "@/components/quote-form";
import { ShortsShowcase } from "@/components/shorts-showcase";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import concertImg from "@/assets/party-concert.jpg";
import { BUSINESS, WEEKLY_EVENTS } from "@/lib/business-info";
import { usePartySpaces } from "@/lib/content";
import { mergeSpaces, PARTY_FAQS, spaceOption, type PartySpace } from "@/lib/party";
import { pageHead } from "@/lib/seo";
import { PARTY_SHORTS } from "@/lib/shorts";

export const Route = createFileRoute("/party")({
  head: () =>
    pageHead(
      "/party",
      "Corporate Events & Private Parties in Tempe | Mill's Modern Social",
      "Host team dinners, happy hours, team building and holiday parties in Tempe. Private spaces, food packages, big screens and games. Request a quote.",
    ),
  component: PartyPage,
});

const TICKER = [
  ...[WEEKLY_EVENTS.liveMusic, WEEKLY_EVENTS.djNights, WEEKLY_EVENTS.noCover]
    .filter((e) => e.confirmed)
    .map((e) => e.label.toUpperCase()),
  "PRIVATE BOOKINGS 7 DAYS A WEEK",
  "SPACES FROM 60 TO 500+ GUESTS",
  "FULL STAGE + PA SYSTEM",
  "POOL, DARTS AND ARCADE",
  "TEMPE, AZ",
];

const PRIVATE_PARTIES = [
  { icon: Cake, title: "Birthday", desc: "Candles, cake, and a room full of your people - we handle the rest." },
  { icon: Briefcase, title: "Corporate", desc: "Team offsites, launches, and holiday parties with food, drinks, and AV ready.", href: "#corporate" },
  { icon: Sparkles, title: "Quinceañera", desc: "Dinner, dancing, and a grand entrance - choreographed down to the last detail." },
  { icon: GraduationCap, title: "Graduation", desc: "Caps off, drinks up - celebrate the degree with the whole crew." },
  { icon: Handshake, title: "Frat & Sorority", desc: "Formals, bid nights, and philanthropy events with room for the whole chapter." },
  { icon: Beer, title: "Bachelor Party", desc: "Last ride before the ring - tables, stages, and late nights sorted." },
];

function PartyPage() {
  const rows = usePartySpaces();
  const spaces = useMemo(() => mergeSpaces(rows), [rows]);
  const [space, setSpace] = useState("Not sure yet");
  const formRef = useRef<HTMLElement>(null);

  const requestQuote = (picked?: PartySpace) => {
    if (picked) setSpace(spaceOption(picked));
    // Next frame, once the closed room dialog has given scrolling back to the page.
    requestAnimationFrame(() => formRef.current?.scrollIntoView({ block: "start" }));
  };

  return (
    <div className="bg-background text-foreground font-body min-h-screen">
      <SiteHeader />

      {/* Hero - concert vibe with LightRays */}
      <section className="relative min-h-[85vh] flex items-center border-b border-border overflow-hidden bg-background">
        {/* Concert photo backdrop */}
        <div className="absolute inset-0">
          <img
            src={concertImg}
            alt="Live concert at Mill's Modern Social"
            className="w-full h-full object-cover opacity-60"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-background/70 via-background/40 to-background" />
        </div>

        {/* Animated light rays */}
        <div className="absolute inset-0">
          <LightRays
            raysOrigin="top-center"
            raysColor="#38bdf8"
            raysSpeed={1.4}
            lightSpread={0.9}
            rayLength={1.4}
            followMouse={true}
            mouseInfluence={0.15}
            noiseAmount={0.08}
            distortion={0.05}
            pulsating
          />
        </div>

        <div className="relative max-w-7xl mx-auto px-6 py-24 w-full">
          <div className="inline-flex items-center gap-2 border border-accent/50 bg-background/40 backdrop-blur px-3 py-1.5 mb-6">
            <span className="size-2 rounded-full bg-accent animate-pulse" />
            <span className="font-mono text-accent text-[10px] tracking-[0.3em]">STAGE · LIGHTS · PARTY</span>
          </div>
          <h1 className="font-display text-6xl md:text-8xl lg:text-9xl uppercase leading-[0.85] mb-6 text-balance drop-shadow-2xl">
            Day or night,<br />
            <span className="text-accent italic">it's yours.</span>
          </h1>
          <p className="text-foreground/80 max-w-2xl text-pretty text-lg md:text-xl mb-8">
            Brunch birthdays at 11, quinceañeras after dinner, buyouts at midnight.
            Whatever the occasion and whatever the hour - Mill's is where Tempe celebrates.
          </p>
          <div className="grid grid-cols-2 gap-3 sm:flex">
            <a href="#corporate" className="px-3 sm:px-8 h-12 inline-flex items-center justify-center whitespace-nowrap bg-accent text-primary-foreground font-bold uppercase tracking-wide sm:tracking-widest text-xs sm:text-sm hover:brightness-110 transition">
              Corporate Events
            </a>
            <a href="#private" className="px-3 sm:px-8 h-12 inline-flex items-center justify-center whitespace-nowrap border border-foreground/40 bg-background/40 font-bold uppercase tracking-wide sm:tracking-widest text-xs sm:text-sm hover:border-accent hover:text-accent transition-colors">
              Private Parties
            </a>
          </div>
        </div>
      </section>

      <CorporateEvents spaces={spaces} onRequest={requestQuote} />

      {/* Ticker */}
      <div className="border-b border-border bg-accent text-primary-foreground overflow-hidden">
        <div className="flex w-max whitespace-nowrap animate-[marquee_35s_linear_infinite] py-3">
          {[0, 1].map((copy) => (
            <div key={copy} aria-hidden={copy === 1} className="flex items-center gap-8 pr-8 font-mono text-xs tracking-[0.25em]">
              {[...TICKER, ...TICKER].map((t, i) => <span key={i}>★ {t}</span>)}
            </div>
          ))}
        </div>
      </div>

      {/* Private parties */}
      <section id="private" className="scroll-mt-24 py-16 md:py-24 px-6 border-b border-border">
        <div className="max-w-7xl mx-auto">
          <h2 className="font-display text-5xl md:text-6xl uppercase">
            Private <span className="text-accent italic">parties</span>
          </h2>
          <p className="mt-4 mb-10 max-w-2xl text-lg text-foreground/80">
            The same rooms, food and games are yours for birthdays, graduations and everything in between.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {PRIVATE_PARTIES.map((c) => (
              <div key={c.title} className="relative border border-border bg-surface/40 p-7 hover:border-accent transition-colors">
                <c.icon className="size-7 text-accent mb-5" />
                <h3 className="font-display text-3xl uppercase mb-2">{c.title}</h3>
                <p className="text-muted-foreground text-pretty">{c.desc}</p>
                {c.href && (
                  <a href={c.href} className="mt-4 inline-block text-sm font-semibold text-accent underline underline-offset-4 after:absolute after:inset-0">
                    See corporate events
                  </a>
                )}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Quote form */}
      <section id="quote" ref={formRef} className="scroll-mt-24 py-16 md:py-24 px-6">
        <div className="max-w-5xl mx-auto">
          <h2 className="font-display text-5xl md:text-6xl uppercase">
            Request a <span className="text-accent italic">quote</span>
          </h2>
          <p className="mt-4 mb-10 max-w-2xl text-lg text-foreground/80">
            Tell us about your event, or call us at{" "}
            <a href={`tel:${BUSINESS.phoneTel}`} className="text-accent underline underline-offset-4">{BUSINESS.phone}</a>.
          </p>
          <QuoteForm spaces={spaces} space={space} onSpaceChange={setSpace} />
        </div>
      </section>

      {PARTY_FAQS.length > 0 && (
        <section className="px-6 pb-16 md:pb-24">
          <div className="max-w-5xl mx-auto">
            <h2 className="font-display text-4xl md:text-5xl uppercase mb-6">Common questions</h2>
            <div className="divide-y divide-border border-y border-border">
              {PARTY_FAQS.map((f) => (
                <details key={f.q} className="py-5">
                  <summary className="cursor-pointer text-lg font-semibold">{f.q}</summary>
                  <p className="mt-3 text-muted-foreground">{f.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>
      )}

      <ShortsShowcase
        eyebrow="The social edit / 02"
        title="Made for your moments"
        blurb="Big nights. Small details. Good company."
        shorts={PARTY_SHORTS}
        tapToPlay
      />

      <p className="px-6 pb-16 text-center text-muted-foreground">
        Looking for shows and ticketed nights? <Link to="/events" className="text-accent underline underline-offset-4">See upcoming events</Link>
      </p>

      <PhoneQuoteButton formRef={formRef} onClick={() => requestQuote()} />
      <SiteFooter />
    </div>
  );
}

/** Phones only: stays on screen above the bottom menu, and steps aside while the form is in view. */
function PhoneQuoteButton({ formRef, onClick }: { formRef: React.RefObject<HTMLElement | null>; onClick: () => void }) {
  const [formVisible, setFormVisible] = useState(false);
  useEffect(() => {
    if (!formRef.current) return;
    const io = new IntersectionObserver(([e]) => setFormVisible(e.isIntersecting), { rootMargin: "0px 0px -30% 0px" });
    io.observe(formRef.current);
    return () => io.disconnect();
  }, [formRef]);
  if (formVisible) return null;
  return (
    <button
      type="button"
      onClick={onClick}
      className="md:hidden fixed right-4 bottom-[calc(max(12px,env(safe-area-inset-bottom))+84px)] z-[65] h-12 bg-accent px-5 text-sm font-bold uppercase tracking-wider text-primary-foreground shadow-xl"
    >
      Request a quote
    </button>
  );
}

import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Target, Dices, Gamepad2, CircleDot, Clock, Users } from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { InquiryForm } from "@/components/inquiry-form";
import { VenuePhoto } from "@/components/venue-photo";
import { isOpenAt, WEEKLY_EVENTS } from "@/lib/business-info";
import { SiteFooter } from "@/components/site-footer";
import { BeerPong } from "@/components/beer-pong";
import { useFeatureFlag } from "@/lib/content";

import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/play")({
  head: () =>
    pageHead(
      "/play",
      "Pool, Darts & Arcade in Tempe, AZ | Mill's Modern Social",
      "Play pool, darts and arcade games near ASU in Tempe, with food and drinks. Walk in or reserve for your group.",
    ),
  component: PlayPage,
});

function PlayPage() {
  const { enabled: beerPongOn, loading: flagLoading } = useFeatureFlag("beer_pong");
  return (
    <div className="bg-background text-foreground font-body min-h-screen overflow-hidden">
      <SiteHeader />

      <PlayHero />
      <PoolSection />
      <DartsSection />
      <FreeGamesSection />
      <ArcadeSection />
      {!flagLoading && beerPongOn && <BeerPong />}
      <HouseRules />
      <InquiryForm
        kind="play"
        title="Book the game floor"
        blurb="Pool tables, darts or the whole arcade - tell us what you'd like and when."
        dateLabel="Preferred date"
        guestsLabel="Players"
        subjectPlaceholder="Pool table for 6 / arcade takeover"
        messagePlaceholder="What do you want to play, and when?"
      />

      <SiteFooter />
    </div>
  );
}

/* ---------- HERO ---------- */
function PlayHero() {
  const zones = [
    { href: "#pool", label: "Pool", icon: CircleDot },
    { href: "#darts", label: "Darts", icon: Target },
    { href: "#games", label: "Free Games", icon: Dices },
    { href: "#arcade", label: "Arcade", icon: Gamepad2 },
  ];

  return (
    <section className="relative min-h-[75vh] md:min-h-[80vh] flex items-end border-b border-border overflow-hidden">
      {/* Background image */}
      <VenuePhoto
        name="pool-hall"
        alt="Guests playing on the pool tables at Mill's Modern Social"
        sizes="100vw"
        eager
        className="absolute inset-0 w-full h-full object-cover"
      />

      {/* Overlay */}
      <div className="absolute inset-0 bg-gradient-to-t from-background via-background/60 to-transparent" />

      <div className="relative z-10 w-full max-w-7xl mx-auto px-6 py-16 md:py-24">
        <div className="max-w-3xl">
          <div className="inline-flex items-center gap-2 bg-accent/10 border border-accent/40 px-3 py-1.5 mb-5">
            <GameFloorStatus />
          </div>

          <h1 className="font-display text-5xl md:text-7xl lg:text-8xl uppercase leading-[0.9] mb-5 text-balance">
            Pool, darts <span className="text-accent">& arcade</span>
          </h1>
          <p className="text-foreground/70 max-w-xl text-pretty text-base md:text-lg mb-8">
            Fourteen pool tables, darts, retro arcade games and free giant games under one
            roof, with food and drinks. Walk in or reserve for your group.
          </p>

          <div className="flex flex-wrap items-center gap-4 mb-10">
            <Link
              to="/party"
              className="inline-flex items-center justify-center px-8 py-3.5 bg-accent text-primary-foreground font-bold uppercase tracking-widest text-xs hover:scale-105 transition-transform"
            >
              Book the Game Floor
            </Link>
            <a
              href="#pool"
              className="inline-flex items-center justify-center px-8 py-3.5 border border-border bg-background/60 hover:border-accent hover:text-accent font-mono uppercase tracking-widest text-xs transition-colors"
            >
              Explore Zones
            </a>
          </div>

          {/* Zone jump chips */}
          <div className="flex flex-wrap gap-2">
            {zones.map((z) => {
              const I = z.icon;
              return (
                <a
                  key={z.href}
                  href={z.href}
                  className="group inline-flex items-center gap-2 px-3 py-2 bg-surface/70 border border-border hover:border-accent hover:bg-accent/10 transition-colors"
                >
                  <I className="size-3.5 text-accent" />
                  <span className="font-mono text-[10px] uppercase tracking-widest group-hover:text-accent">
                    {z.label}
                  </span>
                </a>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}

/* ---------- POOL - tournament blue felt, black rails, chalk ---------- */
function PoolSection() {
  const balls = [
    { n: 1, color: "bg-yellow-400", text: "text-black" },
    { n: 8, color: "bg-black", text: "text-white" },
    { n: 9, color: "bg-yellow-400", text: "text-black", stripe: true },
    { n: 15, color: "bg-red-800", text: "text-white", stripe: true },
  ];
  return (
    <section
      id="pool"
      className="relative py-24 md:py-32 px-6 border-b border-border overflow-hidden"
      style={{
        background:
          "radial-gradient(ellipse at 30% 40%, #0e7490 0%, #083344 45%, #020c14 100%)",
      }}
    >
      {/* Felt texture */}
      <div
        className="absolute inset-0 opacity-[0.08] mix-blend-overlay pointer-events-none"
        style={{
          backgroundImage:
            "radial-gradient(circle at 20% 30%, #fff 1px, transparent 1px), radial-gradient(circle at 70% 60%, #fff 1px, transparent 1px)",
          backgroundSize: "40px 40px, 60px 60px",
        }}
      />
      {/* Black rail top and bottom */}
      <div className="absolute top-0 inset-x-0 h-3 bg-gradient-to-b from-[#0a0a0a] to-[#1a1a1a]" />
      <div className="absolute bottom-0 inset-x-0 h-3 bg-gradient-to-t from-[#0a0a0a] to-[#1a1a1a]" />

      <div className="max-w-7xl mx-auto relative grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
        <div>
          <div className="flex items-center gap-3 mb-6">
            <span className="font-mono text-[10px] tracking-[0.3em] text-cyan-300/70">
              ZONE 01 · THE FELT
            </span>
            <div className="flex gap-1.5">
              {balls.map((b) => (
                <div
                  key={b.n}
                  className={`size-6 rounded-full ${b.color} ${b.text} grid place-items-center text-[10px] font-bold shadow-lg relative overflow-hidden`}
                >
                  {b.stripe && (
                    <div className="absolute inset-x-0 top-1/2 -translate-y-1/2 h-2/5 bg-white" />
                  )}
                  <span className="relative z-10 grid place-items-center bg-white text-black rounded-full size-3 text-[8px]">
                    {b.n}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <h2 className="font-display text-6xl md:text-8xl uppercase text-cyan-50 mb-6 leading-[0.9]">
            Rack <span className="text-cyan-300">'em</span> up
          </h2>
          <p className="text-cyan-100/70 text-lg mb-8 text-pretty max-w-lg">
            Fourteen Diamond pool tables. Pool is free until 5PM every day. Walk in, or reserve
            ahead for the crew.
          </p>

          {/* Feature chips styled like a scorecard */}
          <div className="grid grid-cols-2 gap-3 max-w-md">
            {[
              { k: "Tables", v: "14" },
              { k: "Before 5PM", v: "Free" },
              { k: "Sun to Thu, after 5PM", v: "$14/hr per table" },
              { k: "Fri & Sat, after 5PM", v: "$10/hr per person" },
              ...(WEEKLY_EVENTS.nineBall.confirmed ? [{ k: "9-ball night", v: "Wednesdays" }] : []),
            ].map((f) => (
              <div
                key={f.k}
                className="border border-cyan-400/20 bg-cyan-950/40 backdrop-blur-sm px-4 py-3 flex flex-col gap-1"
              >
                <span className="text-xs text-cyan-100/70">
                  {f.k}
                </span>
                <span className="font-display text-lg text-cyan-300">{f.v}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Image framed like a pool table */}
        <div className="relative">
          <div className="relative border-[10px] border-[#1a1a1a] shadow-2xl rounded-sm overflow-hidden">
            <VenuePhoto
              name="pool-table"
              alt="A game on the blue Diamond pool tables at Mill's Modern Social"
              className="w-full h-auto block"
            />
            {/* Corner pockets */}
            <div className="absolute -top-3 -left-3 size-6 bg-black rounded-full border-2 border-[#0a0a0a]" />
            <div className="absolute -top-3 -right-3 size-6 bg-black rounded-full border-2 border-[#0a0a0a]" />
            <div className="absolute -bottom-3 -left-3 size-6 bg-black rounded-full border-2 border-[#0a0a0a]" />
            <div className="absolute -bottom-3 -right-3 size-6 bg-black rounded-full border-2 border-[#0a0a0a]" />
          </div>
          {/* Floating chalk cube */}
          <div className="absolute -top-6 -right-6 size-14 bg-cyan-400 rotate-12 shadow-xl grid place-items-center text-black font-mono text-[9px] uppercase tracking-widest hidden md:grid">
            Chalk
          </div>
        </div>
      </div>
    </section>
  );
}

/* ---------- DARTS - bullseye rings, red/green/cream ---------- */
function DartsSection() {
  return (
    <section
      id="darts"
      className="relative py-24 md:py-32 px-6 border-b border-border overflow-hidden bg-[#f3ead5]"
    >
      {/* Concentric bullseye rings behind everything */}
      <div className="absolute -left-40 top-1/2 -translate-y-1/2 size-[600px] rounded-full border-[40px] border-red-700/10 pointer-events-none" />
      <div className="absolute -left-40 top-1/2 -translate-y-1/2 size-[440px] rounded-full border-[30px] border-green-800/10 pointer-events-none" />
      <div className="absolute -left-40 top-1/2 -translate-y-1/2 size-[280px] rounded-full border-[20px] border-red-700/15 pointer-events-none" />
      <div className="absolute -left-40 top-1/2 -translate-y-1/2 size-[120px] rounded-full bg-red-700/20 pointer-events-none" />

      {/* Brick wall stripe top */}
      <div
        className="absolute top-0 inset-x-0 h-6 opacity-30"
        style={{
          backgroundImage:
            "repeating-linear-gradient(90deg, #7c2d12 0 60px, transparent 60px 64px), repeating-linear-gradient(0deg, transparent 0 20px, #7c2d12 20px 22px)",
        }}
      />

      <div className="max-w-7xl mx-auto relative grid grid-cols-1 lg:grid-cols-[1.1fr_1fr] gap-16 items-center">
        {/* Image with target rings */}
        <div className="relative order-2 lg:order-1">
          <div className="absolute inset-0 -m-6 rounded-full border-2 border-dashed border-red-700/40 pointer-events-none" />
          <div className="relative shadow-2xl">
            <VenuePhoto
              name="darts"
              alt="Electronic dart boards at Mill's Modern Social"
              className="w-full h-auto block"
            />
          </div>
        </div>

        <div className="order-1 lg:order-2 text-red-950">
          <span className="font-mono text-[10px] tracking-[0.3em] text-red-700 block mb-4">
            ZONE 02 · CHECK YOUR AIM
          </span>
          <h2 className="font-display text-6xl md:text-8xl uppercase leading-[0.9] mb-6">
            Aim <span className="text-green-800">small,</span> <br />
            <span className="text-red-700">miss small.</span>
          </h2>
          <p className="text-red-950/80 text-lg text-pretty max-w-lg">
            Several electronic dart boards for a quick game with friends or a team night out.
          </p>
          {WEEKLY_EVENTS.dartLeague.confirmed && (
            <p className="mt-4 text-lg font-semibold text-red-800">{WEEKLY_EVENTS.dartLeague.label}</p>
          )}
        </div>
      </div>
    </section>
  );
}

/* ---------- FREE GAMES ---------- */
function FreeGamesSection() {
  return (
    <section
      id="games"
      className="relative py-24 md:py-32 px-6 border-b border-border overflow-hidden"
      style={{ background: "radial-gradient(ellipse at 70% 30%, #78350f 0%, #431407 60%, #1c0a02 100%)" }}
    >
      <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-[1.2fr_1fr] gap-12 items-center">
        <div>
          <h2 className="font-display text-6xl md:text-8xl uppercase text-amber-50 leading-[0.9] mb-6">
            Free <span className="text-amber-400">games</span>
          </h2>
          <p className="text-amber-100/80 text-lg mb-8 text-pretty max-w-lg">
            Free every day, first come, first served. Grab a drink and jump in.
          </p>
          <ul className="grid sm:grid-cols-2 gap-x-10 border-t border-amber-400/30 max-w-xl">
            {["Bonzini foosball", "Giant Jenga", "Giant Connect 4", "Ping pong"].map((g) => (
              <li key={g} className="border-b border-amber-400/30 py-4 font-display text-3xl uppercase text-amber-50">{g}</li>
            ))}
          </ul>
          {WEEKLY_EVENTS.boardGames.confirmed && (
            <p className="mt-6 font-semibold text-amber-200">{WEEKLY_EVENTS.boardGames.label}</p>
          )}
        </div>
        <VenuePhoto
          name="giant-games"
          alt="Giant Connect 4 and giant Jenga at Mill's Modern Social"
          sizes="(min-width: 1024px) 40vw, 100vw"
          className="w-full max-h-[640px] object-cover object-bottom border-2 border-amber-900/60"
        />
      </div>
    </section>
  );
}

/* ---------- ARCADE ---------- */
function ArcadeSection() {
  return (
    <section id="arcade" className="relative border-b border-border bg-surface">
      <VenuePhoto
        name="arcade"
        alt="Retro arcade cabinets and a prize machine at Mill's Modern Social"
        sizes="100vw"
        className="h-[60vh] min-h-[360px] w-full object-cover"
      />
      <div className="max-w-7xl mx-auto px-6 py-14 md:py-20 md:flex md:items-end md:justify-between md:gap-12">
        <h2 className="font-display text-6xl md:text-8xl uppercase leading-[0.9]">
          The <span className="text-accent">arcade</span>
        </h2>
        <p className="mt-5 md:mt-0 text-muted-foreground text-lg text-pretty max-w-md">
          A selection of retro arcade games.
        </p>
      </div>
    </section>
  );
}

/* Live open/closed badge, using the same hours as the home page. */
function GameFloorStatus() {
  const [open, setOpen] = useState<boolean | null>(null);
  useEffect(() => setOpen(isOpenAt(new Date())), []);
  return (
    <>
      <span className={`size-1.5 rounded-full bg-accent ${open ? "animate-pulse" : "opacity-40"}`} />
      <span className="font-mono text-[10px] text-accent tracking-widest">
        {open === null ? "GAME FLOOR" : open ? "GAME FLOOR OPEN NOW" : "GAME FLOOR · CLOSED NOW"}
      </span>
    </>
  );
}

/* ---------- HOUSE RULES ---------- */
function HouseRules() {
  const rules = [
    { icon: Clock, k: "Game floor hours", v: "Varies by day · see Hours" },
    { icon: Users, k: "Pool pricing", v: "Free until 5PM · then $14/hr per table Sun–Thu, $10/hr per person Fri–Sat" },
    { icon: CircleDot, k: "Free games", v: "Every day, first come, first served" },
  ];
  return (
    <>
      <section className="bg-surface border-y border-border py-16 px-6">
        <div className="max-w-7xl mx-auto grid grid-cols-1 md:grid-cols-3 gap-8">
          {rules.map((r) => {
            const I = r.icon;
            return (
              <div key={r.k} className="flex items-start gap-4">
                <div className="size-10 grid place-items-center border border-accent/30 bg-accent/5 text-accent shrink-0">
                  <I className="size-4" />
                </div>
                <div>
                  <div className="font-mono text-[10px] text-muted-foreground tracking-widest mb-1 uppercase">
                    {r.k}
                  </div>
                  <div className="font-display text-lg uppercase">{r.v}</div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <section className="py-24 px-6">
        <div className="max-w-4xl mx-auto text-center">
          <h3 className="font-display text-4xl md:text-6xl uppercase mb-6 leading-tight">
            Book the <span className="text-accent">whole game floor</span>
          </h3>
          <p className="text-muted-foreground mb-8 text-pretty max-w-xl mx-auto">
            Birthdays, bachelor parties, corporate nights - take over the pool tables, darts,
            and arcade for your crew.
          </p>
          <Link
            to="/party"
            className="inline-block px-10 py-4 bg-accent text-primary-foreground font-bold uppercase tracking-widest text-sm hover:scale-105 transition-transform"
          >
            Plan a Party →
          </Link>
        </div>
      </section>
    </>
  );
}

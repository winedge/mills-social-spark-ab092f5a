import React from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { StorageImage, useStorageUrl } from "@/components/storage-image";
import { heroVideoSource, selectHeroVideo, type HeroVideos } from "@/lib/hero-video";

import { VenuePhoto } from "@/components/venue-photo";

/** Recent photoshoot images for the homepage marquee slider. */
const DEFAULT_MARQUEE_IMAGES = [
  "/slider/all-american-burger.webp",
  "/slider/all-food-together.webp",
  "/slider/bbq-chicken-salad.webp",
  "/slider/venue-cabana-lounge.webp",
  "/slider/buffalo-chicken-flatbread.webp",
  "/slider/cheesecake.webp",
  "/slider/cobb-salad.webp",
  "/slider/fountain-drink.webp",
  "/slider/green-chile-burger.webp",
  "/slider/grilled-chicken-caesar-salad.webp",
  "/slider/venue-circular-lounge.webp",
  "/slider/grilled-wings-8pc.webp",
  "/slider/hh-buffalo-chicken-sliders.webp",
  "/slider/hh-chicken-tenders.webp",
  "/slider/hh-fries.webp",
  "/slider/hh-house-salad.webp",
  "/slider/hh-hummus.webp",
  "/slider/venue-dining-hall.webp",
  "/slider/hh-merica-sliders.webp",
  "/slider/hh-moderita.webp",
  "/slider/hh-old-fashioned.webp",
  "/slider/hh-onion-rings.webp",
  "/slider/hh-pretzel.webp",
  "/slider/hh-watermelon-moderita.webp",
  "/slider/venue-tv-lounge.webp",
  "/slider/hh-wings.webp",
  "/slider/iced-tea.webp",
  "/slider/philly-cheesesteak-sandwich.webp",
  "/slider/pink-lemonade.webp",
  "/slider/poke-nachos.webp",
  "/slider/smore-brownies.webp",
  "/slider/venue-bar-seating.webp",
  "/slider/spanish-protein-bowl.webp",
  "/slider/truffle-fries.webp",
  "/slider/wild-hog-flatbread.webp"
];
import menuBurger from "@/assets/menu-burger.jpg.asset.json";
import menuCocktail from "@/assets/menu-cocktail.jpg.asset.json";
import menuWings from "@/assets/menu-wings.jpg.asset.json";
import { useDailySpecialsState, useWeeklyPulseState } from "@/lib/content";
import {
  DailySpecialsSkeleton,
  WeeklyPulseSkeleton,
  NflSectionSkeleton,
  UfcSectionSkeleton,
} from "@/components/skeletons";
import pulseHappyHour from "@/assets/pulse-happy-hour.jpg.asset.json";
import pulseTrivia from "@/assets/pulse-trivia.jpg.asset.json";
import pulseLiveMusic from "@/assets/pulse-live-music.jpg.asset.json";
import pulseBrunch from "@/assets/pulse-brunch.jpg.asset.json";
import { SiteHeader } from "@/components/site-header";
import { supabase } from "@/integrations/supabase/client";
import { openReservation } from "@/components/reservation-modal";
import { BUSINESS, HOURS_LIST, isOpenAt } from "@/lib/business-info";
import { SiteFooter } from "@/components/site-footer";
import { LazySection } from "@/components/lazy-section";

const NflSection = React.lazy(() => import("@/components/nfl-section").then((m) => ({ default: m.NflSection })));
const UfcSection = React.lazy(() => import("@/components/ufc-section").then((m) => ({ default: m.UfcSection })));


import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/")({
  head: () =>
    pageHead(
      "/",
      "Sports Bar & Pool Hall in Tempe, AZ | Mill's Modern Social",
      "Watch the game, play pool and eat well at Mill & Broadway in Tempe. Full kitchen, full bar and private event spaces. Book a table today.",
    ),
  component: Home,
});

const fallbackSpecials = [
  { img: "/slider/hh-moderita.webp", day: "MONDAY", badge: "$7", title: "Margarita Mondays", desc: "$7 house margaritas, open to close.", price: "$7" },
  { img: "/slider/all-food-together.webp", day: "TUESDAY", badge: "FROM $3", title: "Taco Tuesdays", desc: "Tacos from $3, $5 Dos Equis and $7 house margaritas.", price: "from $3" },
  { img: "/venue/tv-lounge-800.webp", day: "WEDNESDAY", badge: "50% OFF", title: "Wine Wednesday", desc: "Half off all bottles of wine.", price: "50% off" },
  { img: "/venue/bar-lounge-800.webp", day: "THURSDAY", badge: "6PM TO CLOSE", title: "Thirsty Thursday", desc: "Drink specials from 6PM to close.", price: "" },
];

const fallbackSchedule = [
  { days: "EVERY DAY", title: "HAPPY HOUR", copy: "3PM to 7PM, dine-in only. $6, $9 and $12 food and drinks.", accent: false, img: pulseHappyHour.url },
];

function OpenStatus() {
  const [open, setOpen] = React.useState<boolean | null>(null);

  React.useEffect(() => {
    setOpen(isOpenAt(new Date()));
  }, []);

  if (open === null) {
    return (
      <span className="inline-flex items-center gap-2 font-mono text-[11px] tracking-widest uppercase">
        <span className="size-2 rounded-full bg-muted-foreground" />
        Check Hours
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-2 font-mono text-[11px] tracking-widest uppercase">
      <span className={`size-2 rounded-full ${open ? "bg-green-500 animate-pulse" : "bg-muted-foreground"}`} />
      {open ? "Open Now" : "Closed Now"}
    </span>
  );
}

/**
 * The video to play. Null until the page itself has loaded, so the still picture
 * shows first and the video never slows it down. Skipped for visitors who ask for
 * less data or less motion.
 */
function useHeroVideo() {
  const [picked, setPicked] = React.useState<string | null>(null);
  React.useEffect(() => {
    let cancelled = false;
    const saveData = (navigator as { connection?: { saveData?: boolean } }).connection?.saveData;
    if (saveData || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const mobile = window.matchMedia("(max-width: 767px)").matches;
    const pick = (videos: HeroVideos) => {
      if (!cancelled) setPicked(heroVideoSource(selectHeroVideo(videos, mobile, mobile ? "/hero/hero-mobile.mp4" : "/hero/hero-desktop.mp4")));
    };
    const start = () => {
      supabase.from("site_media").select("hero_video_url, mobile_hero_video_url").eq("id", 1).maybeSingle()
        .then(({ data }) => pick(data ?? {}), () => pick({}));
    };
    if (document.readyState === "complete") start();
    else window.addEventListener("load", start, { once: true });
    return () => {
      cancelled = true;
      window.removeEventListener("load", start);
    };
  }, []);
  return useStorageUrl(picked);
}

function useMarqueeImages() {
  const [images, setImages] = React.useState<string[]>([]);
  React.useEffect(() => {
    supabase.from("marquee_images").select("image_url").order("display_order")
      .then(({ data }) => {
        if (data && data.length > 0) {
          setImages(data.map(d => d.image_url));
        }
      });
  }, []);
  return images;
}

type Special = {
  img: any;
  day: string;
  badge: string;
  title: string;
  desc: string;
  price: string;
};

function SpecialsSlider({ specials }: { specials: Special[] }) {
  const trackRef = React.useRef<HTMLDivElement>(null);
  const [canPrev, setCanPrev] = React.useState(false);
  const [canNext, setCanNext] = React.useState(true);

  const update = React.useCallback(() => {
    const el = trackRef.current;
    if (!el) return;
    setCanPrev(el.scrollLeft > 8);
    setCanNext(el.scrollLeft < el.scrollWidth - el.clientWidth - 8);
  }, []);

  React.useEffect(() => {
    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, [update, specials.length]);

  const scrollByCard = (dir: 1 | -1) => {
    const el = trackRef.current;
    if (!el) return;
    const card = el.querySelector<HTMLElement>("[data-card]");
    const step = card ? card.offsetWidth + 24 : 360;
    el.scrollBy({ left: dir * step, behavior: "smooth" });
  };

  return (
    <div className="relative group/slider">
      <div
        ref={trackRef}
        onScroll={update}
        className="flex gap-6 overflow-x-auto snap-x snap-mandatory pb-4 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden"
      >
        {specials.map((s) => (
          <article
            key={s.day + s.title}
            data-card
            className="group relative snap-start shrink-0 w-[85vw] sm:w-[calc(50%-12px)] lg:w-[calc(25%-18px)]"
          >
            <div className="aspect-[4/5] overflow-hidden mb-6 bg-surface relative">
              <StorageImage
                src={s.img}
                alt={s.title}
                loading="lazy"
                width={800}
                height={1000}
                className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
              />
              <div className="absolute top-4 left-4 bg-accent text-primary-foreground font-mono text-[10px] font-bold uppercase tracking-widest px-2 py-1">
                {s.day}
              </div>
              <div className="absolute bottom-4 right-4 bg-background/90 backdrop-blur-sm font-display text-xl uppercase px-3 py-1.5 text-accent">
                {s.badge}
              </div>
            </div>
            <div className="flex justify-between items-start gap-4">
              <div>
                <h4 className="font-display text-2xl uppercase tracking-wide">{s.title}</h4>
                <p className="text-sm text-muted-foreground mt-1">{s.desc}</p>
              </div>
              <span className="font-mono text-accent text-sm shrink-0 whitespace-nowrap">
                {s.price}
              </span>
            </div>
          </article>
        ))}
      </div>

      {/* Arrows */}
      <button
        type="button"
        aria-label="Previous specials"
        onClick={() => scrollByCard(-1)}
        disabled={!canPrev}
        className="absolute left-0 top-[38%] -translate-y-1/2 -translate-x-3 md:-translate-x-6 size-11 border-2 border-border bg-background/90 backdrop-blur-sm font-display text-xl text-foreground hover:bg-accent hover:text-primary-foreground hover:border-accent transition-all disabled:opacity-0 disabled:pointer-events-none z-10"
      >
        ←
      </button>
      <button
        type="button"
        aria-label="Next specials"
        onClick={() => scrollByCard(1)}
        disabled={!canNext}
        className="absolute right-0 top-[38%] -translate-y-1/2 translate-x-3 md:translate-x-6 size-11 border-2 border-border bg-background/90 backdrop-blur-sm font-display text-xl text-foreground hover:bg-accent hover:text-primary-foreground hover:border-accent transition-all disabled:opacity-0 disabled:pointer-events-none z-10"
      >
        →
      </button>
    </div>
  );
}

/** "/slider/hh-old-fashioned.webp" becomes "old fashioned". */
function slideAlt(url: string) {
  const name = /^\/slider\/(?:hh-)?([a-z0-9-]+)\.webp$/.exec(url)?.[1];
  return name ? name.replace(/-/g, " ") : "At Mill's Modern Social";
}

function MarqueeImagesSlider({ images }: { images: string[] }) {
  const trackRef = React.useRef<HTMLDivElement>(null);
  const pausedRef = React.useRef(false);
  const [canPrev, setCanPrev] = React.useState(false);
  const [canNext, setCanNext] = React.useState(true);

  const update = React.useCallback(() => {
    const el = trackRef.current;
    if (!el) return;
    setCanPrev(el.scrollLeft > 8);
    setCanNext(el.scrollLeft < el.scrollWidth - el.clientWidth - 8);
  }, []);

  React.useEffect(() => {
    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, [update, images.length]);

  const scrollByImage = (dir: 1 | -1) => {
    const el = trackRef.current;
    if (!el) return;
    const card = el.querySelector<HTMLElement>("[data-slide]");
    const step = card ? card.offsetWidth : 400;
    const atEnd = el.scrollLeft >= el.scrollWidth - el.clientWidth - 8;
    if (dir === 1 && atEnd) {
      el.scrollTo({ left: 0, behavior: "smooth" });
      return;
    }
    el.scrollBy({ left: dir * step * 2, behavior: "smooth" });
  };

  React.useEffect(() => {
    const id = window.setInterval(() => {
      if (!pausedRef.current) scrollByImage(1);
    }, 4000);
    return () => window.clearInterval(id);
  }, [images.length]);

  return (
    <div
      className="w-full relative border-y border-accent/20 bg-black"
      onMouseEnter={() => { pausedRef.current = true; }}
      onMouseLeave={() => { pausedRef.current = false; }}
    >
      <div
        ref={trackRef}
        onScroll={update}
        className="flex overflow-x-auto snap-x snap-mandatory whitespace-nowrap [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden"
      >
        {images.map((url, i) => (
          // A fixed shape lets the browser leave off-screen photos until they are scrolled to.
          <div key={i} data-slide className="aspect-[4/3] h-[180px] md:h-[240px] lg:h-[300px] shrink-0 snap-start bg-surface">
            <StorageImage src={url} alt={slideAlt(url)} loading="lazy" decoding="async" className="size-full object-cover" />
          </div>
        ))}
      </div>

      <button
        type="button"
        aria-label="Previous images"
        onClick={() => scrollByImage(-1)}
        disabled={!canPrev}
        className="absolute left-2 md:left-4 top-1/2 -translate-y-1/2 size-11 border-2 border-accent/40 bg-background/70 backdrop-blur-sm font-display text-xl text-foreground hover:bg-accent hover:text-primary-foreground hover:border-accent transition-all disabled:opacity-0 disabled:pointer-events-none z-10"
      >
        ←
      </button>
      <button
        type="button"
        aria-label="Next images"
        onClick={() => scrollByImage(1)}
        disabled={!canNext}
        className="absolute right-2 md:right-4 top-1/2 -translate-y-1/2 size-11 border-2 border-accent/40 bg-background/70 backdrop-blur-sm font-display text-xl text-foreground hover:bg-accent hover:text-primary-foreground hover:border-accent transition-all disabled:opacity-0 disabled:pointer-events-none z-10"
      >
        →
      </button>
    </div>
  );
}

function DailySpecials() {
  const { items: dbSpecials, loading: specialsLoading } = useDailySpecialsState();
  const specialImgs = [menuBurger.url, menuWings.url, menuCocktail.url];
  const dailySpecials = dbSpecials.length
    ? dbSpecials.map((s, i) => ({
        img: (s.image_url ? s.image_url : specialImgs[i % specialImgs.length]) as any,
        day: s.day,
        badge: s.badge,
        title: s.title,
        desc: s.description,
        price: s.price,
      }))
    : fallbackSpecials;
  if (specialsLoading) return <DailySpecialsSkeleton />;
  return <SpecialsSlider specials={dailySpecials} />;
}

function WeeklyPulse() {
  const { items: dbPulse, loading: pulseLoading } = useWeeklyPulseState();
  const pulseImgs = [pulseHappyHour.url, pulseTrivia.url, pulseLiveMusic.url, pulseBrunch.url];
  const schedule = dbPulse.length
    ? dbPulse.map((s, i) => ({
        days: s.days_label,
        title: s.title,
        copy: s.copy,
        accent: s.accent,
        img: (s.image_url ? s.image_url : pulseImgs[i % pulseImgs.length]) as any,
      }))
    : fallbackSchedule;
  if (pulseLoading) return <WeeklyPulseSkeleton />;
  return (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-px bg-border border border-border">
        {schedule.map((s) => (
          <div key={s.title} className="bg-background flex flex-col group overflow-hidden">
            <div className="overflow-hidden bg-surface relative">
              <StorageImage
                src={s.img}
                alt={s.title}
                loading="lazy"
                width={800}
                height={600}
                className="block w-full h-auto transition-transform duration-700 group-hover:scale-105"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-background/70 via-transparent to-transparent" />
              <span
                className={`absolute top-4 left-4 font-mono text-[10px] tracking-widest px-2 py-1 ${
                  s.accent ? "bg-accent text-primary-foreground" : "bg-background/80 text-foreground"
                }`}
              >
                {s.days}
              </span>
            </div>
            <div className="p-6 flex-1">
              <h5 className="font-display text-2xl uppercase mb-2">{s.title}</h5>
              <p className="text-sm text-muted-foreground">{s.copy}</p>
            </div>
          </div>
        ))}
      </div>
  );
}

function Home() {
  const heroSrc = useHeroVideo();
  const marqueeImages = useMarqueeImages();
  const sliderImages = marqueeImages.length > 0 ? marqueeImages : DEFAULT_MARQUEE_IMAGES;

  return (
    <div className="bg-background text-foreground font-body">
      <SiteHeader overlay />

      {/* Hero */}
      <section className="relative h-[80vh] min-h-[620px] flex items-center justify-center overflow-hidden pt-32 pb-20 md:pt-44 md:pb-24">
        <picture>
          <source media="(max-width: 767px)" srcSet="/hero/hero-mobile.webp" />
          <img src="/hero/hero-desktop.webp" alt="" fetchPriority="high" className="absolute inset-0 w-full h-full object-cover" />
        </picture>
        {heroSrc && (
          <video
            src={heroSrc}
            key={heroSrc}
            autoPlay
            loop
            muted
            playsInline
            preload="auto"
            aria-hidden
            className="absolute inset-0 w-full h-full object-cover"
          />
        )}
        {/* Bright picture, with shade only behind the words and at the edges */}
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_60%_50%_at_50%_55%,rgba(0,0,0,0.62),transparent_75%)]" />
        <div className="absolute inset-0 bg-gradient-to-t from-background via-transparent to-black/40" />
        <div className="relative z-10 text-center px-6 animate-slide-up max-w-5xl [text-shadow:0_2px_16px_rgba(0,0,0,0.7)]">
          <span className="block font-mono text-accent text-xs md:text-sm mb-3 tracking-[0.3em]">
            TEMPE, AZ · MODERN SPORTS SOCIAL
          </span>
          <h1 className="font-body font-extrabold text-4xl md:text-5xl lg:text-6xl uppercase leading-[1.15] tracking-normal mb-4 text-balance">
            Sports Bar, Pool and Private Events in Tempe, AZ
          </h1>
          <p className="text-foreground/90 max-w-lg mx-auto mb-6 text-base md:text-lg text-pretty">
            Where Tempe comes to watch, eat and celebrate, with every big game on the biggest screens.
          </p>
          <div className="flex flex-col md:flex-row gap-3 justify-center">
            <button
              type="button"
              onClick={() => openReservation()}
              className="px-8 py-3 bg-accent text-primary-foreground font-bold uppercase tracking-widest text-sm hover:scale-105 transition-transform inline-block"
            >
              Reserve a Table
            </button>
            <Link
              to="/menu"
              className="px-8 py-3 border border-foreground/20 bg-surface/80 backdrop-blur-sm font-bold uppercase tracking-widest text-sm hover:bg-primary hover:text-primary-foreground transition-all"
            >
              View Menu
            </Link>
          </div>
        </div>
      </section>

      {/* Location & Hours */}
      <section id="hours" className="px-6 relative z-20">
        <div className="max-w-6xl mx-auto">
          <div className="flex flex-col md:flex-row items-stretch border-2 border-border bg-surface shadow-[20px_20px_0px_0px_rgba(56,189,248,0.08)] overflow-hidden">
            {/* Location */}
            <div className="flex-1 p-8 md:p-10 border-b-2 md:border-b-0 md:border-r-2 border-border flex flex-col justify-between relative overflow-hidden">
              <div className="relative z-10">
                <h2 className="font-display text-6xl md:text-7xl font-black uppercase tracking-tighter text-accent leading-none mb-4">
                  Find Us
                </h2>
                <p className="text-foreground text-xl font-semibold mb-1">
                  83 E Broadway Rd, Tempe, AZ 85282
                </p>
                <a href={`tel:${BUSINESS.phoneTel}`} className="text-muted-foreground font-medium tracking-wide hover:text-accent">{BUSINESS.phone}</a>
              </div>

              <div className="mt-10 flex flex-col gap-4 relative z-10">
                <a
                  href="https://maps.google.com/?q=83+E+Broadway+Rd+Tempe+AZ+85282"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 text-muted-foreground hover:text-accent transition-colors group"
                >
                  <span className="h-px w-8 bg-border group-hover:bg-accent transition-colors" />
                  <span className="font-mono text-xs uppercase tracking-widest font-bold">Get Directions</span>
                </a>
              </div>

              {/* Background decorative mark */}
              <div className="absolute -bottom-4 -right-4 opacity-[0.04] pointer-events-none select-none">
                <span className="font-display text-[12rem] font-black uppercase leading-none">MMS</span>
              </div>
            </div>

            {/* Hours */}
            <div className="flex-[2] p-8 md:p-10 bg-surface-secondary/30 flex flex-col justify-center">
              <div className="flex items-center gap-3 mb-8">
                <OpenStatus />
              </div>

              <div className="grid grid-cols-2 lg:grid-cols-4 gap-y-8 gap-x-6">
                {HOURS_LIST.map((h) => (
                  <div key={h.day} className="space-y-1">
                    <p className="font-display text-lg uppercase font-bold tracking-wider text-muted-foreground">{h.day}</p>
                    <p className="text-foreground font-bold text-lg tabular-nums">{h.text}</p>
                  </div>
                ))}
              </div>

              <div className="mt-10 pt-8 border-t border-border/50 flex flex-wrap gap-x-12 gap-y-4">
                <div>
                  <p className="font-mono text-[10px] text-muted-foreground uppercase font-bold tracking-widest mb-1">Game Day</p>
                  <p className="text-muted-foreground text-sm font-semibold">Every screen, every league</p>
                </div>
                <div className="ml-auto">
                  <button
                    type="button"
                    onClick={() => openReservation()}
                    className="inline-block px-6 py-3 bg-accent text-primary-foreground font-black uppercase text-sm tracking-tighter transition-all hover:brightness-110 active:translate-y-0.5"
                  >
                    Book a Table
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Full-Width Image Slider - Completely edge-to-edge, arrow-navigable */}
      <MarqueeImagesSlider images={sliderImages} />

      {/* Corporate events */}
      <section className="border-b border-border px-6 py-16 md:py-24">
        <div className="mx-auto grid max-w-7xl gap-8 md:grid-cols-2 md:gap-12">
          <VenuePhoto
            name="main-dining"
            alt="The main dining room at Mill's Modern Social"
            sizes="(min-width: 768px) 50vw, 100vw"
            className="aspect-[3/2] size-full object-cover"
          />
          <div className="flex flex-col items-start justify-center">
            <h2 className="font-display text-5xl uppercase leading-[0.95]">
              Bring the <span className="text-accent">whole team</span>
            </h2>
            <p className="mt-4 max-w-md text-muted-foreground">
              Team dinners, happy hours, team building and holiday parties, with private space for groups of 60 to 500+.
            </p>
            <Link
              to="/party"
              hash="corporate"
              className="mt-7 inline-flex h-12 items-center bg-accent px-8 text-sm font-bold uppercase tracking-widest text-primary-foreground hover:brightness-110 transition"
            >
              Corporate Events
            </Link>
          </div>
        </div>
      </section>

      {/* Daily Specials */}
      <section id="specials" className="py-24 px-6">
        <div className="max-w-7xl mx-auto">
          <div className="flex flex-col md:flex-row justify-between items-end mb-16 gap-8">
            <div className="max-w-xl">
              <span className="font-mono text-accent text-xs tracking-[0.3em] block mb-3">
                THIS WEEK · ON ROTATION
              </span>
              <h3 className="font-display text-5xl uppercase mb-4">
                Daily <span className="text-accent">Specials</span>
              </h3>
              <p className="text-muted-foreground text-pretty">
                A new reason to show up every night of the week. House specials, big
                discounts, and the best bar food in Tempe.
              </p>
            </div>
            <Link
              to="/menu"
              className="font-mono text-xs border-b border-accent pb-1 tracking-widest hover:text-accent transition-colors"
            >
              VIEW FULL MENU →
            </Link>
          </div>

          <LazySection fallback={<DailySpecialsSkeleton />}>
            <DailySpecials />
          </LazySection>
        </div>
      </section>

      {/* Scoreboard */}
      <div id="sports">
        <LazySection fallback={<NflSectionSkeleton />}>
          <NflSection />
        </LazySection>
      </div>

      <LazySection fallback={<UfcSectionSkeleton />}>
        <UfcSection />
      </LazySection>

      {/* Weekly schedule */}
      <section id="events" className="bg-surface py-24 px-6 border-t border-border">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-16">
            <span className="font-mono text-accent text-xs tracking-[0.3em] block mb-3">EVERY WEEK</span>
            <h3 className="font-display text-5xl uppercase">
              Weekly <span className="text-accent">pulse</span>
            </h3>
          </div>
          <LazySection fallback={<WeeklyPulseSkeleton />}>
            <WeeklyPulse />
          </LazySection>
        </div>
      </section>

      <SiteFooter />
    </div>
  );
}

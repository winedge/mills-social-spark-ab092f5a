import { Link } from "@tanstack/react-router";
import { CallLink } from "@/components/call-link";
import { BUSINESS, realLink, WEEKLY_EVENTS } from "@/lib/business-info";
import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Menu, X, Instagram, Facebook, Music2 } from "lucide-react";
const millsLogo = { url: "/mills-logo.webp" };
import { openReservation } from "@/components/reservation-modal";
import { useContactInfo } from "@/lib/content";
import { getTickerGames, type TickerItem } from "@/lib/scoreboard.functions";

/** Venue promos, always shown; live scores and kickoffs are mixed in from the sports feed. */
const venueLines: TickerItem[] = [
  { id: "happy-hour", text: "HAPPY HOUR · DAILY · 3 to 7PM · DINE-IN", live: false },
  WEEKLY_EVENTS.ufcSaturday.confirmed
    ? { id: "ufc-night", text: WEEKLY_EVENTS.ufcSaturday.label.toUpperCase(), live: false }
    : { id: "free-pool", text: "FREE POOL UNTIL 5PM", live: false },
];

function useTickerItems(): TickerItem[] {
  const { data } = useQuery({
    queryKey: ["ticker", "games"],
    queryFn: () => getTickerGames(),
    staleTime: 30_000,
    refetchInterval: 60_000,
  });
  const games = data?.items;
  return useMemo(() => {
    if (!games?.length) return venueLines;
    const half = Math.ceil(games.length / 2);
    return [venueLines[0], ...games.slice(0, half), venueLines[1], ...games.slice(half)];
  }, [games]);
}

const navLinks = [
  { to: "/", label: "Home" },
  { to: "/menu", label: "Menu" },
  { to: "/events", label: "Events" },
  { to: "/sports", label: "Sports" },
  { to: "/play", label: "Play" },
  { to: "/party", label: "Party" },
  { to: "/contact", label: "Contact" },
  { to: "/careers", label: "Join Our Team" },
] as const;

export function SiteHeader({
  showTicker = true,
  overlay = false,
}: {
  showTicker?: boolean;
  overlay?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const contact = useContactInfo();
  const tickerItems = useTickerItems();

  useEffect(() => {
    if (!overlay) return;
    const onScroll = () => setScrolled(window.scrollY > 40);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [overlay]);

  // TikTok is only shown once a real link is set in the admin; no dead "#" icon.
  const tiktok = realLink(contact?.tiktok_url);
  const socialLinks = [
    { icon: Instagram, href: realLink(contact?.instagram_url) ?? BUSINESS.instagramUrl, label: "Instagram", color: "#FFFFFF" },
    { icon: Facebook, href: BUSINESS.facebookUrl, label: "Facebook", color: "#FFFFFF" },
    ...(tiktok ? [{ icon: Music2, href: tiktok, label: "TikTok", color: "#FFFFFF" }] : []),
  ];


  return (
    <>
      <nav
        className={`${
          overlay ? "fixed inset-x-0 top-0" : "sticky top-0"
        } z-50 transition-colors duration-300 ${
          overlay && !scrolled
            ? "bg-transparent border-b border-transparent"
            : "bg-background/90 backdrop-blur-md border-b border-border"
        }`}
      >
        {showTicker && (
          <div className="overflow-hidden whitespace-nowrap py-2 bg-accent text-primary-foreground font-mono text-[10px] font-bold uppercase tracking-widest">
            <div className="inline-block animate-marquee">
              {[...tickerItems, ...tickerItems].map((t, i) => (
                <span key={`${t.id}-${i}`} className="mx-6">
                  {t.live && <span aria-hidden className="mr-2 inline-block size-1.5 rounded-full bg-red-600 animate-pulse" />}
                  {t.text}
                </span>
              ))}
            </div>
          </div>
        )}
        <div className="w-full px-4 lg:px-8 h-20 lg:h-28 flex lg:grid lg:grid-cols-[auto_1fr_auto] items-center justify-between gap-4 2xl:gap-8">
          <div className="flex items-center gap-6 lg:justify-self-start">
            <Link to="/" className="flex items-center min-w-0" aria-label="Mill's Modern Social - Home">
              <img
                src={millsLogo.url}
                alt="Mill's Modern Social"
                width={260}
                height={60}
                className="h-10 xl:h-12 2xl:h-16 w-auto object-contain"
              />
            </Link>
          </div>
          <div className="hidden lg:flex items-center gap-3 xl:gap-5 2xl:gap-8 text-[11px] xl:text-[12px] 2xl:text-[13px] font-semibold uppercase tracking-normal xl:tracking-wider 2xl:tracking-widest whitespace-nowrap lg:justify-self-center">
            {navLinks.map((l) => (
              <Link
                key={l.to}
                to={l.to}
                activeProps={{ className: "text-accent" }}
                activeOptions={{ exact: true }}
                className="hover:text-accent transition-colors"
              >
                {l.label}
              </Link>
            ))}
          </div>
          <div className="hidden lg:flex lg:justify-self-end items-center gap-3 2xl:gap-4">
            {socialLinks.map((s) => (
              <a
                key={s.label}
                href={s.href}
                target="_blank"
                rel="noreferrer"
                className="text-muted-foreground hover:brightness-125 transition-all duration-300"
                style={{ color: s.color }}
                aria-label={s.label}
              >
                <s.icon className="size-5" />
              </a>
            ))}
            <button
              type="button"
              onClick={() => openReservation()}
              className="bg-[#4FC3F7] text-black px-4 2xl:px-6 h-11 text-xs font-bold uppercase tracking-wider whitespace-nowrap hover:brightness-110 active:scale-[0.98] transition"
            >
              Book a Table
            </button>
          </div>


          {!open && (
            <button
              className="lg:hidden size-11 grid place-items-center border border-border bg-surface hover:border-accent hover:text-accent transition-colors"
              onClick={() => setOpen(true)}
              aria-label="Open menu"
              aria-expanded={open}
            >
              <Menu className="size-5" />
            </button>
          )}
        </div>
      </nav>

      {/* Mobile full-screen menu */}
      <div
        className={`lg:hidden fixed inset-0 z-[100] transition-[opacity,backdrop-filter] duration-500 ease-out ${
          open
            ? "opacity-100 pointer-events-auto backdrop-blur-xl bg-background/95"
            : "opacity-0 pointer-events-none backdrop-blur-0 bg-background/0"
        }`}
        aria-hidden={!open}
      >
        {/* Radial accent glow */}
        <div
          className={`pointer-events-none absolute inset-0 transition-opacity duration-700 ${
            open ? "opacity-100" : "opacity-0"
          }`}
          style={{
            background:
              "radial-gradient(ellipse 80% 50% at 50% 0%, rgba(56,189,248,0.15), transparent 60%)",
          }}
        />

        <div
          className={`relative h-20 px-4 flex items-center justify-between border-b border-border transition-all duration-500 ${
            open ? "translate-y-0 opacity-100" : "-translate-y-4 opacity-0"
          }`}
        >
          <span className="font-mono text-[11px] tracking-[0.3em] text-muted-foreground uppercase">
            Menu
          </span>
          <button
            className="size-11 grid place-items-center border border-border bg-surface hover:border-accent hover:text-accent transition-colors"
            onClick={() => setOpen(false)}
            aria-label="Close menu"
          >
            <X className="size-5" />
          </button>
        </div>

        <div className="relative flex flex-col h-[calc(100%-5rem)] overflow-y-auto">
          <nav className="flex-1 px-6 py-4 flex flex-col">
            {navLinks.map((l, i) => (
              <Link
                key={l.to}
                to={l.to}
                onClick={() => setOpen(false)}
                activeProps={{ className: "text-accent" }}
                activeOptions={{ exact: true }}
                style={{
                  transitionDelay: open ? `${120 + i * 60}ms` : "0ms",
                }}
                className={`group flex items-baseline justify-between py-5 border-b border-border/60 hover:text-accent transition-all duration-500 ease-out ${
                  open
                    ? "opacity-100 translate-x-0"
                    : "opacity-0 -translate-x-6"
                }`}
              >
                <span className="font-display text-4xl uppercase tracking-tight">
                  {l.label}
                </span>
                <span className="font-mono text-[10px] text-muted-foreground group-hover:text-accent tracking-widest">
                  0{i + 1}
                </span>
              </Link>
            ))}
          </nav>

          <div
            className={`p-6 space-y-4 transition-all duration-500 ease-out ${
              open ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4"
            }`}
            style={{ transitionDelay: open ? `${120 + navLinks.length * 60}ms` : "0ms" }}
          >
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                openReservation();
              }}
              className="block w-full bg-[#4FC3F7] text-black px-5 py-4 text-sm font-bold uppercase text-center tracking-widest hover:brightness-110 hover:scale-[1.02] active:scale-[0.98] transition"
            >
              Book a Table
            </button>
            <div className="flex justify-center gap-8 mb-6">
              {socialLinks.map((s) => (
                <a
                  key={s.label}
                  href={s.href}
                  target="_blank"
                  rel="noreferrer"
                  className="text-muted-foreground hover:brightness-125 transition-all duration-300"
                  style={{ color: s.color }}
                  aria-label={s.label}
                >
                  <s.icon className="size-6" />
                </a>
              ))}
            </div>
            <p className="font-mono text-[10px] text-muted-foreground text-center uppercase tracking-widest">
              83 E Broadway Rd · Tempe, AZ
            </p>
            <p className="text-center">
              <CallLink className="inline-block py-2 text-base font-bold text-accent" />
            </p>
          </div>
        </div>
      </div>
    </>
  );
}


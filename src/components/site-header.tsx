import { Link, useRouterState } from "@tanstack/react-router";
import { PacmanStrip } from "@/components/pacman-strip";
import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Menu, X, Instagram, Facebook, Music2 } from "lucide-react";
import millsLogo from "@/assets/mills-logo.png.asset.json";
import { openReservation } from "@/components/reservation-modal";
import { useContactInfo } from "@/lib/content";
import { getTickerGames, type TickerItem } from "@/lib/scoreboard.functions";

/** Venue promos, always shown; live scores and kickoffs are mixed in from the sports feed. */
const venueLines: TickerItem[] = [
  { id: "happy-hour", text: "HAPPY HOUR · MON to WED · 4 to 7PM", live: false },
  { id: "ufc-night", text: "UFC FIGHT NIGHT · EVERY SATURDAY · NO COVER", live: false },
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
  const onPlayPage = useRouterState({ select: (r) => r.location.pathname }).startsWith("/play");
  const tickerItems = useTickerItems();

  useEffect(() => {
    if (!overlay) return;
    const onScroll = () => setScrolled(window.scrollY > 40);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [overlay]);

  const socialLinks = [
    { icon: Instagram, href: contact?.instagram_url || "#", label: "Instagram", color: "#FFFFFF" },
    { icon: Facebook, href: "https://www.facebook.com/MillsModernSocial", label: "Facebook", color: "#FFFFFF" },
    { icon: Music2, href: contact?.tiktok_url || "#", label: "TikTok", color: "#FFFFFF" },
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
        <div className="w-full px-4 lg:px-8 h-20 lg:h-28 flex lg:grid lg:grid-cols-[1fr_auto_1fr] items-center justify-between gap-4 lg:gap-6 xl:gap-8">
          <div className="flex items-center gap-6 lg:justify-self-start">
            <Link to="/" className="flex items-center min-w-0" aria-label="Mills Modern Social - Home">
              <img
                src={millsLogo.url}
                alt="Mill's Modern Social"
                width={260}
                height={60}
                className="h-10 lg:h-12 xl:h-16 w-auto object-contain"
              />
            </Link>
          </div>
          <div className="hidden lg:flex items-center gap-5 xl:gap-8 text-[12px] xl:text-[13px] font-semibold uppercase tracking-wider xl:tracking-widest whitespace-nowrap lg:justify-self-center">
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
          <div className="hidden lg:flex lg:justify-self-end items-center gap-4">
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
        {onPlayPage && <PacmanStrip />}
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
                >
                  <s.icon className="size-6" />
                </a>
              ))}
            </div>
            <p className="font-mono text-[10px] text-muted-foreground text-center uppercase tracking-widest">
              83 E Broadway Rd · Tempe, AZ
            </p>
          </div>
        </div>
      </div>
    </>
  );
}


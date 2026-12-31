import { Link } from "@tanstack/react-router";
import { FighterImage } from "@/components/fighter-image";
import { WeeklyPulseSkeleton } from "@/components/skeletons";
import { StorageImage } from "@/components/storage-image";
import { useNextUfcCard } from "@/components/ufc-section";
import { useWeeklyPulseState } from "@/lib/content";
import { ufcPulseText } from "@/lib/sports-feed";
import type { UfcEvent } from "@/lib/ufc.functions";
import pulseHappyHour from "@/assets/pulse-happy-hour.jpg.asset.json";
import pulseTrivia from "@/assets/pulse-trivia.jpg.asset.json";
import pulseLiveMusic from "@/assets/pulse-live-music.jpg.asset.json";
import pulseBrunch from "@/assets/pulse-brunch.jpg.asset.json";
import ufcLogo from "@/assets/ufc-logo.svg";

const PULSE_IMGS = [pulseHappyHour.url, pulseTrivia.url, pulseLiveMusic.url, pulseBrunch.url];

const FALLBACK = [
  {
    days: "EVERY DAY",
    title: "HAPPY HOUR",
    copy: "3PM to 7PM, dine-in only. $6, $9 and $12 food and drinks.",
    accent: false,
    img: pulseHappyHour.url,
  },
];

/** One or two cards sit centred at a sensible size instead of leaving empty columns. */
const GRID: Record<number, string> = {
  1: "max-w-xs mx-auto",
  2: "sm:grid-cols-2 max-w-sm sm:max-w-2xl mx-auto",
  3: "md:grid-cols-3 max-w-sm md:max-w-5xl mx-auto",
};

export function WeeklyPulse() {
  const { items, off, loading } = useWeeklyPulseState();
  const { event, live, loading: ufcLoading } = useNextUfcCard();
  if (loading || ufcLoading) return <WeeklyPulseSkeleton />;

  const schedule = items.length || off
    ? items.map((s, i) => ({
        days: s.days_label,
        title: s.title,
        copy: s.copy,
        accent: s.accent,
        img: s.image_url || PULSE_IMGS[i % PULSE_IMGS.length],
      }))
    : FALLBACK;
  const count = schedule.length + (event ? 1 : 0);
  if (!count) return <p className="text-center text-muted-foreground">Nothing planned right now. Please check back soon.</p>;

  return (
    <div
      className={`grid grid-cols-1 gap-6 ${GRID[count] ?? "md:grid-cols-2 lg:grid-cols-4"}`}
    >
      {schedule.map((s) => (
        <div key={s.title} className="bg-background border border-border flex flex-col group overflow-hidden">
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
            <DayTag accent={s.accent}>{s.days}</DayTag>
          </div>
          <div className="p-6 flex-1">
            <h5 className="font-display text-2xl uppercase mb-2">{s.title}</h5>
            <p className="text-sm text-muted-foreground">{s.copy}</p>
          </div>
        </div>
      ))}
      {event && <UfcPulseCard event={event} live={live} />}
    </div>
  );
}

function DayTag({ accent, children }: { accent: boolean; children: React.ReactNode }) {
  return (
    <span
      className={`absolute top-0 left-0 z-10 font-mono text-[10px] tracking-widest px-2 py-1 ${
        accent ? "bg-accent text-primary-foreground" : "bg-background/80 text-foreground"
      }`}
    >
      {children}
    </span>
  );
}

/** The next (or live) UFC card. It follows the fight feed, so nobody has to update it each week. */
function UfcPulseCard({ event, live }: { event: UfcEvent; live: boolean }) {
  const { label, title, copy } = ufcPulseText(event, live);
  const fighterA = event.mainEvent?.fighterA ?? null;
  const fighterB = event.mainEvent?.fighterB ?? null;
  return (
    <Link to="/sports" hash="ufc" className="bg-background border border-border flex flex-col group overflow-hidden">
      <div className="relative min-h-64 flex-1 overflow-hidden bg-[#070912]">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_70%,#a30012,transparent_60%),radial-gradient(circle_at_80%_70%,#0a3d99,transparent_60%)]" />
        <div className="absolute inset-0 flex items-end transition-transform duration-700 group-hover:scale-105">
          {[fighterA, fighterB].map((fighter, i) => (
            <div key={i} className="relative flex h-[82%] w-1/2 items-end justify-center overflow-hidden">
              <FighterImage
                fighter={fighter}
                className="size-full object-cover object-top"
                fallbackClassName="self-center font-display text-7xl text-foreground/40"
              />
            </div>
          ))}
        </div>
        <div className="absolute inset-0 bg-gradient-to-t from-background from-5% via-background/50 via-25% to-transparent to-55%" />
        <div className="absolute inset-x-0 bottom-3 grid grid-cols-[1fr_auto_1fr] items-end gap-2 px-3 text-center">
          <FighterName name={fighterA?.name} />
          <span className="font-display text-2xl italic leading-none text-accent">VS</span>
          <FighterName name={fighterB?.name} />
        </div>
        <DayTag accent>{label}</DayTag>
        <img src={ufcLogo} alt="UFC" className="absolute right-4 top-4 w-20" />
      </div>
      <div className="p-6">
        <h5 className="font-display text-2xl uppercase mb-2 group-hover:text-accent transition-colors">{title}</h5>
        <p className="text-sm text-muted-foreground">{copy}</p>
      </div>
    </Link>
  );
}

/** First name small, the rest large: "Benoit" / "Saint Denis". */
function FighterName({ name = "TBD" }: { name?: string }) {
  const [first, ...rest] = name.trim().split(/\s+/);
  return (
    <span className="min-w-0 font-display uppercase leading-none">
      {rest.length > 0 && <span className="mb-1 block text-xs text-foreground/70">{first}</span>}
      <span className="block break-words text-xl">{rest.join(" ") || first}</span>
    </span>
  );
}

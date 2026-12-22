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
  1: "max-w-md mx-auto",
  2: "md:grid-cols-2 max-w-4xl mx-auto",
  3: "md:grid-cols-3",
};

export function WeeklyPulse() {
  const { items, loading } = useWeeklyPulseState();
  const { event, live, loading: ufcLoading } = useNextUfcCard();
  if (loading || ufcLoading) return <WeeklyPulseSkeleton />;

  const schedule = items.length
    ? items.map((s, i) => ({
        days: s.days_label,
        title: s.title,
        copy: s.copy,
        accent: s.accent,
        img: s.image_url || PULSE_IMGS[i % PULSE_IMGS.length],
      }))
    : FALLBACK;
  const count = schedule.length + (event ? 1 : 0);

  return (
    <div
      className={`grid grid-cols-1 gap-px bg-border border border-border ${GRID[count] ?? "md:grid-cols-2 lg:grid-cols-4"}`}
    >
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
      className={`absolute top-4 left-4 z-10 font-mono text-[10px] tracking-widest px-2 py-1 ${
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
  return (
    <Link to="/sports" hash="ufc" className="bg-background flex flex-col group overflow-hidden">
      <div className="relative min-h-64 flex-1 overflow-hidden bg-[#070912]">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_70%,#a30012,transparent_60%),radial-gradient(circle_at_80%_70%,#0a3d99,transparent_60%)]" />
        <div className="absolute inset-0 flex items-end transition-transform duration-700 group-hover:scale-105">
          {[event.mainEvent?.fighterA ?? null, event.mainEvent?.fighterB ?? null].map((fighter, i) => (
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
        <span className="absolute inset-x-0 bottom-4 text-center font-display text-4xl italic">VS</span>
        <DayTag accent>{label}</DayTag>
      </div>
      <div className="p-6">
        <h5 className="font-display text-2xl uppercase mb-2 group-hover:text-accent transition-colors">{title}</h5>
        <p className="text-sm text-muted-foreground">{copy}</p>
      </div>
    </Link>
  );
}

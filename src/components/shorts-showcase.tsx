import { useState } from "react";
import { ArrowUpRight, Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CHANNEL_SHORTS_URL, type Short } from "@/lib/shorts";

/** A row of vertical YouTube Shorts, each played in place with YouTube's own player. */
export function ShortsShowcase({
  eyebrow,
  title,
  blurb,
  shorts,
  embedded = false,
  tapToPlay = false,
}: {
  eyebrow: string;
  title: string;
  blurb: string;
  shorts: Short[];
  embedded?: boolean;
  /** Show a still picture and load the video only when someone taps it. */
  tapToPlay?: boolean;
}) {
  return (
    <section className="py-16 md:py-24 border-t border-border" aria-label={title}>
      <div className={`max-w-7xl mx-auto ${embedded ? "" : "px-6"}`}>
        <div className="flex flex-wrap items-end justify-between gap-4 mb-10">
          <div>
            <p className="font-mono text-xs text-accent uppercase mb-3">{eyebrow}</p>
            <h2 className="font-display text-4xl md:text-6xl uppercase leading-tight">{title}</h2>
          </div>
          <span className="text-sm text-muted-foreground">{blurb}</span>
        </div>

        <div className="flex flex-wrap justify-center gap-3 md:gap-5">
          {shorts.map((s) => (
            <figure
              key={s.id}
              className={`group ${
                s.orientation === "landscape"
                  ? "w-[calc(50%-0.375rem)] md:w-[calc(50%-0.6rem)] lg:w-[calc(33.333%-0.84rem)]"
                  : "w-[calc(50%-0.375rem)] md:w-[calc(33.333%-0.84rem)] lg:w-[calc(20%-1rem)]"
              }`}
            >
              <div
                className={`relative overflow-hidden rounded-sm bg-surface border border-border ${
                  s.orientation === "landscape" ? "aspect-video" : "aspect-[9/16]"
                }`}
              >
                <ShortPlayer short={s} tapToPlay={tapToPlay} />
              </div>
              <figcaption className="mt-3 font-mono text-[11px] uppercase tracking-widest text-muted-foreground line-clamp-2">
                {s.title}
              </figcaption>
            </figure>
          ))}
        </div>

        <div className="mt-10 flex justify-center">
          <Button asChild variant="outline" size="lg" className="uppercase font-bold">
            <a href={CHANNEL_SHORTS_URL} target="_blank" rel="noopener noreferrer">
              Watch more on YouTube <ArrowUpRight aria-hidden="true" />
            </a>
          </Button>
        </div>
      </div>
    </section>
  );
}

function ShortPlayer({ short: s, tapToPlay }: { short: Short; tapToPlay: boolean }) {
  const [playing, setPlaying] = useState(!tapToPlay);
  if (!playing) {
    return (
      <button type="button" onClick={() => setPlaying(true)} aria-label={`Play video: ${s.title}`} className="group/play absolute inset-0 size-full">
        <img
          src={`https://i.ytimg.com/vi/${s.id}/${s.orientation === "landscape" ? "hqdefault" : "oar2"}.jpg`}
          alt=""
          loading="lazy"
          onLoad={(e) => {
            // When a cover is missing, YouTube sends a grey 120px picture instead of an error.
            const fallback = `https://i.ytimg.com/vi/${s.id}/hqdefault.jpg`;
            if (e.currentTarget.naturalWidth === 120 && e.currentTarget.src !== fallback) e.currentTarget.src = fallback;
          }}
          className="absolute inset-0 size-full object-cover"
        />
        <span className="absolute inset-0 grid place-items-center bg-black/25 transition-colors group-hover/play:bg-black/10">
          <span className="grid size-14 place-items-center rounded-full bg-accent text-primary-foreground">
            <Play className="size-6 translate-x-0.5 fill-current" />
          </span>
        </span>
      </button>
    );
  }
  // After a tap the video plays with sound; videos that start by themselves must be muted.
  const mode = tapToPlay ? "autoplay=1" : `autoplay=1&mute=1&loop=1&playlist=${s.id}`;
  return (
    <iframe
      src={`https://www.youtube-nocookie.com/embed/${s.id}?${mode}&playsinline=1&rel=0&modestbranding=1`}
      title={s.title}
      loading="lazy"
      allow="autoplay; accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
      allowFullScreen
      className="absolute inset-0 size-full"
    />
  );
}

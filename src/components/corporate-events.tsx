import { useRef, useState } from "react";
import { Camera } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { VenuePhoto } from "@/components/venue-photo";
import { BUSINESS } from "@/lib/business-info";
import { CORPORATE_EVENTS, FOOD_OPTIONS, PARTY_REVIEWS, type PartySpace } from "@/lib/party";

export function CorporateEvents({ spaces, onRequest }: { spaces: PartySpace[]; onRequest: (space?: PartySpace) => void }) {
  const [active, setActive] = useState<PartySpace | null>(null);
  const requested = useRef<PartySpace | null>(null);

  return (
    <section id="corporate" className="scroll-mt-24 border-b border-border px-6 py-16 md:py-24">
      <div className="mx-auto max-w-7xl">
        <p className="mb-3 font-mono text-xs uppercase tracking-[0.3em] text-accent">Corporate events · Tempe, AZ</p>
        <h2 className="font-display text-5xl uppercase leading-[0.9] md:text-7xl">
          Bring the <span className="italic text-accent">whole team.</span>
        </h2>
        <p className="mt-5 max-w-2xl text-lg text-foreground/80 text-pretty">
          Team dinners, happy hours, team building and holiday parties. Private space, food packages, big screens and
          games, all in one place.
        </p>
        <div className="mt-7 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => onRequest()}
            className="h-12 bg-accent px-8 text-sm font-bold uppercase tracking-widest text-primary-foreground transition hover:brightness-110"
          >
            Request a quote
          </button>
          <a
            href={`tel:${BUSINESS.phoneTel}`}
            className="inline-flex h-12 items-center border border-foreground/40 px-8 text-sm font-bold uppercase tracking-widest transition hover:border-accent hover:text-accent"
          >
            Call {BUSINESS.phone}
          </a>
        </div>

        <ul className="mt-12 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-6">
          {spaces.map((s, i) => (
            <li key={s.name} className={i < 3 ? "lg:col-span-2" : "lg:col-span-3"}>
              <button
                type="button"
                onClick={() => setActive(s)}
                className="group flex h-full w-full flex-col overflow-hidden border border-border bg-surface/40 text-left transition-colors hover:border-accent"
              >
                <span className={`block w-full overflow-hidden bg-surface ${i < 3 ? "aspect-[3/2]" : "aspect-[3/2] lg:aspect-[2/1]"}`}>
                  {s.photos[0] ? (
                    <VenuePhoto
                      name={s.photos[0]}
                      alt={`${s.name} at Mill's Modern Social`}
                      sizes="(min-width: 1024px) 40vw, (min-width: 640px) 50vw, 100vw"
                      className="size-full object-cover transition-transform duration-700 group-hover:scale-105"
                    />
                  ) : (
                    <span className="grid size-full place-items-center text-muted-foreground">
                      <span className="flex items-center gap-2 text-sm"><Camera className="size-4" /> Photo coming soon</span>
                    </span>
                  )}
                </span>
                <span className="flex flex-1 flex-col p-6">
                  <span className="text-sm font-semibold text-accent">{s.capacity}</span>
                  <span className="mt-1 font-display text-3xl uppercase">{s.name}</span>
                  <span className="mt-2 text-sm text-muted-foreground">{s.goodFor}</span>
                  <span className="mt-4 text-sm font-semibold underline underline-offset-4 group-hover:text-accent">
                    {s.photos.length > 1 ? "See photos and request" : "See details and request"}
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>

        <div className="mt-16 grid gap-12 lg:grid-cols-[1.4fr_1fr]">
          <div>
            <h3 className="font-display text-4xl uppercase">What we host</h3>
            <dl className="mt-6 divide-y divide-border border-y border-border">
              {CORPORATE_EVENTS.map((e) => (
                <div key={e.title} className="grid gap-1 py-4 sm:grid-cols-[14rem_1fr] sm:items-baseline">
                  <dt className="font-display text-2xl uppercase">{e.title}</dt>
                  <dd className="text-muted-foreground">{e.desc}</dd>
                </div>
              ))}
            </dl>
          </div>
          <div>
            <h3 className="font-display text-4xl uppercase">Food and drinks</h3>
            <ul className="mt-6 divide-y divide-border border-y border-border">
              {FOOD_OPTIONS.map((f) => (
                <li key={f} className="py-3 text-lg">{f}</li>
              ))}
            </ul>
            <p className="mt-4 text-muted-foreground">
              Price: <strong className="text-foreground">Custom quote</strong>
            </p>
          </div>
        </div>

        {PARTY_REVIEWS.length > 0 && (
          <div className="mt-16 grid gap-8 md:grid-cols-3">
            {PARTY_REVIEWS.map((r) => (
              <figure key={r.name}>
                <blockquote className="text-lg text-pretty">“{r.quote}”</blockquote>
                <figcaption className="mt-3 text-sm text-muted-foreground">{r.name}</figcaption>
              </figure>
            ))}
          </div>
        )}
      </div>

      <Dialog open={!!active} onOpenChange={(open) => !open && setActive(null)}>
        <DialogContent
          onCloseAutoFocus={(e) => {
            if (!requested.current) return;
            // Go to the form instead of handing focus back to the room card.
            e.preventDefault();
            onRequest(requested.current);
            requested.current = null;
          }}
          className="z-[120] max-h-[88dvh] max-w-3xl overflow-y-auto border-border bg-background p-5 md:p-8">
          {active && (
            <>
              <DialogTitle className="pr-8 font-display text-4xl font-normal uppercase">{active.name}</DialogTitle>
              <DialogDescription className="text-base text-foreground/80">
                {[
                  active.capacity,
                  active.seated && `${active.seated} seated`,
                  active.standing && `${active.standing} standing`,
                ].filter(Boolean).join(" · ")}
                . {active.goodFor}
              </DialogDescription>
              {active.description && active.description !== active.goodFor && (
                <p className="text-muted-foreground">{active.description}</p>
              )}
              <div className="grid gap-4">
                {active.photos.length ? (
                  active.photos.map((p, i) => (
                    <VenuePhoto
                      key={p}
                      name={p}
                      alt={`${active.name}, photo ${i + 1}`}
                      sizes="(min-width: 768px) 720px, 100vw"
                      className="aspect-[3/2] w-full object-cover"
                    />
                  ))
                ) : (
                  <p className="border border-border p-8 text-center text-muted-foreground">Photos of this room are coming soon.</p>
                )}
              </div>
              <button
                type="button"
                onClick={() => {
                  requested.current = active;
                  setActive(null);
                }}
                className="sticky bottom-0 h-12 w-full bg-accent text-sm font-bold uppercase tracking-widest text-primary-foreground transition hover:brightness-110"
              >
                Request this space
              </button>
            </>
          )}
        </DialogContent>
      </Dialog>
    </section>
  );
}

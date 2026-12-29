
import { createFileRoute, Link } from "@tanstack/react-router";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { openReservation } from "@/components/reservation-modal";
import { InquiryForm } from "@/components/inquiry-form";
import { ArrowUpRight, Calendar } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ShortsShowcase } from "@/components/shorts-showcase";
import { EVENT_SHORTS } from "@/lib/shorts";
import { StorageImage } from "@/components/storage-image";
import concertImg from "@/assets/party-concert.jpg";
import djImg from "@/assets/party-dj.jpg";
import celebrationImg from "@/assets/party-celebration.jpg";
import { usePartyShows } from "@/lib/content";

import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/events")({
  head: () =>
    pageHead(
      "/events",
      "Live Music & Events in Tempe, AZ | Mill's Modern Social",
      "See upcoming live music, DJ nights, watch parties and special events at Mill's Modern Social in Tempe.",
    ),
  component: EventsPage,
});

function EventsPage() {
  const { items: upcomingEvents, status: eventsStatus } = usePartyShows();
  const fallbacks = [concertImg, djImg, celebrationImg];

  return (
    <div className="bg-background text-foreground font-body min-h-screen flex flex-col">
      <SiteHeader />

      <main className="flex-grow pb-24">
        {/* Hero Section: Flex Room photo edge to edge, with a dark overlay so the text stays readable */}
        <section className="relative isolate overflow-hidden mb-16 md:mb-20">
          <img
            src="/venue/flex-room.webp"
            srcSet="/venue/flex-room-800.webp 800w, /venue/flex-room.webp 1536w"
            sizes="(max-width: 767px) 220vw, 100vw"
            alt="Lounge seating and screens in the Flex Room at Mill's Modern Social"
            fetchPriority="high"
            className="absolute inset-0 size-full object-cover object-[60%_35%] md:object-[50%_40%]"
          />
          <div aria-hidden="true" className="absolute inset-0 z-[2] bg-black/65 md:bg-transparent md:bg-gradient-to-r md:from-black/85 md:via-black/60 md:to-black/15" />
          {/* Soft bottom edge: the photo blurs and fades into the page instead of ending on a hard line */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 z-[3] h-40 md:h-56 backdrop-blur-md [mask-image:linear-gradient(to_bottom,transparent,black)]"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 z-[3] h-40 md:h-56 bg-gradient-to-b from-transparent to-background"
          />
          <div className="relative z-10 max-w-7xl mx-auto px-6 pt-20 md:pt-32 pb-24 md:pb-36 animate-slide-up">
            <span className="font-mono text-accent text-xs md:text-sm mb-3 tracking-[0.3em] uppercase block">
              Experience The Pulse
            </span>
            <h1 className="font-display text-5xl md:text-7xl lg:text-8xl uppercase leading-[0.9] tracking-tighter mb-6">
              Events & <span className="text-accent">Atmosphere</span>
            </h1>
            <p className="text-foreground/90 max-w-2xl text-lg md:text-xl">
              From high-energy live music and trivia showdowns to the biggest game day celebrations in Tempe, there's always something happening at Mill's.
            </p>
          </div>
        </section>

        <div className="max-w-7xl mx-auto px-6">
          <section id="upcoming-events" className="mb-20" aria-label="Upcoming events">
            <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
              <div>
                <p className="font-mono text-xs text-accent uppercase mb-3">On the calendar</p>
                <h2 className="font-display text-4xl md:text-6xl uppercase">Upcoming <span className="text-accent">Events</span></h2>
              </div>
              <Calendar className="size-7 text-accent" />
            </div>
            {eventsStatus === "loading" ? (
              <div role="status" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                <span className="sr-only">Loading upcoming events</span>
                <div aria-hidden="true" className="border-b border-border pb-5 animate-pulse">
                  <div className="aspect-[4/5] mb-4 rounded-sm bg-surface" />
                  <div className="h-3 w-2/5 mb-3 bg-surface" />
                  <div className="h-6 w-4/5 mb-2 bg-surface" />
                  <div className="h-4 w-3/5 bg-surface" />
                </div>
              </div>
            ) : upcomingEvents.length === 0 ? (
              <p className="text-muted-foreground py-6 border-y border-border">
                {eventsStatus === "failed"
                  ? "We couldn't load the events list. Please refresh the page to try again."
                  : "New events will be announced soon."}
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                {upcomingEvents.map((event, index) => (
                  <article key={event.id} className="group border-b border-border pb-5" data-media-reveal>
                    <div className="relative aspect-[4/5] overflow-hidden mb-4 rounded-sm">
                      <StorageImage src={event.image_url || fallbacks[index % fallbacks.length]} alt={event.act} loading="lazy" className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105" />
                      <span className="absolute top-3 left-3 bg-accent text-primary-foreground px-3 py-1.5 font-mono text-xs">{event.event_type}</span>
                    </div>
                    <p className="text-accent font-mono text-xs mb-2">{event.date_label} · {event.time_label}</p>
                    <h3 className="font-display text-2xl uppercase mb-1">{event.act}</h3>
                    <p className="text-sm text-muted-foreground">{event.genre}</p>
                    {event.ticket_url && (
                      <a
                        href={event.ticket_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-4 inline-flex items-center gap-2 bg-accent px-5 py-2.5 font-mono text-xs font-bold uppercase tracking-widest text-primary-foreground hover:opacity-90 transition-opacity"
                      >
                        Get tickets <ArrowUpRight aria-hidden="true" className="size-4" />
                      </a>
                    )}
                  </article>
                ))}
              </div>
            )}
          </section>
          <ShortsShowcase
            embedded
            eyebrow="The social edit / 01"
            title="Moments at Mill's"
            blurb="Music. People. A little after dark."
            shorts={EVENT_SHORTS}
          />

          {/* CTA Section */}
          <div className="relative overflow-hidden border-y border-accent/20 py-12 text-center">
            <div className="absolute top-0 left-0 w-full h-1 bg-accent" />
            <h3 className="font-display text-4xl md:text-5xl uppercase mb-6">
              Planning a Private Event?
            </h3>
            <p className="text-muted-foreground max-w-2xl mx-auto mb-10 text-lg">
              Host your next celebration, corporate mixer, or game day party in our dedicated event spaces.
            </p>
            <div className="flex flex-col sm:flex-row justify-center gap-4">
              <Link 
                to="/party"
                className="px-10 py-4 bg-accent text-primary-foreground font-bold uppercase tracking-widest text-sm hover:scale-105 transition-transform"
              >
                Learn More
              </Link>
              <Button variant="outline"
                onClick={() => openReservation()}
                className="px-10 py-4 border border-border hover:bg-muted font-bold uppercase tracking-widest text-sm transition-colors"
              >
                Inquire Now
              </Button>
            </div>
          </div>
        </div>
      </main>

      <InquiryForm
        kind="events"
        title="Event inquiry"
        blurb="Planning a watch party, birthday, or corporate night? Send us the details and our events team will reply within one business day."
        subjectPlaceholder="Birthday party / corporate mixer"
        messagePlaceholder="Tell us about your event…"
        spaceOptions={[
          "Bar Lounge (up to 60)",
          "Main Dining Room (up to 100)",
          "Flex Room (up to 100)",
          "Main Dining + Flex (up to 250)",
          "Full Buyout (500+)",
        ]}
      />

      <SiteFooter />
    </div>
  );
}

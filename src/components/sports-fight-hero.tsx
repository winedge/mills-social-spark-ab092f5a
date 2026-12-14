import type { ReactNode } from "react";
import { Clock } from "lucide-react";
import { FighterImage } from "@/components/fighter-image";
import { openReservation } from "@/components/reservation-modal";
import { useCountdown, useNextUfcFight } from "@/components/ufc-section";
import type { UfcEvent, UfcFighter } from "@/lib/ufc.functions";
import { arizonaWhen } from "@/lib/sports-feed";
// Background photo: "Boxers sparring in Inglewood arena" by Joel Muniz, https://unsplash.com/photos/lUK16p_JtCM (Unsplash License).
import arenaBg from "@/assets/arena-bg.jpg";
// UFC logo: Wikimedia Commons "File:UFC Logo.svg" (public domain as artwork). UFC is a registered trademark of Zuffa, LLC;
// it is shown here only to say the bar shows UFC events.
import ufcLogo from "@/assets/ufc-logo.svg";
import "./sports-fight-hero.css";

const pad = (n: number) => String(n).padStart(2, "0");

/** "UFC Fight Night: Rodriguez vs. Garcia" -> "Rodriguez vs Garcia". */
function matchupTitle(event: UfcEvent): string {
  const rest = event.name.includes(":") ? event.name.split(":").slice(1).join(":").trim() : event.name;
  return rest.replace(/\s+vs\.?\s+/i, " vs ");
}

function Corner({ fighter, side }: { fighter: UfcFighter | null; side: "left" | "right" }) {
  if (!fighter) return null;
  return (
    <div className={`fight-hero-corner fight-hero-corner--${side}`}>
      <span>{fighter.name}</span>
      {(fighter.wins !== null || fighter.losses !== null) && (
        <b>
          {fighter.wins ?? 0}-{fighter.losses ?? 0}-{fighter.draws ?? 0}
        </b>
      )}
    </div>
  );
}

function Countdown({ iso, live }: { iso: string | null; live: boolean }) {
  const c = useCountdown(iso);
  const started = live || (c !== null && c.d + c.h + c.m + c.s === 0);
  if (started) {
    return (
      <div className="fight-hero-clock fight-hero-clock--live">
        <span className="fight-hero-clock-icon">
          <Clock aria-hidden="true" />
        </span>
        <div>
          <div className="fight-hero-clock-live">
            <i /> LIVE NOW
          </div>
          <div className="fight-hero-clock-label">Fight night is underway</div>
        </div>
      </div>
    );
  }
  if (!c) return null;
  return (
    <div className="fight-hero-clock" role="timer" aria-label="Time until the first fight">
      <span className="fight-hero-clock-icon">
        <Clock aria-hidden="true" />
      </span>
      <div>
        <div className="fight-hero-clock-digits">
          {c.d > 0 && (
            <>
              {c.d}
              <small>d</small>{" "}
            </>
          )}
          {pad(c.h)}
          <small>h</small> {pad(c.m)}
          <small>m</small>
          <sup key={c.s} className="fight-hero-tick">
            {pad(c.s)}
          </sup>
        </div>
        <div className="fight-hero-clock-label">Starts in</div>
      </div>
    </div>
  );
}

/** Sports page hero: the next (or live) UFC main event, fighters face to face. */
export function SportsFightHero({ fallback }: { fallback: ReactNode }) {
  const { event, live } = useNextUfcFight();
  const main = event?.mainEvent;
  if (!event || !main?.fighterA || !main.fighterB) return <>{fallback}</>;

  const start = arizonaWhen(event.dateTime);
  const mainCard = event.mainCardAt && event.mainCardAt !== event.dateTime ? arizonaWhen(event.mainCardAt) : null;
  const detail = [main.weightClass, "main event"].filter(Boolean).join(" ");

  return (
    <section className="fight-hero" aria-label="Next UFC fight night">
      <h1 className="sr-only">Every game, every night - sports at Mill&apos;s Modern Social</h1>

      <img src={arenaBg} alt="" aria-hidden="true" className="fight-hero-photo" loading="eager" />
      <div className="fight-hero-wash" aria-hidden="true" />
      <div className="fight-hero-cage" aria-hidden="true" />

      <div className="fight-hero-fighters" aria-hidden="false">
        <FighterImage fighter={main.fighterA} className="fight-hero-fighter fight-hero-fighter--left" />
        <FighterImage fighter={main.fighterB} className="fight-hero-fighter fight-hero-fighter--right" />
      </div>

      <div className="fight-hero-content">
        <div className="fight-hero-center">
          <div className="fight-hero-logo-row">
            <img src={ufcLogo} alt="UFC" width={1675} height={580} className="fight-hero-logo" />
            {live && (
              <span className="fight-hero-live-pill">
                <i /> Live now
              </span>
            )}
          </div>
          {!live && <span className="sr-only">Next fight night</span>}
          <h2 className="fight-hero-title">{matchupTitle(event)}</h2>
          <p className="fight-hero-when">
            {start ? `${start.date} | ${start.time} MST` : "Date to be announced"}
            {mainCard && <span>Main card {mainCard.time} MST</span>}
          </p>
          <p className="fight-hero-blurb">
            {event.name.split(":")[0]} · {detail}. Every card, every main event, live on the big screens at
            Mill&apos;s. Grab a booth and bring the crew.
          </p>
          <div className="fight-hero-actions">
            <a href="#ufc" className="fight-hero-btn fight-hero-btn--ghost">
              See the full card
            </a>
            <button type="button" onClick={() => openReservation()} className="fight-hero-btn fight-hero-btn--solid">
              Reserve a table
            </button>
          </div>
          <Countdown iso={event.dateTime} live={live} />
        </div>

        <div className="fight-hero-bottom">
          <Corner fighter={main.fighterA} side="left" />
          <Corner fighter={main.fighterB} side="right" />
        </div>
      </div>
    </section>
  );
}

import { useId, useState } from "react";
import { CalendarDays, ChevronDown, Clock, MapPin } from "lucide-react";
import type { UfcEvent, UfcFighter } from "@/lib/ufc.functions";
import { arizonaWhen } from "@/lib/sports-feed";
import { FighterImage } from "@/components/fighter-image";
import "./ufc-hero-card.css";

/** "UFC Fight Night: Rodriguez vs. Garcia" -> ["UFC Fight Night", "Rodriguez", "Garcia"]. */
function splitTitle(name: string): { prefix: string; left: string; right: string | null } {
  const [head, ...tail] = name.split(":");
  const rest = tail.join(":").trim();
  const prefix = rest ? head.trim() : "UFC";
  const title = rest || head.trim();
  const sides = title.split(/\s+vs\.?\s+/i);
  return sides.length === 2 ? { prefix, left: sides[0], right: sides[1] } : { prefix, left: title, right: null };
}

function FighterPanel({ fighter, corner }: { fighter: UfcFighter | null; corner: "red" | "blue" }) {
  const parts = (fighter?.name ?? "TBD").trim().split(/\s+/);
  const last = parts.length > 1 ? parts.slice(1).join(" ") : parts[0];
  const first = parts.length > 1 ? parts[0] : "";
  const hasRecord = !!fighter && (fighter.wins !== null || fighter.losses !== null);
  return (
    <div className={`ufc-fighter ufc-fighter--${corner}`}>
      <div className="ufc-fighter-stage">
        <div className="ufc-fighter-smear" aria-hidden="true" />
        <FighterImage fighter={fighter} className="ufc-fighter-photo" fallbackClassName="ufc-fighter-initial" />
      </div>
      <div className="ufc-fighter-name">
        {first && <span className="ufc-fighter-first">{first}</span>}
        <span className={`ufc-fighter-last ${fighter?.winner ? "ufc-fighter-last--winner" : ""}`}>{last}</span>
      </div>
      {hasRecord && (
        <div className="ufc-record">
          {fighter.wins ?? 0} - {fighter.losses ?? 0} - {fighter.draws ?? 0}
        </div>
      )}
    </div>
  );
}

function Chip({ icon: Icon, children }: { icon: typeof Clock; children: React.ReactNode }) {
  return (
    <li className="ufc-chip">
      <Icon aria-hidden="true" />
      <span>{children}</span>
    </li>
  );
}

/** The card for the next (or live) fight night: compact banner, full card behind a button. */
export function UfcHeroCard({ event, live }: { event: UfcEvent; live?: boolean }) {
  const main = event.mainEvent;
  const { prefix, left, right } = splitTitle(event.name);
  const start = arizonaWhen(event.dateTime);
  const mainCard = event.mainCardAt && event.mainCardAt !== event.dateTime ? arizonaWhen(event.mainCardAt) : null;
  const division = main?.weightClass ?? null;
  const undercard = event.fights.slice(1);
  const [open, setOpen] = useState(false);
  const listId = useId();

  return (
    <div className="ufc-hero-glow">
      <article className={`ufc-hero ${live ? "ufc-hero--live" : ""}`} aria-label={event.name}>
        <div className="ufc-hero-inner">
          <div className="ufc-hero-lights" aria-hidden="true" />

          <div className="ufc-hero-main">
            <header className="ufc-hero-head">
              {live ? (
                <span className="ufc-hero-live">
                  <span /> LIVE NOW
                </span>
              ) : (
                <span className="ufc-hero-next">NEXT UP</span>
              )}
              <div className="ufc-hero-kicker">{prefix}</div>
              <h3 className="ufc-hero-title">
                {left}
                {right && (
                  <>
                    <em>vs</em>
                    {right}
                  </>
                )}
              </h3>
              {division && (
                <p className="ufc-hero-sub">
                  {division} bout{main?.rounds ? ` · ${main.rounds} rounds` : ""}
                </p>
              )}
            </header>

            <FighterPanel fighter={main?.fighterA ?? null} corner="red" />
            <FighterPanel fighter={main?.fighterB ?? null} corner="blue" />

            <ul className="ufc-chips" aria-label="Fight details">
              <Chip icon={CalendarDays}>{start?.date ?? "TBD"}</Chip>
              {mainCard ? (
                <>
                  <Chip icon={Clock}>Prelims {start ? `${start.time} MST` : "TBD"}</Chip>
                  <Chip icon={Clock}>Main card {mainCard.time} MST</Chip>
                </>
              ) : (
                <Chip icon={Clock}>{start ? `${start.time} MST` : "TBD"}</Chip>
              )}
              {event.venue && (
                <Chip icon={MapPin}>
                  {event.venue}
                  {event.location ? ` · ${event.location}` : ""}
                </Chip>
              )}
            </ul>
          </div>

          {undercard.length > 0 && (
            <div className="ufc-hero-more">
              {/*
                From Uiverse.io by M4rco592 - https://uiverse.io/M4rco592/curly-dog-0
                MIT License, Copyright (c) 2026 M4rco592 (Marco). Recoloured to the red and blue corners.
              */}
              <button
                type="button"
                className="ufc-gradient-button"
                aria-expanded={open}
                aria-controls={listId}
                onClick={() => setOpen((o) => !o)}
              >
                <span className="ufc-gradient-text">
                  {open ? "Hide the card" : `Full card · ${undercard.length} more bouts`}
                </span>
                <ChevronDown aria-hidden="true" className={open ? "ufc-chevron ufc-chevron--open" : "ufc-chevron"} />
              </button>

              {open && (
                <ul id={listId} className="ufc-hero-card-list">
                  {undercard.map((fight) => (
                    <li key={fight.fightId}>
                      <span className="ufc-bout-names">
                        <span className={fight.fighterA?.winner ? "ufc-bout-winner" : ""}>
                          {fight.fighterA?.name ?? "TBD"}
                        </span>
                        <b>vs</b>
                        <span className={fight.fighterB?.winner ? "ufc-bout-winner" : ""}>
                          {fight.fighterB?.name ?? "TBD"}
                        </span>
                      </span>
                      <span className="ufc-bout-class">{fight.weightClass ?? ""}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
      </article>
    </div>
  );
}

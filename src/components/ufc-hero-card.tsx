import { CalendarDays, Clock, MapPin, Target } from "lucide-react";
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
      <div className="ufc-fighter-smear" aria-hidden="true" />
      <FighterImage fighter={fighter} className="ufc-fighter-photo" fallbackClassName="ufc-fighter-initial" />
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

function DetailRow({ icon: Icon, label, value, note }: { icon: typeof Clock; label: string; value: string; note?: string | null }) {
  return (
    <div className="ufc-detail-row">
      <Icon className="ufc-detail-icon" aria-hidden="true" />
      <span className="ufc-detail-label">{label}</span>
      <span className="ufc-detail-value">
        {value}
        {note && <small>{note}</small>}
      </span>
    </div>
  );
}

/** The big card for the next (or live) fight night. */
export function UfcHeroCard({ event, live }: { event: UfcEvent; live?: boolean }) {
  const main = event.mainEvent;
  const { prefix, left, right } = splitTitle(event.name);
  const start = arizonaWhen(event.dateTime);
  const mainCard = event.mainCardAt && event.mainCardAt !== event.dateTime ? arizonaWhen(event.mainCardAt) : null;
  const division = main?.weightClass ?? null;
  const undercard = event.fights.slice(1, 7);

  return (
    <div className="ufc-hero-glow">
      <article className={`ufc-hero ${live ? "ufc-hero--live" : ""}`} aria-label={event.name}>
        <div className="ufc-hero-inner">
          <div className="ufc-hero-lights" aria-hidden="true" />

          <header className="ufc-hero-head">
            {live ? (
              <div className="ufc-hero-live">
                <span /> LIVE NOW
              </div>
            ) : (
              <div className="ufc-hero-next">NEXT UP</div>
            )}
            <div className="ufc-hero-kicker">
              <span className="ufc-line" />
              {prefix}
              <span className="ufc-line ufc-line--flip" />
            </div>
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

          <div className="ufc-hero-body">
            <div className="ufc-hero-fighters">
              <FighterPanel fighter={main?.fighterA ?? null} corner="red" />
              <div className="ufc-hero-vs" aria-hidden="true">
                VS
              </div>
              <FighterPanel fighter={main?.fighterB ?? null} corner="blue" />
            </div>

            <aside className="ufc-panel" aria-label="Fight details">
              <div className="ufc-panel-in">
                <h4>Fight details</h4>
                <DetailRow icon={CalendarDays} label="Date" value={start?.date ?? "TBD"} />
                <DetailRow icon={MapPin} label="Venue" value={event.venue ?? "TBA"} note={event.location} />
                <DetailRow icon={Target} label="Division" value={division ? division.toUpperCase() : "TBA"} />
                {mainCard ? (
                  <>
                    <DetailRow icon={Clock} label="Prelims" value={start ? `${start.time} MST` : "TBD"} />
                    <DetailRow icon={Clock} label="Main card" value={`${mainCard.time} MST`} />
                  </>
                ) : (
                  <DetailRow icon={Clock} label="Start" value={start ? `${start.time} MST` : "TBD"} />
                )}
              </div>
            </aside>
          </div>

          {undercard.length > 0 && (
            <div className="ufc-hero-card-list">
              <div className="ufc-hero-card-label">Also on the card</div>
              <ul>
                {undercard.map((fight) => (
                  <li key={fight.fightId}>
                    <span className="ufc-bout-names">
                      <span className={fight.fighterA?.winner ? "ufc-bout-winner" : ""}>{fight.fighterA?.name ?? "TBD"}</span>
                      <b>vs</b>
                      <span className={fight.fighterB?.winner ? "ufc-bout-winner" : ""}>{fight.fighterB?.name ?? "TBD"}</span>
                    </span>
                    <span className="ufc-bout-class">{fight.weightClass ?? ""}</span>
                  </li>
                ))}
              </ul>
              {event.fights.length - 1 > undercard.length && (
                <div className="ufc-hero-more">+{event.fights.length - 1 - undercard.length} more bouts</div>
              )}
            </div>
          )}

          <footer className="ufc-hero-foot">
            <span>{prefix}</span>
            <span>
              Live at <strong>Mill&apos;s</strong> · Tempe
            </span>
          </footer>
        </div>
      </article>
    </div>
  );
}

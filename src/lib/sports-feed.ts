/**
 * Pure helpers for the live sports feed (ESPN public scoreboards).
 * No network, no server-only imports: safe to use in the browser and in tests.
 */

export type GameState = "pre" | "in" | "post";

export type League = {
  key: string;
  label: string;
  /** ESPN path, e.g. "football/nfl". */
  path: string;
  /** Lower number = shown first. */
  rank: number;
  /** Big college slates: only show Arizona teams and ranked teams. */
  notableOnly?: boolean;
};

/** Leagues the bar cares about, most important first. */
export const LEAGUES: League[] = [
  { key: "nfl", label: "NFL", path: "football/nfl", rank: 1 },
  { key: "ncaaf", label: "NCAAF", path: "football/college-football", rank: 2, notableOnly: true },
  { key: "nba", label: "NBA", path: "basketball/nba", rank: 3 },
  { key: "ncaam", label: "NCAAM", path: "basketball/mens-college-basketball", rank: 4, notableOnly: true },
  { key: "nhl", label: "NHL", path: "hockey/nhl", rank: 5 },
  { key: "mlb", label: "MLB", path: "baseball/mlb", rank: 6 },
  { key: "mls", label: "MLS", path: "soccer/usa.1", rank: 7 },
  { key: "epl", label: "EPL", path: "soccer/eng.1", rank: 8 },
  { key: "ucl", label: "UCL", path: "soccer/uefa.champions", rank: 9 },
];

/* ---------- ESPN payload (only the fields we read) ---------- */

export type RawStatus = {
  displayClock?: string;
  period?: number;
  type?: { name?: string; state?: string; description?: string; detail?: string; shortDetail?: string };
};
type RawTeam = { abbreviation?: string; displayName?: string; shortDisplayName?: string };
type RawCompetitor = {
  id?: string;
  order?: number;
  homeAway?: string;
  winner?: boolean;
  score?: string | number;
  team?: RawTeam;
  athlete?: { displayName?: string; fullName?: string };
  records?: { summary?: string }[];
  curatedRank?: { current?: number };
};
export type RawCompetition = {
  id?: string;
  date?: string;
  status?: RawStatus;
  competitors?: RawCompetitor[];
  venue?: { fullName?: string };
  broadcast?: string;
  broadcasts?: { names?: string[] }[];
  type?: { abbreviation?: string };
  format?: { regulation?: { periods?: number } };
};
export type RawEvent = {
  id?: string;
  date?: string;
  name?: string;
  shortName?: string;
  status?: RawStatus;
  competitions?: RawCompetition[];
  venues?: { fullName?: string; address?: { city?: string; state?: string; country?: string } }[];
  week?: { number?: number };
  season?: { type?: number; year?: number };
};

/* ---------- shared helpers ---------- */

function stateOf(status: RawStatus | undefined): GameState {
  const s = status?.type?.state;
  return s === "in" || s === "post" ? s : "pre";
}

function text(v: unknown): string | null {
  if (typeof v !== "string") return null;
  const s = v.trim();
  return s && s.toLowerCase() !== "null" ? s : null;
}

function scoreOf(c: RawCompetitor, state: GameState): number | null {
  if (state === "pre") return null;
  const n = Number(c.score);
  return c.score !== undefined && c.score !== "" && Number.isFinite(n) ? n : null;
}

function broadcastOf(comp: RawCompetition | undefined): string | null {
  const names = (comp?.broadcasts ?? []).flatMap((b) => b.names ?? []).filter(Boolean);
  if (names.length) return [...new Set(names)].slice(0, 2).join(" / ");
  return text(comp?.broadcast);
}

const ARIZONA = /arizona|phoenix|diamondbacks/i;
export function isArizona(...names: (string | undefined)[]): boolean {
  return names.some((n) => !!n && ARIZONA.test(n));
}

/* ---------- team-sport games (ticker) ---------- */

export type GameSide = { name: string; abbr: string; score: number | null };
export type SportsGame = {
  id: string;
  league: string;
  leagueLabel: string;
  leagueRank: number;
  startsAt: string;
  state: GameState;
  /** Clock / period text from the feed while live or final, e.g. "5:23 - 3rd". */
  detail: string;
  away: GameSide;
  home: GameSide;
  broadcast: string | null;
  venue: string | null;
  arizona: boolean;
  /** Arizona team or a ranked college team. */
  notable: boolean;
};

export function mapEspnGame(league: League, ev: RawEvent): SportsGame | null {
  const comp = ev.competitions?.[0];
  const home = comp?.competitors?.find((c) => c.homeAway === "home");
  const away = comp?.competitors?.find((c) => c.homeAway === "away");
  const startsAt = text(comp?.date) ?? text(ev.date);
  if (!ev.id || !comp || !home?.team || !away?.team || !startsAt) return null;
  const state = stateOf(comp.status ?? ev.status);
  const side = (c: RawCompetitor): GameSide => ({
    name: c.team?.displayName ?? c.team?.shortDisplayName ?? "TBD",
    abbr: c.team?.abbreviation ?? c.team?.shortDisplayName ?? "TBD",
    score: scoreOf(c, state),
  });
  const arizona = isArizona(home.team.displayName, away.team.displayName);
  const ranked = [home, away].some((c) => (c.curatedRank?.current ?? 99) <= 25);
  const detail = state === "pre" ? "" : text(comp.status?.type?.shortDetail) ?? text(comp.status?.type?.detail) ?? "";
  return {
    id: `${league.key}:${ev.id}`,
    league: league.key,
    leagueLabel: league.label,
    leagueRank: league.rank,
    startsAt,
    state,
    detail,
    away: side(away),
    home: side(home),
    broadcast: broadcastOf(comp),
    venue: text(comp.venue?.fullName),
    arizona,
    notable: arizona || ranked,
  };
}

const TZ = "America/Phoenix";
const dayKey = (d: Date) => d.toLocaleDateString("en-CA", { timeZone: TZ });

/** "TODAY 7PM", "TMRW 12:30PM", "SAT 5:15PM", in Arizona time. */
export function formatStart(iso: string, now: Date = new Date()): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "TBD";
  const time = d
    .toLocaleTimeString("en-US", { timeZone: TZ, hour: "numeric", minute: "2-digit" })
    .replace(":00", "")
    .replace(" ", "");
  const key = dayKey(d);
  if (key === dayKey(now)) return `TODAY ${time}`;
  if (key === dayKey(new Date(now.getTime() + 86_400_000))) return `TMRW ${time}`;
  return `${d.toLocaleDateString("en-US", { timeZone: TZ, weekday: "short" }).toUpperCase()} ${time}`;
}

/** A start time as Arizona date ("JAN 16") and time ("3:00PM"), or null when unknown. */
export function arizonaWhen(iso: string | null | undefined): { date: string; time: string } | null {
  if (!iso) return null;
  const d = new Date(iso.endsWith("Z") || /[+-]\d\d:?\d\d$/.test(iso) ? iso : iso + "Z");
  if (Number.isNaN(d.getTime())) return null;
  return {
    date: d.toLocaleDateString("en-US", { timeZone: TZ, month: "short", day: "numeric" }).toUpperCase(),
    time: d
      .toLocaleTimeString("en-US", { timeZone: TZ, hour: "numeric", minute: "2-digit" })
      .replace(" ", "")
      .toUpperCase(),
  };
}

export function tickerText(g: SportsGame, now: Date = new Date()): string {
  const teams = (score: boolean) =>
    score
      ? `${g.away.abbr} ${g.away.score ?? 0} @ ${g.home.abbr} ${g.home.score ?? 0}`
      : `${g.away.abbr} @ ${g.home.abbr}`;
  if (g.state === "in") return `LIVE ${g.leagueLabel}: ${teams(true)}${g.detail ? ` · ${g.detail}` : ""}`;
  if (g.state === "post") return `FINAL ${g.leagueLabel}: ${teams(true)}`;
  return `${g.leagueLabel}: ${teams(false)} · ${formatStart(g.startsAt, now)}`;
}

const startMs = (g: SportsGame) => new Date(g.startsAt).getTime();
const byPriority = (a: SportsGame, b: SportsGame) =>
  Number(b.arizona) - Number(a.arizona) || a.leagueRank - b.leagueRank || startMs(a) - startMs(b);

/** Live games first, then the next ~30 hours of kickoffs, then fresh finals. */
export function pickTickerGames(games: SportsGame[], now: Date = new Date()): SportsGame[] {
  const t = now.getTime();
  const wanted = (g: SportsGame) => {
    const league = LEAGUES.find((l) => l.key === g.league);
    return !league?.notableOnly || g.notable;
  };
  const seen = new Set<string>();
  const unique = games.filter((g) => wanted(g) && !seen.has(g.id) && seen.add(g.id));
  const live = unique.filter((g) => g.state === "in").sort(byPriority);
  const next = unique
    .filter((g) => g.state === "pre" && startMs(g) >= t - 15 * 60_000 && startMs(g) <= t + 30 * 3_600_000)
    .sort(byPriority)
    .slice(0, 10)
    .sort((a, b) => startMs(a) - startMs(b));
  const done = unique
    .filter((g) => g.state === "post" && startMs(g) >= t - 6 * 3_600_000)
    .sort((a, b) => startMs(b) - startMs(a))
    .slice(0, 3);
  return [...live.slice(0, 8), ...next, ...done];
}

/* ---------- NFL ---------- */

export type NflGameData = {
  gameId: number;
  week: number | null;
  seasonType: string;
  dateTime: string | null;
  status: string;
  live: boolean;
  final: boolean;
  homeTeam: string;
  awayTeam: string;
  homeScore: number | null;
  awayScore: number | null;
  quarter: string | null;
  timeRemaining: string | null;
  stadium: string | null;
  channel: string | null;
};

/** The site's team art and colours are keyed by these codes. */
const NFL_CODE: Record<string, string> = { WSH: "WAS" };
const NFL_SEASON_TYPE: Record<number, string> = { 1: "PRE", 2: "REG", 3: "POST" };

export function mapNflEvent(ev: RawEvent, fallbackWeek: number | null = null): NflGameData | null {
  const comp = ev.competitions?.[0];
  const home = comp?.competitors?.find((c) => c.homeAway === "home");
  const away = comp?.competitors?.find((c) => c.homeAway === "away");
  const gameId = Number(ev.id);
  if (!comp || !home?.team?.abbreviation || !away?.team?.abbreviation || !Number.isFinite(gameId)) return null;
  const status = comp.status ?? ev.status;
  const state = stateOf(status);
  const code = (abbr: string) => NFL_CODE[abbr] ?? abbr;
  const halftime = status?.type?.name === "STATUS_HALFTIME";
  const period = status?.period ?? 0;
  return {
    gameId,
    week: ev.week?.number ?? fallbackWeek,
    seasonType: NFL_SEASON_TYPE[ev.season?.type ?? 2] ?? "REG",
    dateTime: text(comp.date) ?? text(ev.date),
    status: text(status?.type?.description) ?? "Scheduled",
    live: state === "in",
    final: state === "post",
    homeTeam: code(home.team.abbreviation),
    awayTeam: code(away.team.abbreviation),
    homeScore: scoreOf(home, state),
    awayScore: scoreOf(away, state),
    quarter: state !== "in" || halftime || period < 1 ? null : period > 4 ? "OT" : String(period),
    timeRemaining: state !== "in" ? null : halftime ? "HALFTIME" : text(status?.displayClock),
    stadium: text(comp.venue?.fullName),
    channel: broadcastOf(comp),
  };
}

/* ---------- UFC ---------- */

export type UfcFighter = {
  name: string;
  wins: number | null;
  losses: number | null;
  draws: number | null;
  winner: boolean;
  imageUrl: string | null;
  ufcFallbackUrl?: string | null;
  ufcAltUrl?: string | null;
  ufcThirdUrl?: string | null;
  espnId?: string | null;
};

export type UfcFight = {
  fightId: number;
  order: number | null;
  weightClass: string | null;
  cardSegment: string | null;
  rounds: number | null;
  status: string;
  fighterA: UfcFighter | null;
  fighterB: UfcFighter | null;
  resultType: string | null;
  resultRound: number | null;
};

export type UfcEvent = {
  eventId: number;
  name: string;
  shortName: string;
  dateTime: string | null;
  status: string;
  live: boolean;
  mainEvent: UfcFight | null;
  fights: UfcFight[];
  /** Arena name, e.g. "American Airlines Center". */
  venue?: string | null;
  /** City and state or country, e.g. "Dallas, TX". */
  location?: string | null;
  /** When the main card starts (the prelims start at dateTime). */
  mainCardAt?: string | null;
};

function slugOf(name: string) {
  return name
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

function mapFighter(c: RawCompetitor | undefined): UfcFighter | null {
  const name = text(c?.athlete?.displayName) ?? text(c?.athlete?.fullName);
  if (!c || !name) return null;
  const [w, l, d] = (c.records?.[0]?.summary ?? "").split("-").map((n) => (/^\d+$/.test(n) ? Number(n) : null));
  const slug = slugOf(name);
  const cdn = "https://dmxg5wxfqgb4u.cloudfront.net";
  return {
    name,
    wins: w ?? null,
    losses: l ?? null,
    draws: d ?? null,
    winner: c.winner === true,
    imageUrl: c.id ? `https://a.espncdn.com/i/headshots/mma/players/full/${c.id}.png` : `${cdn}/styles/fighter_stats_headshot/s3/image/fighter/profile/${slug}.png`,
    ufcFallbackUrl: `${cdn}/styles/fighter_stats_headshot/s3/image/fighter/profile/${slug}.png`,
    ufcAltUrl: `${cdn}/styles/event_results_athlete_headshot/s3/image/fighter/profile/${slug}.png`,
    ufcThirdUrl: `${cdn}/image/fighter/profile/${slug}.png`,
    espnId: c.id ?? null,
  };
}

/** "W Strawweight" -> "Women's Strawweight". */
function weightClassOf(abbr: string | undefined) {
  const s = text(abbr);
  return s ? s.replace(/^W /, "Women's ") : null;
}

function placeOf(address: { city?: string; state?: string; country?: string } | undefined): string | null {
  const city = text(address?.city);
  const region = text(address?.state) ?? text(address?.country);
  return [city, region].filter(Boolean).join(", ") || null;
}

export function mapUfcEvent(ev: RawEvent): UfcEvent | null {
  const bouts = (ev.competitions ?? []).filter((c) => (c.competitors?.length ?? 0) >= 2);
  const eventId = Number(ev.id);
  const name = text(ev.name);
  if (!name || !Number.isFinite(eventId) || !bouts.length) return null;

  // ESPN lists the card from the opening prelim to the main event; the site wants the main event first.
  const ordered = [...bouts].reverse();
  const mainStart = ordered[0].date;
  const fights: UfcFight[] = ordered.map((c, i) => {
    const sides = [...(c.competitors ?? [])].sort((a, b) => (a.order ?? 9) - (b.order ?? 9));
    const status = c.status;
    const state = stateOf(status);
    const rounds = c.format?.regulation?.periods ?? null;
    const period = status?.period ?? 0;
    const wentTheDistance = state === "post" && rounds !== null && period >= rounds && status?.displayClock === "5:00";
    return {
      fightId: Number(c.id) || eventId * 100 + i,
      order: i + 1,
      weightClass: weightClassOf(c.type?.abbreviation),
      cardSegment: i === 0 ? "Main Event" : c.date === mainStart ? "Main Card" : "Prelims",
      rounds,
      status: text(status?.type?.description) ?? "Scheduled",
      fighterA: mapFighter(sides[0]),
      fighterB: mapFighter(sides[1]),
      resultType: wentTheDistance ? "Decision" : null,
      resultRound: state === "post" && period > 0 ? period : null,
    };
  });

  const state = stateOf(ev.status);
  const live = state === "in" || bouts.some((c) => stateOf(c.status) === "in");
  return {
    eventId,
    name,
    shortName: name.split(":")[0].trim(),
    dateTime: text(ev.date),
    status: live ? "In Progress" : state === "post" ? "Final" : text(ev.status?.type?.description) ?? "Scheduled",
    live,
    mainEvent: fights[0] ?? null,
    fights,
    venue: text(ev.venues?.[0]?.fullName),
    location: placeOf(ev.venues?.[0]?.address),
    mainCardAt: text(mainStart),
  };
}

export function splitUfcEvents(events: UfcEvent[]) {
  const when = (e: UfcEvent) => new Date(e.dateTime ?? 0).getTime();
  const live = events.filter((e) => e.live);
  const recent = events
    .filter((e) => !e.live && e.status === "Final")
    .sort((a, b) => when(b) - when(a))
    .slice(0, 3);
  const upcoming = events
    .filter((e) => !e.live && e.status !== "Final")
    .sort((a, b) => when(a) - when(b))
    .slice(0, 6);
  return { live, upcoming, recent };
}

/** Wording for the UFC card in Weekly Pulse, e.g. "SAT, JAN 16" / "UFC Fight Night" / "Rodriguez vs. Garcia. ...". */
export function ufcPulseText(event: UfcEvent, live: boolean): { label: string; title: string; copy: string } {
  const [head, ...tail] = event.name.split(":");
  const matchup = tail.join(":").trim();
  const start = arizonaWhen(event.dateTime);
  const main = event.mainCardAt && event.mainCardAt !== event.dateTime ? arizonaWhen(event.mainCardAt) : null;
  const day = event.dateTime
    ? new Date(event.dateTime).toLocaleDateString("en-US", { timeZone: TZ, weekday: "short" }).toUpperCase()
    : "";
  const short = (time: string) => time.replace(":00", "");
  const times = !start
    ? ""
    : main
      ? `Prelims ${short(start.time)}, main card ${short(main.time)}.`
      : `Starts ${short(start.time)}.`;
  return {
    label: live ? "LIVE NOW" : start ? `${day}, ${start.date}` : "NEXT FIGHT",
    title: head.trim(),
    copy: [matchup && `${matchup.replace(/\.$/, "")}.`, times].filter(Boolean).join(" ") || "Next card coming soon.",
  };
}

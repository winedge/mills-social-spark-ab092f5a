/**
 * Live sports data from ESPN's public scoreboards (no API key).
 * Server-only. Every loader is cached (see sports-cache.server) and falls back to the
 * last good data if ESPN is unreachable, so a feed outage never blanks the site.
 */
import { readSportsCache, withSportsCache } from "./sports-cache.server";
import {
  LEAGUES,
  mapEspnGame,
  mapNflEvent,
  mapUfcEvent,
  splitUfcEvents,
  type NflGameData,
  type RawEvent,
  type SportsGame,
  type UfcEvent,
} from "./sports-feed";

const BASE = "https://site.api.espn.com/apis/site/v2/sports";
const TZ = "America/Phoenix";

type Scoreboard = { events?: RawEvent[]; week?: { number?: number }; season?: { type?: number; year?: number } };

async function scoreboard(path: string, query = ""): Promise<Scoreboard | null> {
  try {
    const res = await fetch(`${BASE}/${path}/scoreboard${query ? `?${query}` : ""}`, {
      headers: { Accept: "application/json", "User-Agent": "mills-modern-social-site/1.0" },
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return null;
    return (await res.json()) as Scoreboard;
  } catch {
    return null;
  }
}

/** YYYYMMDD for a day in Arizona time, offset from today. */
function arizonaDate(offsetDays: number): string {
  const d = new Date(Date.now() + offsetDays * 86_400_000);
  return d.toLocaleDateString("en-CA", { timeZone: TZ }).replace(/-/g, "");
}

function arizonaHour(): number {
  return Number(new Date().toLocaleString("en-US", { timeZone: TZ, hour: "numeric", hour12: false })) % 24;
}

/** Refresh every minute while a game is on or about to start, every 10 minutes otherwise. */
async function ttlFor(key: string, active: (payload: unknown) => boolean): Promise<number> {
  const cached = await readSportsCache(key);
  return cached && active(cached.payload) ? 60_000 : 600_000;
}

const startsSoon = (iso: string | null | undefined) => {
  const t = iso ? new Date(iso).getTime() : NaN;
  return Number.isFinite(t) && t - Date.now() < 20 * 60_000 && t - Date.now() > -4 * 3_600_000;
};

/* ---------- ticker: games across the leagues the bar shows ---------- */

export async function loadTickerGames(): Promise<{ games: SportsGame[]; stale: boolean } | null> {
  const key = "ticker-espn:v1";
  const ttl = await ttlFor(key, (p) =>
    Array.isArray(p) && (p as SportsGame[]).some((g) => g.state === "in" || (g.state === "pre" && startsSoon(g.startsAt))),
  );
  const { data, stale } = await withSportsCache<SportsGame[]>(key, ttl, async () => {
    // Just after midnight in Arizona, last night's late games are still on yesterday's ESPN date.
    const offsets = arizonaHour() < 4 ? [-1, 0, 1] : [0, 1];
    const results = await Promise.all(
      LEAGUES.flatMap((league) =>
        offsets.map(async (o) => ({ league, sb: await scoreboard(league.path, `dates=${arizonaDate(o)}&limit=300`) })),
      ),
    );
    if (results.every((r) => !r.sb)) return null;
    const seen = new Set<string>();
    const games: SportsGame[] = [];
    for (const { league, sb } of results) {
      for (const ev of sb?.events ?? []) {
        const game = mapEspnGame(league, ev);
        if (!game || seen.has(game.id) || (league.notableOnly && !game.notable)) continue;
        seen.add(game.id);
        games.push(game);
      }
    }
    return games;
  });
  return data ? { games: data, stale } : null;
}

/* ---------- NFL: the whole season ---------- */

export async function loadNflGames(): Promise<{ season: string; games: NflGameData[]; stale: boolean } | null> {
  const key = "nfl-espn:v1";
  const ttl = await ttlFor(key, (p) => {
    const games = (p as { games?: NflGameData[] } | null)?.games;
    return Array.isArray(games) && games.some((g) => g.live || (!g.final && startsSoon(g.dateTime)));
  });
  const { data, stale } = await withSportsCache<{ season: string; games: NflGameData[] }>(key, ttl, async () => {
    const current = await scoreboard("football/nfl");
    if (!current) return null;
    const type = current.season?.type ?? 2;
    const week = current.week?.number ?? 1;
    const plan: { seasontype: number; week: number }[] = [];
    const regular = (from: number) => {
      for (let w = Math.max(1, from); w <= 18; w++) plan.push({ seasontype: 2, week: w });
    };
    const playoffs = (from: number) => {
      for (const w of [1, 2, 3, 5]) if (w >= from) plan.push({ seasontype: 3, week: w });
    };
    if (type === 3) {
      playoffs(week - 1);
    } else if (type === 2) {
      regular(week - 1);
      playoffs(1);
    } else if (type === 1) {
      plan.push({ seasontype: 1, week });
      regular(1);
    } else {
      regular(1);
    }

    const fetched = await Promise.all(
      plan.map(async (p) => ({ p, sb: await scoreboard("football/nfl", `seasontype=${p.seasontype}&week=${p.week}`) })),
    );
    const games = new Map<number, NflGameData>();
    const add = (events: RawEvent[] | undefined, fallbackWeek: number | null) => {
      for (const ev of events ?? []) {
        const game = mapNflEvent(ev, fallbackWeek);
        if (game) games.set(game.gameId, game);
      }
    };
    add(current.events, week);
    for (const { p, sb } of fetched) add(sb?.events, p.week);
    if (!games.size) return null;
    return { season: String(current.season?.year ?? new Date().getFullYear()), games: [...games.values()] };
  });
  return data ? { ...data, stale } : null;
}

/* ---------- UFC: recent, live and upcoming cards ---------- */

export type UfcCards = { upcoming: UfcEvent[]; live: UfcEvent[]; recent: UfcEvent[] };

export async function loadUfcCards(): Promise<{ cards: UfcCards; stale: boolean } | null> {
  const key = "ufc-espn:v1";
  const ttl = await ttlFor(key, (p) => {
    const cards = p as UfcCards | null;
    return !!cards && (cards.live.length > 0 || cards.upcoming.some((e) => startsSoon(e.dateTime)));
  });
  const { data, stale } = await withSportsCache<UfcCards>(key, ttl, async () => {
    const sb = await scoreboard("mma/ufc", `dates=${arizonaDate(-21)}-${arizonaDate(120)}`);
    if (!sb) return null;
    const events = (sb.events ?? []).map(mapUfcEvent).filter((e): e is UfcEvent => e !== null);
    return splitUfcEvents(events);
  });
  return data ? { cards: data, stale } : null;
}

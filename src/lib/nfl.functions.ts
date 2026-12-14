import { createServerFn } from "@tanstack/react-start";
import type { NflGameData } from "./sports-feed";

export type NflGame = NflGameData;

export function nflTimestamp(iso: string | null | undefined): number | null {
  if (!iso) return null;
  const stamp = iso.endsWith("Z") || /[+-]\d\d:?\d\d$/.test(iso) ? iso : iso + "Z";
  const t = new Date(stamp).getTime();
  return Number.isFinite(t) ? t : null;
}

export type NflFeed = {
  configured: boolean;
  season: string;
  live: NflGame[];
  upcoming: NflGame[];
  recent: NflGame[];
  stale?: boolean;
  error?: string;
};

/** NFL schedule, live scores and recent finals from ESPN's public scoreboard (no key needed). */
export const getNflGames = createServerFn({ method: "GET" }).handler(async (): Promise<NflFeed> => {
  const { loadNflGames } = await import("./espn.server");
  const feed = await loadNflGames();
  const season = feed?.season ?? String(new Date().getFullYear());
  if (!feed) {
    return { configured: true, season, live: [], upcoming: [], recent: [], error: "NFL feed temporarily unavailable." };
  }

  const { games, stale } = feed;
  const now = Date.now();

  const live = games.filter((g) => g.live);
  const upcoming = games
    .filter((g) => !g.live && !g.final)
    .map((g) => ({ g, ts: nflTimestamp(g.dateTime) }))
    .filter(({ ts }) => ts === null || ts >= now - 1000 * 60 * 60 * 6)
    .sort((a, b) => (a.ts ?? Infinity) - (b.ts ?? Infinity))
    .map(({ g }) => g);
  const recent = games
    .filter((g) => g.final)
    .map((g) => ({ g, ts: nflTimestamp(g.dateTime) }))
    .filter(({ ts }) => ts !== null && now - ts < 1000 * 60 * 60 * 24 * 14)
    .sort((a, b) => (b.ts ?? 0) - (a.ts ?? 0))
    .map(({ g }) => g)
    .slice(0, 12);

  return { configured: true, season, live, upcoming: upcoming.slice(0, 400), recent, stale };
});

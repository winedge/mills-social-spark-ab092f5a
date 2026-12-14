import { createServerFn } from "@tanstack/react-start";
import { pickTickerGames, tickerText } from "./sports-feed";

export type TickerItem = { id: string; text: string; live: boolean };
export type TickerFeed = { items: TickerItem[]; stale?: boolean };

/** Live scores and the next kickoffs for the top-of-page ticker. Empty if the feed is down. */
export const getTickerGames = createServerFn({ method: "GET" }).handler(async (): Promise<TickerFeed> => {
  const { loadTickerGames } = await import("./espn.server");
  const feed = await loadTickerGames();
  if (!feed) return { items: [] };
  const now = new Date();
  const items = pickTickerGames(feed.games, now).map((g) => ({
    id: g.id,
    text: tickerText(g, now),
    live: g.state === "in",
  }));
  return { items, stale: feed.stale };
});

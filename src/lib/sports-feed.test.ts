import { test } from "node:test";
import assert from "node:assert/strict";
import { LEAGUES, formatStart, mapEspnGame, mapNflEvent, mapUfcEvent, pickTickerGames, splitUfcEvents, tickerText, ufcPulseText, type RawEvent } from "./sports-feed";

const nba = LEAGUES.find((l) => l.key === "nba")!;
const ncaaf = LEAGUES.find((l) => l.key === "ncaaf")!;

function game(state: "pre" | "in" | "post", over: Partial<RawEvent> & { away?: string; home?: string; rank?: number } = {}): RawEvent {
  return {
    id: over.id ?? "1",
    date: over.date ?? "2026-12-15T02:00Z",
    status: { displayClock: "5:23", period: 3, type: { name: "S", state, description: "x", shortDetail: "5:23 - 3rd" } },
    competitions: [{
      date: over.date ?? "2026-12-15T02:00Z",
      status: { displayClock: "5:23", period: 3, type: { name: "S", state, description: "x", shortDetail: "5:23 - 3rd" } },
      broadcasts: [{ names: ["ESPN"] }],
      venue: { fullName: "Arena" },
      competitors: [
        { homeAway: "home", score: "79", team: { abbreviation: "MIL", displayName: over.home ?? "Milwaukee Bucks" }, curatedRank: { current: over.rank ?? 99 } },
        { homeAway: "away", score: "84", team: { abbreviation: "PHX", displayName: over.away ?? "Phoenix Suns" } },
      ],
    }],
  };
}

test("a live game shows its score and clock and flags Arizona teams", () => {
  const g = mapEspnGame(nba, game("in"))!;
  assert.equal(g.state, "in");
  assert.equal(g.arizona, true);
  assert.equal(tickerText(g), "LIVE NBA: PHX 84 @ MIL 79 · 5:23 - 3rd");
});

test("an upcoming game has no score and shows kickoff in Arizona time without the channel", () => {
  const g = mapEspnGame(nba, game("pre", { date: "2026-12-15T02:00Z" }))!;
  assert.equal(g.away.score, null);
  assert.equal(tickerText(g, new Date("2026-12-14T20:00:00Z")), "NBA: PHX @ MIL · TODAY 7PM");
});

test("start times use Arizona time and relative day names", () => {
  const now = new Date("2026-12-14T20:00:00Z"); // 1 PM Monday in Arizona
  assert.equal(formatStart("2026-12-15T02:00Z", now), "TODAY 7PM");
  assert.equal(formatStart("2026-12-15T19:30Z", now), "TMRW 12:30PM");
  assert.equal(formatStart("2026-12-19T03:00Z", now), "FRI 8PM");
});

test("events without two teams are skipped", () => {
  assert.equal(mapEspnGame(nba, { id: "9", date: "2026-12-15T02:00Z", competitions: [{ competitors: [] }] }), null);
});

test("ticker shows live games first, then soonest kickoffs, and hides unranked college games", () => {
  const now = new Date("2026-12-14T20:00:00Z");
  const games = [
    mapEspnGame(nba, game("pre", { id: "a", date: "2026-12-15T04:00Z", away: "Boston Celtics", home: "Miami Heat" }))!,
    mapEspnGame(nba, game("in", { id: "b", away: "Boston Celtics", home: "Miami Heat" }))!,
    mapEspnGame(nba, game("pre", { id: "c", date: "2026-12-15T01:00Z", away: "Boston Celtics", home: "Miami Heat" }))!,
    mapEspnGame(ncaaf, game("pre", { id: "d", date: "2026-12-15T01:00Z", away: "Ohio Bobcats", home: "Kent Golden Flashes" }))!,
    mapEspnGame(nba, game("pre", { id: "e", date: "2026-12-30T01:00Z" }))!,
  ];
  assert.deepEqual(pickTickerGames(games, now).map((g) => g.id.split(":")[1]), ["b", "c", "a"]);
});

const nfl: RawEvent = {
  id: "401772001", date: "2026-12-18T01:15Z", week: { number: 15 }, season: { type: 2, year: 2026 },
  competitions: [{
    date: "2026-12-18T01:15Z",
    status: { displayClock: "0:00", period: 0, type: { name: "STATUS_SCHEDULED", state: "pre", description: "Scheduled" } },
    broadcasts: [{ names: ["Prime Video"] }], venue: { fullName: "SoFi Stadium" },
    competitors: [
      { homeAway: "home", score: "0", team: { abbreviation: "LAC" } },
      { homeAway: "away", score: "0", team: { abbreviation: "WSH" } },
    ],
  }],
};

test("NFL games keep the site's team codes, week, channel and no score before kickoff", () => {
  const g = mapNflEvent(nfl)!;
  assert.equal(g.awayTeam, "WAS");
  assert.equal(g.week, 15);
  assert.equal(g.channel, "Prime Video");
  assert.equal(g.homeScore, null);
  assert.equal(g.live || g.final, false);
});

test("NFL halftime and overtime read correctly", () => {
  const live = structuredClone(nfl);
  live.competitions![0].status = { displayClock: "0:00", period: 2, type: { name: "STATUS_HALFTIME", state: "in", description: "Halftime" } };
  assert.deepEqual([mapNflEvent(live)!.live, mapNflEvent(live)!.timeRemaining, mapNflEvent(live)!.quarter], [true, "HALFTIME", null]);
  live.competitions![0].status = { displayClock: "3:12", period: 5, type: { name: "STATUS_IN_PROGRESS", state: "in", description: "In Progress" } };
  assert.equal(mapNflEvent(live)!.quarter, "OT");
});

function bout(id: string, date: string, a: string, b: string, winner: "a" | "b" | null, over: Record<string, unknown> = {}) {
  return {
    id, date, type: { abbreviation: "W Strawweight" }, format: { regulation: { periods: 3 } },
    status: { displayClock: "5:00", period: winner ? 3 : 0, type: { state: winner ? "post" : "pre", description: winner ? "Final" : "Scheduled" } },
    competitors: [
      { id: "11", order: 1, winner: winner === "a", athlete: { displayName: a }, records: [{ summary: "24-6-0" }] },
      { id: "22", order: 2, winner: winner === "b", athlete: { displayName: b }, records: [{ summary: "17-5-1" }] },
    ],
    ...over,
  };
}

test("UFC cards list the main event first, split card segments and parse records", () => {
  const ev: RawEvent = {
    id: "600", name: "UFC Fight Night: Alpha vs Beta", date: "2026-12-12T22:00Z", status: { type: { state: "pre", description: "Scheduled" } },
    venues: [{ fullName: "Test Arena", address: { city: "Dallas", state: "TX" } }],
    competitions: [bout("1", "2026-12-12T19:00Z", "Prelim One", "Prelim Two", null), bout("2", "2026-12-12T22:00Z", "Main One", "Main Two", null)] as never,
  };
  const e = mapUfcEvent(ev)!;
  assert.equal(e.shortName, "UFC Fight Night");
  assert.deepEqual([e.venue, e.location, e.mainCardAt], ["Test Arena", "Dallas, TX", "2026-12-12T22:00Z"]);
  assert.equal(e.mainEvent?.fighterA?.name, "Main One");
  assert.deepEqual(e.fights.map((f) => [f.order, f.cardSegment]), [[1, "Main Event"], [2, "Prelims"]]);
  assert.equal(e.fights[0].weightClass, "Women's Strawweight");
  assert.deepEqual([e.fights[0].fighterB?.wins, e.fights[0].fighterB?.losses, e.fights[0].fighterB?.draws], [17, 5, 1]);
  assert.match(e.fights[0].fighterA!.imageUrl!, /headshots\/mma\/players\/full\/11\.png$/);
});

test("UFC results mark the winner and a decision when all rounds were fought", () => {
  const ev: RawEvent = { id: "601", name: "UFC 999", date: "2026-12-05T18:00Z", status: { type: { state: "post", description: "Final" } },
    competitions: [bout("3", "2026-12-05T18:00Z", "Winner", "Loser", "a")] as never };
  const f = mapUfcEvent(ev)!.fights[0];
  assert.equal(f.fighterA?.winner, true);
  assert.equal(f.resultType, "Decision");
  assert.equal(f.resultRound, 3);
});

test("past cards are recent, future cards are upcoming and live cards are live", () => {
  const mk = (id: string, date: string, state: string) =>
    mapUfcEvent({ id, name: `UFC ${id}`, date, status: { type: { state, description: state === "post" ? "Final" : "Scheduled" } }, competitions: [bout(id + "1", date, "A", "B", null)] as never })!;
  const { live, upcoming, recent } = splitUfcEvents([mk("1", "2026-12-05T18:00Z", "post"), mk("2", "2027-01-16T22:00Z", "pre"), mk("3", "2026-12-12T22:00Z", "pre"), mk("4", "2026-12-14T22:00Z", "in")]);
  assert.deepEqual([live.map((e) => e.name), upcoming.map((e) => e.name), recent.map((e) => e.name)], [["UFC 4"], ["UFC 3", "UFC 2"], ["UFC 1"]]);
});

test("the Weekly Pulse UFC card shows the Arizona day, the matchup and both start times", () => {
  const event = {
    eventId: 1, name: "UFC Fight Night: Rodriguez vs. Garcia", shortName: "", status: "Scheduled", live: false,
    dateTime: "2027-01-17T01:00Z", mainCardAt: "2027-01-17T04:30Z", mainEvent: null, fights: [],
  };
  assert.deepEqual(ufcPulseText(event, false), {
    label: "SAT, JAN 16",
    title: "UFC Fight Night",
    copy: "Rodriguez vs. Garcia. Prelims 6PM, main card 9:30PM.",
  });
  assert.equal(ufcPulseText(event, true).label, "LIVE NOW");
  assert.deepEqual(ufcPulseText({ ...event, name: "UFC 340", dateTime: null, mainCardAt: null }, false), {
    label: "NEXT FIGHT",
    title: "UFC 340",
    copy: "Next card coming soon.",
  });
});

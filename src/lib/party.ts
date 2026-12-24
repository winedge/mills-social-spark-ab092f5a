/** Content and form logic for the Party page. */

export type PartySpace = {
  name: string;
  capacity: string;
  /** One line on what the room suits. */
  goodFor: string;
  description?: string;
  /** Base names in /public/venue (each has a 1600px and an 800px file). */
  photos: string[];
  /** Fill in from the approved occupancy certificate; shown once set. */
  seated?: number;
  standing?: number;
};

export const PARTY_SPACES: PartySpace[] = [
  { name: "Bar Lounge", capacity: "Up to 60", goodFor: "After-work happy hours and team mixers.", photos: ["bar-lounge", "group-booth"] },
  { name: "Main Dining Room", capacity: "Up to 100", goodFor: "Company dinners and awards nights.", photos: ["main-dining", "dining-booths"] },
  { name: "Flex Room", capacity: "Up to 100", goodFor: "Meetings, training and presentations.", photos: ["flex-room"] },
  { name: "Main Dining + Flex", capacity: "Up to 250", goodFor: "Holiday parties and large teams.", photos: ["tv-lounge", "dining-booths"] },
  {
    name: "Full Buyout",
    capacity: "500+",
    goodFor: "The whole house for your company, from the bar to the game floor.",
    photos: ["dining-booths", "cabana-lounge", "circular-lounge", "tv-lounge", "bar-lounge", "pool-hall"],
  },
];

/** Keep names, sizes and descriptions editable in the admin; photos and "good for" lines live here. */
export function mergeSpaces(rows: { name: string; capacity: string; description: string }[]): PartySpace[] {
  if (!rows.length) return PARTY_SPACES;
  return rows.map((r) => {
    const known = PARTY_SPACES.find((s) => s.name.toLowerCase() === r.name.trim().toLowerCase());
    return {
      ...(known ?? { goodFor: r.description, photos: [] }),
      name: r.name,
      capacity: r.capacity,
      description: r.description,
    };
  });
}

export const spaceOption = (s: PartySpace) => `${s.name} (${s.capacity.toLowerCase()})`;

export const CORPORATE_EVENTS = [
  { title: "Team dinners", desc: "One long table or the whole dining room." },
  { title: "Happy hours", desc: "An easy after-work plan with food and drinks sorted." },
  { title: "Team building", desc: "A pool or arcade tournament, or a darts night." },
  { title: "Holiday parties", desc: "Room for the full team, with music and big screens." },
  { title: "Company celebrations", desc: "Launches, milestones, awards and send-offs." },
];

export const FOOD_OPTIONS = ["Taco bar", "Wings", "Sliders", "Hummus", "Bar options"];
export const EVENT_TYPES = [...CORPORATE_EVENTS.map((e) => e.title), "Meeting or training", "Birthday", "Other private party"];

/** Reviews and answers from the venue go here; each block appears on the page once it has entries. */
export const PARTY_REVIEWS: { quote: string; name: string }[] = [];
export const PARTY_FAQS: { q: string; a: string }[] = [
  // { q: "Where do guests park?", a: "" },
  // { q: "Is a deposit needed?", a: "" },
  // { q: "Can we bring decorations?", a: "" },
];

export type QuoteExtras = {
  company?: string;
  startTime?: string;
  endTime?: string;
  eventType?: string;
  food?: string[];
  av?: string[];
  budget?: string;
  notes?: string;
};

/** The bookings table has no columns for these, so they are written into its message field, one per line. */
export function composeQuoteMessage(x: QuoteExtras): string {
  const line = (label: string, value?: string) => (value?.trim() ? `${label}: ${value.trim()}` : "");
  return [
    line("Company", x.company),
    line("Event type", x.eventType),
    line("Time", [x.startTime, x.endTime].filter(Boolean).join(" to ")),
    line("Food and drinks", x.food?.join(", ")),
    line("TV or microphone", x.av?.join(", ")),
    line("Budget", x.budget),
    line("Notes", x.notes),
  ]
    .filter(Boolean)
    .join("\n");
}

/** The reverse of composeQuoteMessage, for laying the details out in an email. */
export function parseQuoteMessage(message: string): { details: { label: string; value: string }[]; notes: string } {
  const at = message.search(/^Notes: /m); // always last, and the only part that can run over several lines
  const details = (at < 0 ? message : message.slice(0, at))
    .split("\n")
    .filter((l) => l.trim())
    .map((l) => {
      const i = l.indexOf(": ");
      return i < 0 ? { label: "Details", value: l } : { label: l.slice(0, i), value: l.slice(i + 2) };
    });
  return { details, notes: at < 0 ? "" : message.slice(at + "Notes: ".length) };
}

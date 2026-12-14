import { createServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import type { UfcEvent, UfcFight, UfcFighter } from "./sports-feed";

export type { UfcEvent, UfcFight, UfcFighter };

const PRIVATE_STORAGE_PREFIX = "storage://site_assets/";

function storagePathFromUrl(url: string): string | null {
  if (typeof url !== "string") return null;
  if (url.startsWith(PRIVATE_STORAGE_PREFIX)) return url.slice(PRIVATE_STORAGE_PREFIX.length);
  const marker = "/storage/v1/object/public/site_assets/";
  const markerIndex = url.indexOf(marker);
  return markerIndex >= 0 ? decodeURIComponent(url.slice(markerIndex + marker.length)) : null;
}

async function resolveOverrideUrl(url: string): Promise<string> {
  const path = storagePathFromUrl(url);
  if (!path) return url;
  const { data, error } = await supabase.storage.from("site_assets").createSignedUrl(path, 86_400);
  return error || !data?.signedUrl ? url : data.signedUrl;
}

async function applyCurrentFighterOverrides(data: {
  upcoming: UfcEvent[];
  live: UfcEvent[];
  recent: UfcEvent[];
}) {
  const { data: rows } = await supabase
    .from("ufc_fighter_overrides" as any)
    .select("fighter_name,image_url");
  const overrides = new Map<string, string>();

  if (rows) {
    await Promise.all(
      (rows as unknown as { fighter_name: string; image_url: string }[]).map(async (row) => {
        overrides.set(row.fighter_name.trim().toLowerCase(), await resolveOverrideUrl(row.image_url));
      }),
    );
  }

  for (const event of [...data.upcoming, ...data.live, ...data.recent]) {
    for (const fight of event.fights) {
      for (const fighter of [fight.fighterA, fight.fighterB]) {
        if (!fighter) continue;
        const overrideUrl = overrides.get(fighter.name.trim().toLowerCase());
        if (overrideUrl) fighter.imageUrl = overrideUrl;
      }
    }
  }
  return data;
}

export type UfcFeed = {
  upcoming: UfcEvent[];
  live: UfcEvent[];
  recent: UfcEvent[];
  configured: boolean;
  stale?: boolean;
  error?: string;
};

/** Current UFC cards (live, upcoming and recent results) from ESPN's public scoreboard. */
export const getUfcFights = createServerFn({ method: "GET" }).handler(async (): Promise<UfcFeed> => {
  const { loadUfcCards } = await import("./espn.server");
  const feed = await loadUfcCards();
  if (!feed) {
    return { upcoming: [], live: [], recent: [], configured: true, error: "UFC feed temporarily unavailable." };
  }
  const currentData = await applyCurrentFighterOverrides(feed.cards);
  return { ...currentData, configured: true, stale: feed.stale };
});

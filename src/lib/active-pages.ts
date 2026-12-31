/** Where each visitor is right now: their latest page, counted per page. Rows must be oldest first. */
export function activePages(rows: { session_id: string; path: string }[]): { path: string; visitors: number }[] {
  const latest = new Map(rows.map((r) => [r.session_id, r.path]));
  const counts = new Map<string, number>();
  for (const path of latest.values()) counts.set(path, (counts.get(path) ?? 0) + 1);
  return [...counts].map(([path, visitors]) => ({ path, visitors })).sort((a, b) => b.visitors - a.visitors);
}

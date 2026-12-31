/** What went wrong, in words that say what to do. Takes whatever the database or the browser threw. */
export function problem(e: unknown): string {
  const { code = "", message = "" } = (e ?? {}) as { code?: string; message?: string };
  if (/failed to fetch|networkerror|load failed/i.test(message)) return "No connection. Please check the internet and try again.";
  if (code === "42501" || /row-level security/i.test(message)) return "Your role does not allow this.";
  if (code === "23505") return "There is already an entry like this.";
  if (/_show_dates/.test(message)) return "The last day cannot be before the first day.";
  if (code === "23514") return "Please check the fields: one is empty, too long or not possible.";
  return message || "Something went wrong. Please try again.";
}

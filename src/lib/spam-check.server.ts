import { getRequest } from "@tanstack/react-start/server";
import { isPastDate, isSpam } from "./spam-check";

/**
 * Last check before any email goes out, for bots that skip the form. The forms
 * run the same rules first and explain the problem, so this one stays quiet.
 */
export function shouldBlockEmail(form: string, { name, date = "" }: { name?: string; date?: string } = {}): boolean {
  const userAgent = getRequest().headers.get("user-agent");
  if (!isSpam({ name, userAgent }) && !isPastDate(date)) return false;
  console.warn(`[spam] ${form} blocked`);
  return true;
}

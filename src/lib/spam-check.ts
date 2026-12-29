import { BUSINESS } from "./business-info";

/** Name of the hidden field that only form-filling bots complete. */
export const TRAP_FIELD = "contact_me_by_fax";

const PAST_DATE = "Please choose a date that hasn't passed.";
const BLOCKED = `We couldn't send this online. Please call us at ${BUSINESS.phone} and we'll help you right away.`;

/**
 * Bot names look like "zAujpMEwWkccevoWgZ": one long word that keeps switching
 * case and has capitals side by side or a lowercase start. Real names such as
 * McDonald, DeShawn or JEAN-PIERRE never do all of that.
 */
export function looksRandom(name: string): boolean {
  return name.split(/\s+/).some((word) => {
    const switches = word.match(/[a-z][A-Z]/g)?.length ?? 0;
    return word.length >= 10 && switches >= 3 && /^[a-z]|[A-Z]{2}/.test(word);
  });
}

/** True once the day is over everywhere in the US. `date` is YYYY-MM-DD; anything else is left to the form. */
export function isPastDate(date: string, now = Date.now()): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  return date < new Date(now - 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

export type SpamSignals = { name?: string; date?: string; trap?: string; userAgent?: string | null };

export function isSpam({ name = "", trap = "", userAgent }: SpamSignals): boolean {
  return (
    trap !== "" ||
    looksRandom(name) ||
    /https?:|www\./i.test(name) ||
    // No real browser puts its name in quotes; the bot that found the site in December 2026 does.
    /^["']/.test(userAgent ?? "")
  );
}

/** What to tell the visitor when a form should not be sent, or null when it is fine. */
export function formProblem(fd: FormData, fields: { name?: string; date?: string } = {}): string | null {
  const value = (key?: string) => (key ? String(fd.get(key) ?? "").trim() : "");
  if (isSpam({ name: value(fields.name), trap: value(TRAP_FIELD), userAgent: globalThis.navigator?.userAgent })) return BLOCKED;
  return isPastDate(value(fields.date)) ? PAST_DATE : null;
}

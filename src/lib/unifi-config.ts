import { z } from "zod";

export const unifiConfigSchema = z.object({
  consoleId: z.string().trim().max(200).regex(/^[A-Za-z0-9_:-]*$/, "Enter the console ID, not a URL."),
  siteId: z.union([z.literal(""), z.uuid()]),
  sessionMinutes: z.number().int().min(15).max(1440),
  apiKey: z.string().trim().max(4096).default(""),
  removeKey: z.boolean().default(false),
  accessEnabled: z.boolean().default(false),
  privacyReviewed: z.boolean().default(false),
}).refine((s) => !s.apiKey || !!s.consoleId, "Enter a console ID before saving an API key.");

export const UNIFI_ACTIVATION_REQUIRED_ERROR = "Save and test the restaurant site, then complete the privacy review before enabling guest access.";

export function isUnifiActivationRequiredError(error: unknown) {
  return error instanceof Error && error.message === UNIFI_ACTIVATION_REQUIRED_ERROR;
}

export async function saveUnifiConfigWithDeferredActivation<T>(requestedAccess: boolean, persist: (accessEnabled: boolean) => Promise<T>) {
  try {
    return { saved: await persist(requestedAccess), activationDeferred: false };
  } catch (error) {
    if (!requestedAccess || !isUnifiActivationRequiredError(error)) throw error;
    return { saved: await persist(false), activationDeferred: true };
  }
}

export type UnifiConfigInput = z.input<typeof unifiConfigSchema>;
export type UnifiConfigView = {
  consoleId: string;
  siteId: string;
  sessionMinutes: number;
  hasApiKey: boolean;
  lastTestAt: string | null;
  lastTestOk: boolean;
  accessEnabled: boolean;
  privacyReviewed: boolean;
};

export const defaultUnifiConfig: UnifiConfigView = {
  consoleId: "", siteId: "", sessionMinutes: 240,
  hasApiKey: false, lastTestAt: null, lastTestOk: false,
  accessEnabled: false, privacyReviewed: false,
};

// Fixed vendor origin: an admin-supplied ID can never redirect credentials to another host.
export function unifiSitesUrl(consoleId: string) {
  return `${unifiBaseUrl(consoleId)}/sites?limit=200`;
}

export function unifiBaseUrl(consoleId: string) {
  if (!/^[A-Za-z0-9_:-]+$/.test(consoleId)) throw new Error("Enter a valid UniFi console ID.");
  return `https://api.ui.com/v1/connector/consoles/${encodeURIComponent(consoleId)}/proxy/network/integration/v1`;
}

// Site Manager lists every console the key can reach; the connector needs the full host ID ("<hardware>:<number>").
export const UNIFI_HOSTS_URL = "https://api.ui.com/v1/hosts?pageSize=100";

// Match a short console ID (the part before ":") to exactly one full host ID returned by Site Manager.
export function resolveUnifiHostId(savedId: string, hostsBody: unknown): string | null {
  if (!hostsBody || typeof hostsBody !== "object" || !("data" in hostsBody) || !Array.isArray(hostsBody.data)) return null;
  const ids = hostsBody.data.flatMap((h: unknown) =>
    h && typeof h === "object" && "id" in h && typeof h.id === "string" && /^[A-Za-z0-9_:-]+$/.test(h.id) ? [h.id] : []);
  const wanted = savedId.trim().toLowerCase();
  if (!wanted) return null;
  const exact = ids.find((id) => id.toLowerCase() === wanted);
  if (exact && exact.includes(":")) return exact;
  const prefixed = ids.filter((id) => id.toLowerCase().split(":")[0] === wanted.split(":")[0]);
  return prefixed.length === 1 ? prefixed[0]! : null;
}

const errorFields = new Set(["code", "detail", "details", "error", "error_description", "errors", "message", "status", "type"]);

function pickErrorFields(value: unknown, depth = 0): unknown {
  if (value === null || typeof value === "string" || typeof value === "number" || typeof value === "boolean") return value;
  if (depth > 3) return undefined;
  if (Array.isArray(value)) return value.slice(0, 5).map((item) => pickErrorFields(item, depth + 1)).filter((item) => item !== undefined);
  if (typeof value !== "object") return undefined;
  return Object.fromEntries(Object.entries(value).flatMap(([key, item]) => {
    if (!errorFields.has(key.toLowerCase())) return [];
    const picked = pickErrorFields(item, depth + 1);
    return picked === undefined ? [] : [[key, picked]];
  }));
}

// Return useful provider diagnostics without logging credentials or unrelated response data.
export function sanitizeUnifiErrorBody(body: string, apiKey: string) {
  const redacted = body.replaceAll(apiKey, "[redacted]")
    .replace(/(authorization|x-api-key|api[-_ ]?key|access[-_ ]?token|secret|password|cookie)(\s*["']?\s*[:=]\s*["']?)[^,"'\s}]+/gi, "$1$2[redacted]")
    .replace(/Bearer\s+[^\s,"}]+/gi, "Bearer [redacted]");
  try {
    const picked = pickErrorFields(JSON.parse(redacted));
    if (picked && typeof picked === "object" && Object.keys(picked).length > 0) return JSON.stringify(picked).slice(0, 1000);
    if (typeof picked === "string") return picked.slice(0, 500);
    return "Unrecognized JSON error response.";
  } catch {
    return redacted.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim().slice(0, 500) || "No response body.";
  }
}

export function unifiPublicView(row: {
  console_id: string; site_id: string; session_minutes: number;
  api_key_encrypted: string; last_test_at: string | null; last_test_ok: boolean;
  access_enabled?: boolean; privacy_reviewed?: boolean;
}): UnifiConfigView {
  return {
    consoleId: row.console_id, siteId: row.site_id, sessionMinutes: row.session_minutes,
    hasApiKey: !!row.api_key_encrypted, lastTestAt: row.last_test_at, lastTestOk: row.last_test_ok,
    accessEnabled: row.access_enabled ?? false, privacyReviewed: row.privacy_reviewed ?? false,
  };
}
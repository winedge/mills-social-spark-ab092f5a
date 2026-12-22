/**
 * Google Analytics and Facebook Pixel, moved over from the current website.
 * They load only on the live domain, and only after the visitor accepts.
 */
const GA_ID = "G-ZZDQY739P7";
const PIXEL_ID = "2902790066711126";
const LIVE_HOSTS = ["millsmodernsocial.com", "www.millsmodernsocial.com"];
const CONSENT_KEY = "mms-cookie-consent";

type Consent = "accepted" | "declined";
export type LeadForm = "party" | "events" | "play" | "contact" | "careers";

const w = () => window as any;
let loaded = false;

/** True on the live domain. VITE_TRACK_HOST lets a developer check the banner locally. */
export function trackingAvailable(host: string): boolean {
  return LIVE_HOSTS.includes(host) || (!!host && host === import.meta.env?.VITE_TRACK_HOST);
}

export function readConsent(): Consent | null {
  try {
    const v = localStorage.getItem(CONSENT_KEY);
    return v === "accepted" || v === "declined" ? v : null;
  } catch {
    return null;
  }
}

export function saveConsent(value: Consent) {
  try {
    localStorage.setItem(CONSENT_KEY, value);
  } catch {
    // storage blocked: the choice lasts for this page only
  }
  if (value === "accepted") loadTracking();
}

function addScript(src: string) {
  const s = document.createElement("script");
  s.async = true;
  s.src = src;
  document.head.appendChild(s);
}

export function loadTracking() {
  if (loaded || !trackingAvailable(location.hostname)) return;
  loaded = true;

  w().dataLayer = w().dataLayer || [];
  w().gtag = function gtag() {
    // Google's tag reads the raw arguments object, not an array.
    // eslint-disable-next-line prefer-rest-params
    w().dataLayer.push(arguments);
  };
  w().gtag("js", new Date());
  w().gtag("config", GA_ID, { send_page_view: false });
  addScript(`https://www.googletagmanager.com/gtag/js?id=${GA_ID}`);

  const fbq: any = (...args: unknown[]) => (fbq.callMethod ? fbq.callMethod(...args) : fbq.queue.push(args));
  Object.assign(fbq, { push: fbq, loaded: true, version: "2.0", queue: [] });
  w().fbq = w()._fbq = fbq;
  fbq("init", PIXEL_ID);
  addScript("https://connect.facebook.net/en_US/fbevents.js");

  trackPage();
}

function send(gaEvent: string, params: Record<string, string>, pixelEvent?: string) {
  if (!loaded) return;
  w().gtag("event", gaEvent, params);
  if (pixelEvent) w().fbq("track", pixelEvent, params);
}

export const trackPage = () => send("page_view", { page_location: location.href, page_title: document.title }, "PageView");
export const trackLead = (form: LeadForm) => send("generate_lead", { form }, "Lead");
export const trackTableRequest = () => send("table_request", { form: "table" }, "Schedule");
export const trackSignup = () => send("sign_up", { method: "newsletter" }, "Subscribe");
export const trackCall = () => send("click_to_call", { page_path: location.pathname }, "Contact");

import { useEffect, useState } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import { loadTracking, readConsent, saveConsent, trackCall, trackingAvailable, trackPage } from "@/lib/marketing";
import { isStaffPath } from "@/lib/team-access";

/** Asks once before loading Google Analytics and Facebook Pixel, then tracks pages and phone taps. */
export function CookieConsent() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const excluded = isStaffPath(pathname) || pathname === "/wifi";
  const [ask, setAsk] = useState(false);

  useEffect(() => {
    if (excluded || !trackingAvailable(location.hostname)) return;
    const choice = readConsent();
    if (choice === "accepted") loadTracking();
    else if (choice === null) setAsk(true);
  }, [excluded]);

  useEffect(() => {
    if (!excluded) trackPage(); // does nothing until tracking has loaded
  }, [pathname, excluded]);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if ((e.target as Element | null)?.closest?.('a[href^="tel:"]')) trackCall();
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, []);

  if (!ask || excluded) return null;
  const choose = (v: "accepted" | "declined") => {
    saveConsent(v);
    setAsk(false);
  };

  return (
    <div
      role="region"
      aria-label="Cookie choice"
      className="fixed inset-x-3 bottom-[108px] md:bottom-4 md:left-4 md:right-auto md:max-w-md z-[80] border border-border bg-surface p-5 shadow-2xl"
    >
      <p className="text-sm text-foreground/90">
        We'd like to use cookies from Google and Facebook to see how the site is used and how our ads perform.{" "}
        <Link to="/privacy" className="text-accent underline underline-offset-2">Privacy Policy</Link>
      </p>
      <div className="mt-4 grid grid-cols-2 gap-3">
        <button type="button" onClick={() => choose("declined")} className="h-11 border border-border text-xs font-bold uppercase tracking-widest hover:border-accent">
          Decline
        </button>
        <button type="button" onClick={() => choose("accepted")} className="h-11 bg-accent text-primary-foreground text-xs font-bold uppercase tracking-widest hover:brightness-110">
          Accept
        </button>
      </div>
    </div>
  );
}

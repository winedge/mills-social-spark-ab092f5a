import { useEffect, useRef, useState } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import { Wifi } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { isStaffPath } from "@/lib/team-access";

/** How long a visitor browses before the Wi-Fi offer appears. */
const WIFI_PROMPT_DELAY_MS = 45_000;

export function WifiPrompt() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const [open, setOpen] = useState(false);
  const shown = useRef(false);
  const excluded = pathname.startsWith("/wifi") || isStaffPath(pathname);

  useEffect(() => {
    if (excluded || shown.current) return;
    const t = window.setTimeout(() => { shown.current = true; setOpen(true); }, WIFI_PROMPT_DELAY_MS);
    return () => window.clearTimeout(t);
  }, [excluded]); // once per page load, never on Wi-Fi/admin

  if (excluded) return null;

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="max-w-sm text-center">
        <div className="mx-auto mb-2 flex h-14 w-14 items-center justify-center rounded-full bg-primary/15 text-primary">
          <Wifi className="h-7 w-7" />
        </div>
        <DialogTitle className="text-2xl">Need Wi-Fi?</DialogTitle>
        <DialogDescription>Get free guest Wi-Fi while you're at Mill's Modern Social.</DialogDescription>
        <div className="mt-4 flex flex-col gap-2">
          <Link
            to="/wifi"
            onClick={() => setOpen(false)}
            className="rounded-full bg-primary px-6 py-3 font-semibold text-primary-foreground transition hover:opacity-90"
          >
            Click here to connect
          </Link>
          <button onClick={() => setOpen(false)} className="text-sm text-muted-foreground hover:text-foreground">
            No thanks
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

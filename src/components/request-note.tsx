import { Link } from "@tanstack/react-router";
import { REQUEST_NOTE } from "@/lib/business-info";

/** The line under every form: what a request means (booking forms) and where the privacy policy is. */
export function RequestNote({ booking = true, className = "" }: { booking?: boolean; className?: string }) {
  return (
    <p className={`text-xs text-muted-foreground text-pretty ${className}`}>
      {booking && `${REQUEST_NOTE} `}
      See our{" "}
      <Link to="/privacy" className="text-accent underline underline-offset-2">Privacy Policy</Link>.
    </p>
  );
}

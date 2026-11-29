import { useState } from "react";
import { Check, Copy, KeyRound, Lock } from "lucide-react";

const ITEMS = [
  { label: "Project URL", value: import.meta.env.VITE_SUPABASE_URL as string | undefined },
  { label: "Project ID", value: import.meta.env.VITE_SUPABASE_PROJECT_ID as string | undefined },
  { label: "Publishable (anon) key", value: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined },
];

function Row({ label, value }: { label: string; value?: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    if (!value) return;
    await navigator.clipboard.writeText(value);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };
  return (
    <div className="space-y-2">
      <span className="block font-mono text-[10px] uppercase tracking-widest text-muted-foreground">{label}</span>
      <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2">
        <input readOnly value={value ?? "Not set"} aria-label={label}
          className="min-w-0 w-full border border-border bg-background px-3 py-2 font-mono text-xs" />
        <button type="button" onClick={copy} disabled={!value} aria-label={`Copy ${label}`}
          className="shrink-0 border border-border px-3 hover:bg-surface disabled:opacity-40">
          {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
        </button>
      </div>
    </div>
  );
}

export function AdminCredentials() {
  return (
    <div className="max-w-2xl space-y-6">
      <div className="space-y-5 border border-border bg-surface/40 p-6">
        <h2 className="flex items-center gap-2 font-display text-xl uppercase"><KeyRound className="h-5 w-5" /> Backend credentials</h2>
        <p className="text-sm text-muted-foreground">Read only. These public keys let an app read data the access rules allow.</p>
        {ITEMS.map((i) => <Row key={i.label} {...i} />)}
      </div>
      <div className="flex gap-3 border border-border p-4 text-sm text-muted-foreground">
        <Lock className="h-4 w-4 shrink-0 mt-0.5" />
        <p>The full-access secret key and database password are not available on Lovable Cloud and cannot be shown here.</p>
      </div>
    </div>
  );
}

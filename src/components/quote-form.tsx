import { useState, type FormEvent, type ReactNode } from "react";
import { useHydrated } from "@tanstack/react-router";
import { Check, Loader2 } from "lucide-react";
import { z } from "zod";
import { TextWithCallLink } from "@/components/call-link";
import { RequestNote } from "@/components/request-note";
import { SpamTrap } from "@/components/spam-trap";
import { formProblem } from "@/lib/spam-check";
import { BUSINESS } from "@/lib/business-info";
import { trackLead } from "@/lib/marketing";
import { composeQuoteMessage, EVENT_TYPES, FOOD_OPTIONS, spaceOption, type PartySpace } from "@/lib/party";

const schema = z.object({
  name: z.string().trim().min(1, "Please add your name").max(100),
  email: z.string().trim().email("Please check the email address").max(255),
  phone: z.string().trim().min(7, "Please add a phone number").max(30),
  event_date: z.string().min(1, "Please pick a date"),
  party_size: z.coerce.number().int().min(1, "Please add the number of guests").max(2000, "Please check the number of guests"),
  space: z.string().min(1),
});

const input = "h-11 w-full border border-border bg-background px-3 text-base md:text-sm outline-none focus:border-accent";

export function QuoteForm({
  spaces,
  space,
  onSpaceChange,
}: {
  spaces: PartySpace[];
  space: string;
  onSpaceChange: (v: string) => void;
}) {
  const ready = useHydrated(); // Send stays off until the page can handle it; earlier it would only reload
  const [status, setStatus] = useState<"idle" | "busy" | "done">("idle");
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const fd = new FormData(form);
    const val = (k: string) => String(fd.get(k) ?? "").trim();
    const all = (k: string) => fd.getAll(k).map(String);
    setError(null);

    const parsed = schema.safeParse({
      name: val("name"),
      email: val("email"),
      phone: val("phone"),
      event_date: val("event_date"),
      party_size: val("party_size"),
      space: val("space"),
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Please check the form");
      return;
    }
    const problem = formProblem(fd, { name: "name", date: "event_date" });
    if (problem) {
      setError(problem);
      return;
    }

    setStatus("busy");
    try {
      const payload = {
        ...parsed.data,
        message:
          composeQuoteMessage({
            company: val("company"),
            eventType: val("event_type"),
            startTime: val("start_time"),
            endTime: val("end_time"),
            food: all("food"),
            av: all("av"),
            budget: val("budget"),
            notes: val("notes"),
          }) || null,
      };
      const { supabase } = await import("@/integrations/supabase/client");
      const { error: saveError } = await supabase.from("space_reservations").insert(payload);
      if (saveError) throw saveError;
      try {
        const { notifySpaceBooking } = await import("@/lib/notify.functions");
        await notifySpaceBooking({ data: payload });
      } catch (notifyError) {
        console.warn("Event request notification failed", notifyError);
      }
      trackLead("party");
      form.reset();
      onSpaceChange("Not sure yet");
      setStatus("done");
    } catch (err) {
      console.error(err);
      setStatus("idle");
      setError(`Couldn't send your request. Please try again or call us at ${BUSINESS.phone}.`);
    }
  }

  if (status === "done") {
    return (
      <div className="border border-accent/40 bg-accent/5 p-10 text-center" role="status">
        <Check className="mx-auto mb-4 size-10 text-accent" strokeWidth={3} />
        <h3 className="font-display text-3xl uppercase">Request sent</h3>
        <p className="mt-2 text-muted-foreground">
          This is not a confirmed booking yet. Our events team will reply within one business day.
        </p>
        <button type="button" onClick={() => setStatus("idle")} className="mt-6 text-sm font-semibold text-accent underline underline-offset-4">
          Send another request
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="grid grid-cols-1 gap-5 border border-accent/30 bg-accent/5 p-6 md:grid-cols-2 md:p-10">
      <SpamTrap />
      <Field label="Name"><input name="name" required maxLength={100} autoComplete="name" className={input} /></Field>
      <Field label="Company (optional)"><input name="company" maxLength={120} autoComplete="organization" className={input} /></Field>
      <Field label="Email"><input name="email" type="email" required maxLength={255} autoComplete="email" className={input} /></Field>
      <Field label="Phone"><input name="phone" type="tel" required minLength={7} maxLength={30} autoComplete="tel" className={input} /></Field>
      <Field label="Event date"><input name="event_date" type="date" required className={input} /></Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Start time"><input name="start_time" type="time" className={input} /></Field>
        <Field label="End time"><input name="end_time" type="time" className={input} /></Field>
      </div>
      <Field label="Number of guests"><input name="party_size" type="number" inputMode="numeric" min={1} max={2000} required className={input} /></Field>
      <Field label="Type of event">
        <select name="event_type" defaultValue="" required className={input}>
          <option value="" disabled>Choose one</option>
          {EVENT_TYPES.map((t) => <option key={t}>{t}</option>)}
        </select>
      </Field>
      <Field label="Space">
        <select name="space" value={space} onChange={(e) => onSpaceChange(e.target.value)} className={input}>
          <option>Not sure yet</option>
          {spaces.map((s) => <option key={s.name}>{spaceOption(s)}</option>)}
        </select>
      </Field>
      <Field label="Budget (optional)"><input name="budget" maxLength={80} placeholder="For example $2,000" className={input} /></Field>
      <Checks legend="Food and drinks" name="food" options={FOOD_OPTIONS} />
      <Checks legend="TV or microphone needs" name="av" options={["TV or big screen", "Microphone"]} />
      <Field label="Notes (optional)" className="md:col-span-2">
        <textarea name="notes" rows={4} maxLength={1000} className={`${input} h-auto resize-none py-2`} />
      </Field>
      {error && <p role="alert" className="text-sm text-red-400 md:col-span-2"><TextWithCallLink text={error} /></p>}
      <div className="flex flex-col gap-4 md:col-span-2 md:flex-row md:items-center md:justify-between">
        <RequestNote className="max-w-sm" />
        <button
          type="submit"
          disabled={!ready || status === "busy"}
          className="inline-flex h-12 shrink-0 items-center justify-center gap-2 bg-accent px-10 text-sm font-bold uppercase tracking-widest text-primary-foreground transition hover:brightness-110 disabled:opacity-60"
        >
          {status === "busy" && <Loader2 className="size-4 animate-spin" />}
          {status === "busy" ? "Sending…" : "Request a quote"}
        </button>
      </div>
    </form>
  );
}

function Field({ label, className = "", children }: { label: string; className?: string; children: ReactNode }) {
  return (
    <label className={`block ${className}`}>
      <span className="mb-2 block text-sm text-foreground/80">{label}</span>
      {children}
    </label>
  );
}

function Checks({ legend, name, options }: { legend: string; name: string; options: string[] }) {
  return (
    <fieldset>
      <legend className="mb-2 text-sm text-foreground/80">{legend}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => (
          <label key={o} className="inline-flex min-h-11 cursor-pointer items-center gap-2 border border-border bg-background px-3 text-sm has-[:checked]:border-accent has-[:checked]:text-accent">
            <input type="checkbox" name={name} value={o} className="size-4 accent-accent" /> {o}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

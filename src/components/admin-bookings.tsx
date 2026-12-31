import { useMemo, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Check, ChevronLeft, ChevronRight, Loader2, Mail, MessageCircle, Pencil, Phone, Plus, StickyNote, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { db, ListState, UpgradeNotice, useActions, usePanel, useRows, type List } from "@/components/admin-data";
import { BulkBar, BulkButton, DownloadButton, EntryForm, field, PickBox, usePicked, type Picked } from "@/components/admin-list";
import { DateInput, EditOnly, FilterBar, IconBtn, Input, SearchInput, Select, SelectField, SubTab, Textarea, useCan } from "@/components/admin-ui";
import type { BOOKING_TABS } from "@/lib/admin-search";
import {
  BOOKING_TABLE, bookingReport, dayTotals, joinTime, onDay, showTime, sourceLabel, SOURCES, splitTime, statusLabel, STATUSES, toBooking,
  type Bar, type Booking, type BookingKind, type BookingStatus,
} from "@/lib/bookings";
import { emailBookingGuest } from "@/lib/bookings.functions";
import { telHref } from "@/lib/business-info";
import { usePartySpaces } from "@/lib/content";
import { sendCustomerConfirmation } from "@/lib/notify.functions";
import { mergeSpaces, spaceOption } from "@/lib/party";
import { problem } from "@/lib/problem";
import { addDays, shortDay, venueDay, venueStamp, weekOf } from "@/lib/venue-day";

type Tab = (typeof BOOKING_TABS)[number];

const LOOK: Record<BookingStatus, string> = {
  new: "border-accent bg-accent text-primary-foreground",
  confirmed: "border-emerald-500/60 text-emerald-400",
  seated: "border-violet-400/60 text-violet-300",
  no_show: "border-amber-500/60 text-amber-400",
  declined: "border-red-500/60 text-red-400",
  cancelled: "border-red-500/60 text-red-400",
  handled: "border-border text-muted-foreground",
};
const button = "inline-flex items-center gap-1.5 border border-border px-3 h-9 text-xs font-bold uppercase tracking-widest hover:border-accent hover:text-accent disabled:opacity-50";
const primary = "inline-flex items-center gap-1.5 bg-accent px-3 h-9 text-xs font-bold uppercase tracking-widest text-primary-foreground hover:brightness-110 disabled:opacity-50";
const plural = (n: number, one: string) => `${n} ${n === 1 ? one : `${one}s`}`;

/* ---------- Loading ---------- */

/** Table bookings, events or both, for the given days ("" = no limit). */
function useBookings(kinds: "table" | "space" | "both", from = "", to = "", live = true): List<Booking> {
  const range = (column: string) => (q: any) => {
    const a = from ? q.gte(column, from) : q;
    return (to ? a.lte(column, to) : a).order("created_at", { ascending: false });
  };
  const key = `${from}/${to}`;
  const tables = useRows<any>("reservations", range("date"), { live, key, skip: kinds === "space" });
  const spaces = useRows<any>("space_reservations", range("event_date"), { live, key, skip: kinds === "table" });
  const rows = useMemo(() => [...tables.rows.map((r) => toBooking("table", r)), ...spaces.rows.map((r) => toBooking("space", r))], [tables.rows, spaces.rows]);
  return { rows, loading: tables.loading || spaces.loading, error: tables.error || spaces.error };
}

/* ---------- Changing a booking and telling the guest ---------- */

const TELLS: BookingStatus[] = ["confirmed", "declined", "cancelled"];

function useBookingActions() {
  const { refresh } = usePanel();
  const emailGuest = useServerFn(emailBookingGuest);
  const whatsapp = useServerFn(sendCustomerConfirmation);
  const [busy, setBusy] = useState<string | null>(null);

  const during = async <T,>(b: Booking, work: () => Promise<T>): Promise<T> => {
    setBusy(b.id);
    try { return await work(); } finally { setBusy(null); }
  };

  /** Emails the guest what is saved now, and says in `before …` how it went. */
  const email = async (b: Booking, before: string, { message, changed }: { message?: string; changed?: boolean } = {}) => {
    const call = b.phone ? ` Please call ${b.phone}.` : "";
    try {
      const r = await emailGuest({ data: { kind: b.kind, id: b.id, message, changed } });
      if (r.sent) toast.success(`${before} Email sent to ${r.to}.`, { duration: 7000 });
      else toast.warning(`${before} ${{ "no-email": `There is no email address, so the guest does not know yet.${call}`, past: "No email was sent, because the date has passed.", failed: `The email could not be sent.${call}` }[r.why]}`, { duration: 12_000 });
    } catch (e) {
      toast.warning(`${before} The email could not be sent. ${problem(e)}`, { duration: 12_000 });
    }
    refresh();
  };

  const setStatus = (b: Booking, status: BookingStatus, tell?: { message?: string }): Promise<boolean> => during(b, async () => {
    // Only from the status that was on screen: two people answering at once must not send the guest two emails.
    const { data, error } = await db.from(BOOKING_TABLE[b.kind]).update({ status }).eq("id", b.id).eq("status", b.status).select("id");
    refresh();
    if (error || !data.length) {
      toast.error(error ? problem(error) : "Not saved. Someone else may have just changed this booking, or your role does not allow it.");
      return false;
    }
    const now = { ...b, status }, done = `${b.name}: ${statusLabel(status, b.kind)}.`;
    if (tell) await email(now, done, tell);
    else if (TELLS.includes(status) && b.email && b.date >= venueDay()) toast.success(`${done} The guest was not told.`, { duration: 10_000, action: { label: "Email guest", onClick: () => void email(now, done) } });
    else toast.success(done, { action: { label: "Undo", onClick: () => void setStatus(now, b.status) } });
    return true;
  });

  const openWhatsApp = (b: Booking) => during(b, async () => {
    try {
      const r = await whatsapp({ data: { kind: b.kind, id: b.id } });
      if (r.sent) toast.success(`WhatsApp message sent to ${b.name} (${b.phone}).`);
      else if (r.fallbackUrl) { window.open(r.fallbackUrl, "_blank", "noopener,noreferrer"); toast("Opened WhatsApp with the message ready to send."); }
      else toast.warning(`WhatsApp can't use ${b.phone || "this booking"} because its country code is missing or it is incomplete. Please email or call ${b.name} instead.`, { duration: 10_000 });
    } catch (e) { toast.error(problem(e)); }
  });

  return { busy, setStatus, email, openWhatsApp };
}

/** Everything the cards need, with the windows they open. */
function useDesk() {
  const act = useBookingActions();
  const [editing, setEditing] = useState<Booking | null>(null);
  const [refusing, setRefusing] = useState<{ b: Booking; status: "declined" | "cancelled" } | null>(null);
  const windows = (
    <>
      {editing && <BookingForm key={editing.id} kind={editing.kind} row={editing} email={act.email} onClose={() => setEditing(null)} />}
      {refusing && (
        <EntryForm title={refusing.status === "declined" ? "Decline request" : "Cancel booking"} label={refusing.status === "declined" ? "Decline" : "Cancel booking"} onClose={() => setRefusing(null)}
          onSave={(fd) => act.setStatus(refusing.b, refusing.status, fd.has("tell") ? { message: field(fd, "message") } : undefined)}>
          <p className="text-sm">{refusing.b.name}, {plural(refusing.b.guests, "guest")}, {shortDay(refusing.b.date)}{refusing.b.time && `, ${showTime(refusing.b.time)}`}</p>
          <Textarea name="message" label="A note for the guest (optional)" placeholder="We are full that evening, but have a table at 9 PM." maxLength={1000} />
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="tell" defaultChecked={!!refusing.b.email} disabled={!refusing.b.email} className="accent-accent" /> {refusing.b.email ? `Email ${refusing.b.email}` : "There is no email address, please call the guest"}</label>
        </EntryForm>
      )}
    </>
  );
  return { ...act, windows, edit: setEditing, refuse: (b: Booking, status: "declined" | "cancelled") => setRefusing({ b, status }) };
}
type Desk = ReturnType<typeof useDesk>;

/* ---------- One booking ---------- */

function BookingCard({ b, desk, picked, day }: { b: Booking; desk: Desk; picked?: Picked; /** In a day's list: the time leads. */ day?: boolean }) {
  const { canEdit, canDelete } = useCan();
  const act = useActions();
  const busy = desk.busy === b.id;
  const today = venueDay();
  const over = ["declined", "cancelled", "no_show"].includes(b.status);
  return (
    <article className="grid gap-3 border-b border-border/60 p-3 last:border-b-0 sm:p-4 md:grid-cols-[minmax(0,1fr)_auto] md:gap-6">
      <div className="flex min-w-0 gap-2">
        {picked && (canEdit || canDelete) && <PickBox checked={picked.has(b.id)} onChange={() => picked.toggle(b.id)} label={`Select ${b.name}`} />}
        {day && <p className={`w-20 shrink-0 font-display text-xl leading-7 ${over ? "text-muted-foreground" : "text-accent"}`}>{showTime(b.time)}</p>}
        <div className="min-w-0 space-y-1 text-sm">
          <p className="leading-7"><span className="text-base font-bold">{b.name}</span> <span className="text-muted-foreground">· {plural(b.guests, "guest")}{b.space && ` · ${b.space}`}</span></p>
          {!day && <p>{shortDay(b.date, today)}{b.time && ` · ${showTime(b.time)}`}</p>}
          <p className="flex flex-wrap gap-x-4 gap-y-1 text-muted-foreground">
            {b.phone && <a href={telHref(b.phone)} className="inline-flex items-center gap-1.5 hover:text-accent"><Phone className="size-3.5" /> {b.phone}</a>}
            {b.email && <a href={`mailto:${b.email}`} className="inline-flex min-w-0 items-center gap-1.5 hover:text-accent"><Mail className="size-3.5 shrink-0" /> <span className="truncate">{b.email}</span></a>}
          </p>
          {b.request && <p className="max-w-xl whitespace-pre-wrap break-words border-l-2 border-accent pl-2 text-foreground/80">{b.request}</p>}
          {b.note && <p className="flex max-w-xl gap-1.5 whitespace-pre-wrap break-words text-amber-300"><StickyNote className="mt-0.5 size-3.5 shrink-0" aria-label="Staff note" /> {b.note}</p>}
          <p className="text-xs text-muted-foreground">
            {b.source === "website" ? "Website" : sourceLabel(b.source)}, {venueStamp(b.created_at)}
            {b.status_at && b.status !== "new" && ` · ${statusLabel(b.status, b.kind)} by ${b.status_by ?? "someone"}, ${venueStamp(b.status_at)}`}
            {b.emailed_at && ` · Guest emailed "${b.emailed}", ${venueStamp(b.emailed_at)}`}
          </p>
        </div>
      </div>
      <div className="flex flex-wrap content-start items-center gap-2 md:max-w-sm md:justify-end">
        {busy && <Loader2 className="size-4 animate-spin text-accent" />}
        {canEdit ? (
          <select value={b.status} disabled={busy} aria-label={`Status of ${b.name}`} onChange={(e) => void desk.setStatus(b, e.target.value as BookingStatus)}
            className={`h-9 border px-2 text-xs font-bold uppercase tracking-wider outline-none focus:ring-1 focus:ring-accent [&>option]:bg-background [&>option]:text-foreground ${LOOK[b.status] ?? LOOK.handled} ${b.status === "new" ? "" : "bg-transparent"}`}>
            {STATUSES.includes(b.status) || <option value={b.status}>{b.status}</option>}
            {STATUSES.map((s) => <option key={s} value={s}>{statusLabel(s, b.kind)}</option>)}
          </select>
        ) : <span className={`border px-2 py-1 text-xs font-bold uppercase tracking-wider ${LOOK[b.status] ?? LOOK.handled}`}>{statusLabel(b.status, b.kind)}</span>}
        <EditOnly>
          {b.status === "new" && <>
            <button type="button" disabled={busy} onClick={() => void desk.setStatus(b, "confirmed", {})} className={primary}><Check className="size-3.5" /> Confirm</button>
            <button type="button" disabled={busy} onClick={() => desk.refuse(b, "declined")} className={button}><X className="size-3.5" /> Decline</button>
          </>}
          {b.status === "confirmed" && (b.date <= today ? <>
            <button type="button" disabled={busy} onClick={() => void desk.setStatus(b, "seated")} className={primary}><Check className="size-3.5" /> {statusLabel("seated", b.kind)}</button>
            <button type="button" disabled={busy} onClick={() => void desk.setStatus(b, "no_show")} className={button}>No-show</button>
          </> : <button type="button" disabled={busy} onClick={() => desk.refuse(b, "cancelled")} className={button}><X className="size-3.5" /> Cancel</button>)}
          {!over && b.phone && <button type="button" disabled={busy} onClick={() => void desk.openWhatsApp(b)} title="Send a WhatsApp message to the guest" className={button}><MessageCircle className="size-3.5" /> WhatsApp</button>}
        </EditOnly>
        <span className="whitespace-nowrap">
          <IconBtn label={`Edit ${b.name}`} onClick={() => desk.edit(b)}><Pencil className="size-3.5" /></IconBtn>
          <IconBtn label={`Delete ${b.name}`} danger onClick={() => void act.remove(BOOKING_TABLE[b.kind], [b.id], b.name)}><Trash2 className="size-3.5" /></IconBtn>
        </span>
      </div>
    </article>
  );
}

/** Adds a booking from the phone or the door, or changes one. */
function BookingForm({ kind, row, day, email, onClose }: { kind: BookingKind; row?: Booking; day?: string; email: ReturnType<typeof useBookingActions>["email"]; onClose: () => void }) {
  const { upgraded } = usePanel();
  const act = useActions();
  const spaces = mergeSpaces(usePartySpaces());
  const [id] = useState(() => row?.id ?? crypto.randomUUID()); // known beforehand, so that the guest can be emailed right after adding
  const [guestEmail, setGuestEmail] = useState(row?.email ?? "");
  const times = kind === "space" ? splitTime(row?.request ?? "") : null;

  const save = async (fd: FormData) => {
    const text = (n: string) => field(fd, n);
    const values = {
      name: text("name"), phone: text("phone"), email: text("email"), party_size: Number(text("guests")),
      ...(kind === "table"
        ? { date: text("date"), time: text("time"), special_requests: text("request") || null }
        : { event_date: text("date"), space: text("space"), message: joinTime(text("time"), text("end"), text("request")) || null }),
      ...(fd.has("note") ? { staff_note: text("note") } : {}),
      ...(row ? {} : { id, status: text("status"), source: text("source") }),
    };
    const done = await act.put(BOOKING_TABLE[kind], row?.id, values, row ? `${values.name}: changes saved.` : `${values.name}: booking added.`);
    const status = row?.status ?? values.status;
    if (done && fd.has("tell") && status === "confirmed") {
      void email({ ...toBooking(kind, { ...values, id, status }), id }, `${values.name}:`, { changed: !!row });
    }
    return done;
  };

  return (
    <EntryForm title={row ? "Edit booking" : kind === "table" ? "Add table booking" : "Add event booking"} label={row ? "Save" : "Add booking"} onClose={onClose} onSave={save}>
      <Input name="name" label="Name" defaultValue={row?.name} required maxLength={200} autoFocus={!row} />
      <div className="grid grid-cols-2 gap-3">
        <Input name="phone" label="Phone" type="tel" defaultValue={row?.phone} maxLength={40} />
        <Input name="guests" label="Guests" type="number" min={1} max={1000} defaultValue={row?.guests} required />
        <Input name="date" label="Date" type="date" defaultValue={row?.date ?? day ?? venueDay()} required />
        <Input name="time" label={kind === "table" ? "Time" : "Starts"} type="time" defaultValue={times ? times.start : row?.time ?? "19:00"} required={kind === "table"} />
        {times && <Input name="end" label="Ends" type="time" defaultValue={times.end} />}
        {kind === "space" && <>
          <Input name="space" label="Space" list="spaces" defaultValue={row?.space} required maxLength={200} />
          <datalist id="spaces">{spaces.map((s) => <option key={s.name} value={spaceOption(s)} />)}</datalist>
        </>}
      </div>
      <Input name="email" label="Email (for the confirmation)" type="email" value={guestEmail} onChange={(e) => setGuestEmail(e.target.value)} maxLength={320} />
      <Textarea name="request" label={kind === "table" ? "What the guest asked for" : "Details"} defaultValue={times ? times.rest : row?.request} maxLength={kind === "table" ? 2000 : 3900} />
      {upgraded && <Textarea name="note" label="Staff note (guests never see this)" defaultValue={row?.note} maxLength={2000} rows={2} />}
      {!row && (
        <div className="grid grid-cols-2 gap-3">
          <SelectField name="status" label="Status" defaultValue="confirmed" options={(["confirmed", "seated", "new"] as const).map((s) => ({ value: s, label: statusLabel(s, kind) }))} />
          <SelectField name="source" label="Came in by" options={SOURCES} />
        </div>
      )}
      {(!row || row.status === "confirmed") && guestEmail.includes("@") && (
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="tell" defaultChecked={!row} className="accent-accent" /> {row ? "Email the guest the new details" : "Email the guest a confirmation"}</label>
      )}
    </EntryForm>
  );
}

function AddBooking({ kind, day, desk }: { kind: BookingKind; day?: string; desk: Desk }) {
  const { upgraded } = usePanel();
  const [open, setOpen] = useState(false);
  if (!upgraded) return null;
  return (
    <EditOnly>
      <button type="button" onClick={() => setOpen(true)} className="inline-flex items-center gap-2 bg-accent px-4 h-10 text-xs font-bold uppercase tracking-widest text-primary-foreground hover:brightness-110"><Plus className="size-3.5" /> Add booking</button>
      {open && <BookingForm kind={kind} day={day} email={desk.email} onClose={() => setOpen(false)} />}
    </EditOnly>
  );
}

/* ---------- All requests ---------- */

export function BookingList({ kind }: { kind: BookingKind }) {
  const list = useBookings(kind);
  const desk = useDesk();
  const act = useActions();
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("all");
  const [space, setSpace] = useState("all");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const spaces = useMemo(() => [...new Set(list.rows.map((b) => b.space))].sort(), [list.rows]);
  const term = q.trim().toLowerCase();
  const rows = list.rows.filter((b) => (status === "all" || b.status === status) && (space === "all" || b.space === space) && (!from || b.date >= from) && (!to || b.date <= to)
    && (!term || `${b.name} ${b.email} ${b.phone} ${b.note}`.toLowerCase().includes(term)));
  const picked = usePicked(rows.map((b) => b.id));
  const mark = async (to: BookingStatus) => { if (await act.update(BOOKING_TABLE[kind], picked.list, { status: to }, `${plural(picked.list.length, "booking")} set to ${statusLabel(to, kind)}. Guests were not emailed.`)) picked.clear(); };

  return (
    <div className="space-y-4">
      <FilterBar>
        <SearchInput value={q} onChange={setQ} placeholder="Search name, email, phone, note…" />
        <Select value={status} onChange={setStatus} label="Status" options={[{ value: "all", label: "All statuses" }, ...STATUSES.map((s) => ({ value: s, label: statusLabel(s, kind) }))]} />
        {kind === "space" && <Select value={space} onChange={setSpace} label="Space" options={[{ value: "all", label: "All spaces" }, ...spaces.map((s) => ({ value: s, label: s }))]} />}
        <DateInput value={from} onChange={setFrom} label="From" />
        <DateInput value={to} onChange={setTo} label="To" />
        <DownloadButton name={kind === "table" ? "table-bookings" : "event-bookings"}
          head={["Date", "Time", "Name", "Guests", ...(kind === "space" ? ["Space"] : []), "Phone", "Email", "Status", "Came in by", "Guest's request", "Staff note", "Received"]}
          rows={() => rows.map((b) => [b.date, b.time, b.name, b.guests, ...(kind === "space" ? [b.space] : []), b.phone, b.email, statusLabel(b.status, kind), sourceLabel(b.source), b.request, b.note, venueStamp(b.created_at)])} />
        <AddBooking kind={kind} desk={desk} />
      </FilterBar>
      <ListState list={list} empty="No bookings match." count={rows.length}>
        <div className="border border-border bg-surface/40">{rows.map((b) => <BookingCard key={b.id} b={b} desk={desk} picked={picked} />)}</div>
        <BulkBar picked={picked}>
          <EditOnly>
            <Select value="" onChange={(v) => void mark(v as BookingStatus)} label="Set status of the selected bookings" options={[{ value: "", label: "Set status…" }, ...STATUSES.map((s) => ({ value: s, label: statusLabel(s, kind) }))]} />
            <BulkButton onClick={() => void mark("handled")}><Check className="size-3.5" /> Handled</BulkButton>
          </EditOnly>
          <BulkButton danger onClick={async () => { if (await act.remove(BOOKING_TABLE[kind], picked.list, rows.find((b) => b.id === picked.list[0])!.name)) picked.clear(); }}><Trash2 className="size-3.5" /> Delete</BulkButton>
          <button type="button" onClick={picked.toggleAll} className="px-3 h-9 text-xs hover:text-accent">{picked.all ? "Select none" : `Select all ${rows.length}`}</button>
        </BulkBar>
      </ListState>
      {desk.windows}
    </div>
  );
}

/* ---------- Tonight and the week ---------- */

function Tile({ label, value, hint }: { label: string; value: React.ReactNode; hint?: string }) {
  return (
    <div className="border border-border bg-surface/40 p-4">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-1 font-display text-3xl sm:text-4xl">{value}</p>
      {hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

function Steps({ back, next, onBack, onNext, children }: { back: string; next: string; onBack: () => void; onNext: () => void; children: React.ReactNode }) {
  const arrow = "grid size-10 shrink-0 place-items-center border border-border hover:border-accent hover:text-accent";
  return (
    <div className="flex flex-wrap items-center gap-2">
      <button type="button" aria-label={back} onClick={onBack} className={arrow}><ChevronLeft className="size-4" /></button>
      <button type="button" aria-label={next} onClick={onNext} className={arrow}><ChevronRight className="size-4" /></button>
      {children}
    </div>
  );
}

function DayView({ day, setDay }: { day: string; setDay: (d: string) => void }) {
  const list = useBookings("both", day, day);
  const desk = useDesk();
  const today = venueDay();
  const rows = onDay(list.rows, day);
  const sum = dayTotals(rows);
  return (
    <div className="space-y-4">
      <Steps back="Day before" next="Day after" onBack={() => setDay(addDays(day, -1))} onNext={() => setDay(addDays(day, 1))}>
        <h2 className="mr-auto pl-1 font-display text-2xl uppercase">{day === today ? "Tonight, " : ""}{shortDay(day, today)}</h2>
        {day !== today && <button type="button" onClick={() => setDay(today)} className={`${button} h-10`}>Back to tonight</button>}
        <input type="date" aria-label="Go to a date" value={day} onChange={(e) => { if (e.target.value) setDay(e.target.value); }} className="h-10 border border-border bg-background px-3 text-sm outline-none focus:border-accent" />
        <AddBooking kind="table" day={day} desk={desk} />
      </Steps>
      {!list.loading && (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <Tile label="Guests expected" value={sum.guests} hint={plural(sum.bookings, "booking")} />
          <Tile label="Already seated" value={sum.seated} hint="guests" />
          <Tile label="Still to answer" value={sum.waiting} hint={sum.waiting === 1 ? "new request" : "new requests"} />
          <Tile label="Events" value={rows.filter((b) => b.kind === "space").length} hint="in a private space" />
        </div>
      )}
      <ListState list={list} empty="No bookings for this day." count={rows.length}>
        <div className="border border-border bg-surface/40">{rows.map((b) => <BookingCard key={b.id} b={b} desk={desk} day />)}</div>
      </ListState>
      {desk.windows}
    </div>
  );
}

const DOT: Record<string, string> = { new: "bg-accent", confirmed: "bg-emerald-400", seated: "bg-violet-400", no_show: "bg-amber-400" };

function WeekView({ day, setDay, openDay }: { day: string; setDay: (d: string) => void; openDay: (d: string) => void }) {
  const days = weekOf(day), today = venueDay();
  const list = useBookings("both", days[0], days[6]);
  const desk = useDesk();
  const { canEdit } = useCan();
  return (
    <div className="space-y-4">
      <Steps back="Week before" next="Week after" onBack={() => setDay(addDays(day, -7))} onNext={() => setDay(addDays(day, 7))}>
        <h2 className="mr-auto pl-1 font-display text-2xl uppercase">{shortDay(days[0], today)} to {shortDay(days[6], today)}</h2>
        {!days.includes(today) && <button type="button" onClick={() => setDay(today)} className={`${button} h-10`}>This week</button>}
      </Steps>
      <ListState list={list} empty="" count={1}>
        <div className="grid gap-2 lg:grid-cols-7">
          {days.map((d) => {
            const rows = onDay(list.rows, d), guests = rows.reduce((n, b) => n + b.guests, 0);
            return (
              <section key={d} aria-label={shortDay(d, today)} className={`min-w-0 border bg-surface/40 ${d === today ? "border-accent" : "border-border"} ${rows.length ? "" : "max-lg:opacity-60"}`}>
                <button type="button" onClick={() => openDay(d)} className="flex w-full items-baseline justify-between gap-2 border-b border-border/60 px-3 py-2 text-left hover:text-accent lg:block">
                  <span className="block font-bold">{shortDay(d, d)}</span>
                  <span className="block text-xs text-muted-foreground">{rows.length ? `${plural(rows.length, "booking")}, ${plural(guests, "guest")}` : "No bookings"}</span>
                </button>
                {rows.length > 0 && <ul className="p-1">
                  {rows.map((b) => (
                    <li key={b.id}>
                      <button type="button" onClick={() => (canEdit ? desk.edit(b) : openDay(d))} className="flex w-full items-baseline gap-2 px-2 py-1.5 text-left text-sm hover:bg-muted/40">
                        <span className={`size-2 shrink-0 rounded-full ${DOT[b.status] ?? "bg-muted-foreground"}`} title={statusLabel(b.status, b.kind)} />
                        <span className="min-w-0"><span className="block text-xs text-muted-foreground">{showTime(b.time)} · {plural(b.guests, "guest")}</span><span className="block truncate">{b.name}</span>{b.space && <span className="block truncate text-xs text-muted-foreground">{b.space}</span>}</span>
                      </button>
                    </li>
                  ))}
                </ul>}
              </section>
            );
          })}
        </div>
      </ListState>
      <p className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
        {(["new", "confirmed", "seated", "no_show", "handled"] as const).map((s) => <span key={s} className="inline-flex items-center gap-1.5"><span className={`size-2 rounded-full ${DOT[s] ?? "bg-muted-foreground"}`} /> {statusLabel(s, "table")}</span>)}
      </p>
      {desk.windows}
    </div>
  );
}

/* ---------- Reports ---------- */

function Bars({ title, bars }: { title: string; bars: Bar[] }) {
  const most = Math.max(1, ...bars.map((b) => b.value));
  return (
    <figure className="border border-border bg-surface/40 p-4 sm:p-5">
      <figcaption className="mb-4 font-display text-xl uppercase">{title}</figcaption>
      <ul className="space-y-1.5">
        {bars.map((b) => (
          <li key={b.name} title={`${b.name}: ${plural(b.value, "booking")}`} className="group grid grid-cols-[3.5rem_minmax(0,1fr)] items-center gap-3 text-xs">
            <span className="text-right text-muted-foreground">{b.label}</span>
            <span className="flex items-center gap-2 border-l border-border">
              <span className="h-5 rounded-r bg-accent transition group-hover:brightness-125" style={{ width: `calc((100% - 2.5rem) * ${b.value / most})` }} />
              <span className="tabular-nums">{b.value}</span>
            </span>
          </li>
        ))}
      </ul>
    </figure>
  );
}

function Reports() {
  const [days, setDays] = useState("90");
  const [kind, setKind] = useState<BookingKind>("table");
  const list = useBookings(kind, days === "0" ? "" : addDays(venueDay(), 1 - Number(days)), venueDay(), false);
  const r = bookingReport(list.rows, Number(days));
  return (
    <div className="space-y-4">
      <FilterBar>
        <Select value={days} onChange={setDays} label="Period" options={[{ value: "30", label: "Last 30 days" }, { value: "90", label: "Last 90 days" }, { value: "365", label: "Last 12 months" }, { value: "0", label: "Everything" }]} />
        <Select value={kind} onChange={(v) => setKind(v as BookingKind)} label="Bookings" options={[{ value: "table", label: "Tables" }, { value: "space", label: "Events" }]} />
        <p className="flex-1 self-center text-xs text-muted-foreground">Counted by the date of the visit, up to today. Declined and cancelled bookings are left out of the charts.</p>
      </FilterBar>
      <ListState list={list} empty="No bookings in this period." count={r.statuses.length}>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <Tile label="Bookings" value={r.total} hint={`${r.phone} by phone or in person`} />
          <Tile label="Guests" value={r.guests} hint="booked in total" />
          <Tile label="Average party" value={r.average} hint="guests per booking" />
          <Tile label="No-shows" value={r.noShow === null ? "-" : `${r.noShow}%`} hint={r.noShow === null ? `Mark guests as ${statusLabel("seated", kind)} or No-show to see this` : `of ${plural(r.marked, "booking")} marked`} />
        </div>
        {r.total > 0 && (
          <div className="grid items-start gap-4 lg:grid-cols-2">
            <Bars title={`Busiest day: ${r.busiestDay}`} bars={r.days} />
            {r.hours.length > 0 && <Bars title={`Busiest time: ${r.busiestHour}`} bars={r.hours} />}
          </div>
        )}
        <section className="border border-border bg-surface/40 p-4 sm:p-5">
          <h3 className="mb-3 font-display text-xl uppercase">How they ended</h3>
          <dl className="grid gap-x-8 gap-y-2 text-sm sm:grid-cols-2 lg:grid-cols-4">
            {r.statuses.map((s) => <div key={s.status} className="flex justify-between gap-4 border-b border-border/60 pb-2"><dt className="text-muted-foreground">{statusLabel(s.status, kind)}</dt><dd className="tabular-nums">{s.count}</dd></div>)}
          </dl>
        </section>
      </ListState>
    </div>
  );
}

/* ---------- The page ---------- */

export function BookingsPage({ tab, onTab, admin }: { tab: Tab; onTab: (t: string) => void; admin: boolean }) {
  const { upgraded, counts } = usePanel();
  const [day, setDay] = useState(venueDay);
  const tabs: [Tab, string][] = [["requests", counts.reservations ? `All requests (${counts.reservations} new)` : "All requests"], ["tonight", "Tonight"], ["week", "Week"], ["reports", "Reports"]];
  return (
    <div className="space-y-6">
      {admin && upgraded === false && <UpgradeNotice />}
      <div className="flex overflow-x-auto border-b border-border [scrollbar-width:none]">
        {tabs.map(([id, label]) => <SubTab key={id} active={tab === id} onClick={() => { if (id === "tonight") setDay(venueDay()); onTab(id); }} label={label} />)}
      </div>
      {tab === "requests" && <BookingList kind="table" />}
      {tab === "tonight" && <DayView day={day} setDay={setDay} />}
      {tab === "week" && <WeekView day={day} setDay={setDay} openDay={(d) => { setDay(d); onTab("tonight"); }} />}
      {tab === "reports" && <Reports />}
    </div>
  );
}

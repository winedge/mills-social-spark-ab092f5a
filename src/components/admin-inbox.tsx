import { useState } from "react";
import { Check, FileText, Mail, Plus, RotateCcw, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { ListState, UpgradeNotice, useActions, usePanel, useRows } from "@/components/admin-data";
import { BulkButton, ContentList, DataList, DownloadButton, EntryForm, field } from "@/components/admin-list";
import { EditOnly, FilterBar, IconBtn, Input, SearchInput, Select, Textarea, useCan } from "@/components/admin-ui";
import { telHref } from "@/lib/business-info";
import { problem } from "@/lib/problem";
import { venueStamp } from "@/lib/venue-day";

/* What people send in: messages, newsletter sign-ups, Wi-Fi guests and job applications. And what was deleted. */

const newestFirst = (q: any) => q.order("created_at", { ascending: false });
const small = "inline-flex items-center gap-1.5 px-3 h-8 text-[10px] font-bold uppercase tracking-widest border border-border hover:border-accent hover:text-accent";
const Stamp = ({ at }: { at: string }) => <span className="whitespace-nowrap text-xs text-muted-foreground">{venueStamp(at)}</span>;

async function copyEmails(emails: string[]) {
  try { await navigator.clipboard.writeText(emails.join(", ")); toast.success(`${emails.length} email addresses copied.`); }
  catch { toast.error("The browser did not allow copying. Use Download instead."); }
}

type MessageRow = { id: string; name: string; email: string; phone: string; subject: string; message: string; status: string; created_at: string };

export function MessagesSection() {
  const list = useRows<MessageRow>("contact_messages", newestFirst, { live: true });
  const act = useActions();
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("all");
  const term = q.trim().toLowerCase();
  const rows = list.rows.filter((r) => (status === "all" || r.status === status) && `${r.name} ${r.email} ${r.subject} ${r.message}`.toLowerCase().includes(term));
  const mark = (ids: string[], to: "new" | "handled") => act.update("contact_messages", ids, { status: to }, to === "handled" ? "Marked as handled." : "Marked as new again.");
  return (
    <div className="space-y-4">
      <FilterBar>
        <SearchInput value={q} onChange={setQ} placeholder="Search name, email or message…" />
        <Select value={status} onChange={setStatus} label="Status" options={[{ value: "all", label: "All statuses" }, { value: "new", label: "New" }, { value: "handled", label: "Handled" }]} />
      </FilterBar>
      <DataList<MessageRow> list={list} rows={rows} empty="No messages yet" name={(r) => r.name} minWidth="md:min-w-[820px]"
        columns={[
          { label: "From", cell: (r) => <><p className="font-bold">{r.name}</p><p className="text-xs text-muted-foreground">{r.email}</p>{r.phone && <a href={telHref(r.phone)} className="text-xs text-muted-foreground hover:text-accent">{r.phone}</a>}</> },
          { label: "Message", cell: (r) => <div className="min-w-0 max-w-md whitespace-pre-wrap break-words">{r.subject && <p className="font-medium">{r.subject}</p>}<p className="text-foreground/80">{r.message}</p></div> },
          { label: "Status", cell: (r) => <span className={`px-2 py-1 font-mono text-[10px] uppercase tracking-widest ${r.status === "new" ? "bg-accent text-primary-foreground" : "border border-border text-muted-foreground"}`}>{r.status}</span> },
          { label: "Received", cell: (r) => <Stamp at={r.created_at} /> },
        ]}
        actions={(r) => <span className="inline-flex items-center gap-1">
          <a href={`mailto:${r.email}`} className={small}><Mail className="size-3" /> Reply</a>
          <EditOnly>{r.status === "new"
            ? <button type="button" onClick={() => void mark([r.id], "handled")} className={small}><Check className="size-3" /> Handled</button>
            : <button type="button" onClick={() => void mark([r.id], "new")} className={small}><RotateCcw className="size-3" /> Reopen</button>}</EditOnly>
          <IconBtn label={`Delete the message from ${r.name}`} danger onClick={() => void act.remove("contact_messages", [r.id], `the message from ${r.name}`)}><Trash2 className="size-3.5" /></IconBtn>
        </span>}
        bulk={(p) => <>
          <BulkButton onClick={async () => { if (await mark(p.list, "handled")) p.clear(); }}><Check className="size-3.5" /> Handled</BulkButton>
          <BulkButton onClick={async () => { if (await mark(p.list, "new")) p.clear(); }}>New</BulkButton>
          <BulkButton danger onClick={async () => { if (await act.remove("contact_messages", p.list, "the message")) p.clear(); }}><Trash2 className="size-3.5" /> Delete</BulkButton>
        </>} />
    </div>
  );
}

type SubscriberRow = { id: string; email: string; source: string; created_at: string };

export function SubscribersSection() {
  const list = useRows<SubscriberRow>("newsletter_subscribers", newestFirst);
  const act = useActions();
  const [q, setQ] = useState("");
  const rows = list.rows.filter((r) => r.email.toLowerCase().includes(q.trim().toLowerCase()));
  return (
    <div className="space-y-4">
      <FilterBar>
        <SearchInput value={q} onChange={setQ} placeholder="Search email…" />
        <button type="button" onClick={() => void copyEmails(rows.map((r) => r.email))} className={`${small} h-10 px-4 text-xs`}>Copy all ({rows.length})</button>
        <DownloadButton name="newsletter" head={["Email", "Source", "Joined"]} rows={() => rows.map((r) => [r.email, r.source, venueStamp(r.created_at)])} />
      </FilterBar>
      <DataList<SubscriberRow> list={list} rows={rows} empty="No subscribers yet" name={(r) => r.email}
        columns={[
          { label: "Email", cell: (r) => <span className="break-all">{r.email}</span> },
          { label: "Source", wide: true, cell: (r) => r.source },
          { label: "Joined", cell: (r) => <Stamp at={r.created_at} /> },
        ]}
        actions={(r) => <IconBtn label={`Delete ${r.email}`} danger onClick={() => void act.remove("newsletter_subscribers", [r.id], r.email)}><Trash2 className="size-3.5" /></IconBtn>}
        bulk={(p) => <BulkButton danger onClick={async () => { if (await act.remove("newsletter_subscribers", p.list, "the subscriber")) p.clear(); }}><Trash2 className="size-3.5" /> Delete</BulkButton>} />
    </div>
  );
}

type WifiGuestRow = { id: string; first_name: string; last_name: string; email: string; marketing_consent: boolean; consent_text: string | null; consent_at: string | null; phone: string | null; birth_month: number | null; birth_day: number | null; sms_consent: boolean; sms_consent_text: string | null; sms_consent_at: string | null; created_at: string };
const birthday = (r: WifiGuestRow) => (r.birth_month && r.birth_day ? `${String(r.birth_month).padStart(2, "0")}/${String(r.birth_day).padStart(2, "0")}` : "");

function Consent({ yes, text, at }: { yes: boolean; text: string | null; at: string | null }) {
  return yes ? <div title={text ?? ""}><span className="text-xs font-bold text-accent">Yes</span>{at && <div><Stamp at={at} /></div>}</div> : <span className="text-xs text-muted-foreground">No</span>;
}

export function WifiGuestsSection() {
  const list = useRows<WifiGuestRow>("wifi_guests", newestFirst);
  const act = useActions();
  const [q, setQ] = useState("");
  const [optedOnly, setOptedOnly] = useState(false);
  const term = q.trim().toLowerCase();
  const rows = list.rows.filter((r) => (!optedOnly || r.marketing_consent || r.sms_consent) && `${r.first_name} ${r.last_name} ${r.email} ${r.phone ?? ""}`.toLowerCase().includes(term));
  const optedIn = list.rows.filter((r) => r.marketing_consent).map((r) => r.email);
  return (
    <div className="space-y-4">
      <FilterBar>
        <SearchInput value={q} onChange={setQ} placeholder="Search name, email or phone…" />
        <label className="flex items-center gap-2 px-3 h-10 border border-border text-xs">
          <input type="checkbox" checked={optedOnly} onChange={(e) => setOptedOnly(e.target.checked)} className="accent-accent" /> Opted in only
        </label>
        <button type="button" onClick={() => void copyEmails(optedIn)} className={`${small} h-10 px-4 text-xs`}>Copy email opt-ins ({optedIn.length})</button>
        <DownloadButton name="wifi-guests" head={["First name", "Last name", "Email", "Phone", "Birthday (MM/DD)", "Email opt-in", "Email consent wording", "Email consent time", "SMS opt-in", "SMS consent wording", "SMS consent time", "Signed in"]}
          rows={() => rows.map((r) => [r.first_name, r.last_name, r.email, r.phone, birthday(r), r.marketing_consent ? "Y" : "N", r.consent_text, r.consent_at, r.sms_consent ? "Y" : "N", r.sms_consent_text, r.sms_consent_at, r.created_at])} />
      </FilterBar>
      <DataList<WifiGuestRow> list={list} rows={rows} empty="No Wi-Fi guests yet" name={(r) => `${r.first_name} ${r.last_name}`} minWidth="md:min-w-[1000px]"
        columns={[
          { label: "Name", cell: (r) => `${r.first_name} ${r.last_name}` },
          { label: "Email", cell: (r) => r.email },
          { label: "Phone", cell: (r) => <span className="whitespace-nowrap">{r.phone ?? ""}</span> },
          { label: "Birthday", cell: birthday },
          { label: "Email opt-in", cell: (r) => <Consent yes={r.marketing_consent} text={r.consent_text} at={r.consent_at} /> },
          { label: "SMS opt-in", cell: (r) => <Consent yes={r.sms_consent} text={r.sms_consent_text} at={r.sms_consent_at} /> },
          { label: "Signed in", cell: (r) => <Stamp at={r.created_at} /> },
        ]}
        actions={(r) => <IconBtn label={`Delete ${r.first_name} ${r.last_name}`} danger onClick={() => void act.remove("wifi_guests", [r.id], `${r.first_name} ${r.last_name}`)}><Trash2 className="size-3.5" /></IconBtn>}
        bulk={(p) => <BulkButton danger onClick={async () => { if (await act.remove("wifi_guests", p.list, "the guest")) p.clear(); }}><Trash2 className="size-3.5" /> Delete</BulkButton>} />
    </div>
  );
}

/* Careers */

type JobRow = { id: string; title: string; department: string | null; type: string | null; location: string | null; description: string | null; is_active: boolean };

export function CareersSection() {
  const list = useRows<JobRow>("job_listings", newestFirst);
  const act = useActions();
  const [editing, setEditing] = useState<Partial<JobRow> | null>(null);
  return (
    <div className="space-y-4">
      <EditOnly><button type="button" onClick={() => setEditing({ is_active: true })} className="inline-flex items-center gap-2 px-4 h-10 bg-accent text-primary-foreground text-xs font-bold uppercase tracking-widest hover:brightness-110"><Plus className="size-3.5" /> New Listing</button></EditOnly>
      <ContentList<JobRow> table="job_listings" list={list} act={act} sort={false} field="is_active" empty="No job listings." name={(r) => r.title} onEdit={setEditing}
        columns={[
          { label: "Position", cell: (r) => <p className="font-medium">{r.title}</p> },
          { label: "Dept", wide: true, cell: (r) => r.department },
          { label: "Type", wide: true, cell: (r) => r.type },
        ]} />
      {editing && (
        <EntryForm title={editing.id ? "Edit Job Listing" : "New Job Listing"} onClose={() => setEditing(null)} onSave={(fd) => act.put("job_listings", editing.id, {
          title: field(fd, "title"), department: field(fd, "department"), type: field(fd, "type"), location: field(fd, "location"), description: field(fd, "description"), is_active: fd.has("is_active"),
        }, `${field(fd, "title")} saved.`)}>
          <Input name="title" label="Job Title" defaultValue={editing.title} required />
          <div className="grid grid-cols-2 gap-3">
            <Input name="department" label="Department" defaultValue={editing.department ?? ""} />
            <Input name="type" label="Type (Full-time, Part-time)" defaultValue={editing.type ?? ""} />
          </div>
          <Input name="location" label="Location" defaultValue={editing.location ?? ""} />
          <Textarea name="description" label="Description" rows={6} defaultValue={editing.description ?? ""} />
          <label className="flex items-center gap-2 h-10"><input type="checkbox" name="is_active" defaultChecked={editing.is_active} /> Active / visible</label>
        </EntryForm>
      )}
    </div>
  );
}

type ApplicationRow = { id: string; full_name: string; email: string; phone: string | null; resume_url: string | null; status: string; created_at: string; job_listings: { title: string } | null };
const APPLICATION: Record<string, string> = { pending: "Pending", reviewed: "Reviewed", rejected: "Rejected" };

export function ApplicationsSection() {
  const list = useRows<ApplicationRow>("job_applications", newestFirst, { live: true, select: "*, job_listings(title)" });
  const { canEdit } = useCan();
  const act = useActions();
  const [filter, setFilter] = useState("all");
  const rows = list.rows.filter((r) => filter === "all" || r.status === filter);
  const mark = (ids: string[], status: string, who: string) => act.update("job_applications", ids, { status }, `${who}: ${APPLICATION[status]}.`);
  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center gap-4 flex-wrap">
        <p className="text-sm text-muted-foreground">{rows.length} Applications</p>
        <div className="flex border border-border">
          {["all", ...Object.keys(APPLICATION)].map((f) => (
            <button key={f} type="button" onClick={() => setFilter(f)} className={`px-3 sm:px-4 h-9 text-[10px] font-bold uppercase tracking-widest border-r border-border last:border-r-0 ${filter === f ? "bg-accent text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}>{f}</button>
          ))}
        </div>
      </div>
      <DataList<ApplicationRow> list={list} rows={rows} empty="No applications yet" name={(r) => r.full_name} minWidth="md:min-w-[640px]"
        columns={[
          { label: "Candidate", cell: (r) => <>
            <p className="font-medium">{r.full_name}</p>
            <p className="flex flex-wrap gap-x-3 text-xs text-muted-foreground"><a href={`mailto:${r.email}`} className="hover:text-accent">{r.email}</a>{r.phone && <a href={telHref(r.phone)} className="hover:text-accent">{r.phone}</a>}</p>
          </> },
          { label: "Position", cell: (r) => <span className="text-accent">{r.job_listings?.title || "General Application"}</span> },
          { label: "Received", cell: (r) => <Stamp at={r.created_at} /> },
          { label: "Status", cell: (r) => canEdit
            ? <Select value={r.status} onChange={(v) => void mark([r.id], v, r.full_name)} label={`Status of ${r.full_name}`} options={Object.entries(APPLICATION).map(([value, label]) => ({ value, label }))} />
            : APPLICATION[r.status] ?? r.status },
        ]}
        actions={(r) => <span className="inline-flex items-center">
          {r.resume_url && <button type="button" onClick={() => void openResume(r.resume_url!)} className={small}><FileText className="size-3.5" /> Resume</button>}
          <IconBtn label={`Delete ${r.full_name}`} danger onClick={() => void act.remove("job_applications", [r.id], `the application of ${r.full_name}`)}><Trash2 className="size-3.5" /></IconBtn>
        </span>}
        bulk={(p) => <>
          {Object.entries(APPLICATION).map(([value, label]) => <BulkButton key={value} onClick={async () => { if (await mark(p.list, value, `${p.list.length} applications`)) p.clear(); }}>{label}</BulkButton>)}
          <BulkButton danger onClick={async () => { if (await act.remove("job_applications", p.list, "the application")) p.clear(); }}><Trash2 className="size-3.5" /> Delete</BulkButton>
        </>} />
    </div>
  );
}

/** Resumes are private: make a link that works for one minute, only for a signed-in admin. */
async function openResume(url: string) {
  const path = decodeURIComponent(url.split("/site_assets/")[1] ?? "");
  if (!path) return void window.open(url, "_blank", "noopener");
  const tab = window.open("", "_blank"); // open before waiting, or pop-up blockers stop it
  const { data, error } = await supabase.storage.from("site_assets").createSignedUrl(path, 60);
  if (error || !data) {
    tab?.close();
    toast.error(`Couldn't open this resume. ${problem(error)}`);
  } else if (tab) {
    tab.opener = null;
    tab.location.href = data.signedUrl;
  }
}

/* Recently deleted */

type TrashRow = { id: number; batch: string; at: string; actor: string; tbl: string; label: string };
const KIND: Record<string, string> = {
  reservations: "Table booking", space_reservations: "Event booking", menu_items: "Menu item", menu_categories: "Menu category", daily_specials: "Daily special",
  weekly_pulse: "Weekly pulse", marquee_images: "Slider image", party_spaces: "Space", party_shows: "Event", sports_schedule: "Fixture",
  contact_messages: "Message", newsletter_subscribers: "Newsletter", wifi_guests: "Wi-Fi guest", job_listings: "Job listing", job_applications: "Application",
};

export function TrashSection({ admin }: { admin: boolean }) {
  const { upgraded } = usePanel();
  const list = useRows<TrashRow>("deleted_items", (q) => q.order("at", { ascending: false }), { select: "id,batch,at,actor,tbl,label", skip: !upgraded });
  const act = useActions();
  if (upgraded === false) return admin ? <UpgradeNotice /> : <p className="text-sm text-muted-foreground">This page is not set up yet. Ask an administrator.</p>;
  const groups = new Map<string, TrashRow[]>();
  for (const r of list.rows) groups.set(r.batch, [...(groups.get(r.batch) ?? []), r]);
  const batches = [...groups.values()];
  return (
    <div className="space-y-4 max-w-4xl">
      <p className="text-sm text-muted-foreground">Deleted entries stay here for 30 days. After that they are gone for good. Photos and videos deleted from a gallery are not kept.</p>
      <ListState list={{ ...list, loading: list.loading || !upgraded }} empty="Nothing was deleted in the last 30 days.">
        <ul className="border border-border bg-surface/40">
          {batches.map((rows) => {
            const [r] = rows, names = rows.slice(0, 3).map((x) => (x.tbl === "marquee_images" ? "Picture" : x.label)).join(", ") + (rows.length > 3 ? ` and ${rows.length - 3} more` : "");
            const left = Math.max(0, Math.ceil((Date.parse(r.at) - Date.now()) / 86_400_000 + 30));
            return (
              <li key={r.batch} className="flex flex-wrap items-center gap-3 border-b border-border/60 p-4 last:border-b-0">
                <div className="min-w-0 flex-1 basis-60">
                  <p className="font-medium break-words">{names}</p>
                  <p className="text-xs text-muted-foreground">{[...new Set(rows.map((x) => KIND[x.tbl] ?? x.tbl))].join(", ")} · deleted by {r.actor}, {venueStamp(r.at)} · {left === 1 ? "1 day left" : `${left} days left`}</p>
                </div>
                <button type="button" onClick={() => void act.restore(r.batch)} className={`${small} h-9 text-xs`}><RotateCcw className="size-3.5" /> Bring back</button>
                <IconBtn label={`Delete ${names} for good`} danger onClick={() => void act.erase(rows.map((x) => x.id), names)}><Trash2 className="size-3.5" /></IconBtn>
              </li>
            );
          })}
        </ul>
      </ListState>
    </div>
  );
}

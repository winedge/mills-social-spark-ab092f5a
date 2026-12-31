import { useState } from "react";
import { Plus, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { AdminGalleryManager } from "@/components/admin-gallery-manager";
import { ListState, useActions, usePanel, useRows } from "@/components/admin-data";
import { ContentList, DateFields, dateValues, EntryForm, field, nextSort, SortField } from "@/components/admin-list";
import { DragHandle, useReorder } from "@/components/admin-sort";
import { DeleteOnly, EditOnly, Input, SelectField, SubTab, Textarea, useCan } from "@/components/admin-ui";
import { StorageImage } from "@/components/storage-image";
import type { PARTY_TABS } from "@/lib/admin-search";
import { problem } from "@/lib/problem";
import type { Scheduled } from "@/lib/venue-day";

/* The lists that fill the website: specials, weekly pulse, slider, spaces, events and the big screen schedule. */

const inOrder = (q: any) => q.order("sort_order");

function AddButton({ onClick, children }: { onClick: () => void; children: React.ReactNode }) {
  return (
    <EditOnly><button type="button" onClick={onClick} className="inline-flex items-center gap-2 px-4 h-10 bg-accent text-primary-foreground text-xs font-bold uppercase tracking-widest hover:brightness-110">
      <Plus className="size-3.5" /> {children}
    </button></EditOnly>
  );
}
function Active({ on }: { on: boolean }) {
  return <label className="flex items-center gap-2 h-10"><input type="checkbox" name="active" defaultChecked={on} /> Active</label>;
}
/** What every one of these lists saves besides its own fields. */
const common = (fd: FormData) => ({ sort_order: Number(field(fd, "sort_order")), active: fd.has("active"), ...dateValues(fd) });

function ImageUploadField({
  name,
  label,
  folder,
  defaultValue,
}: {
  name: string;
  label: string;
  folder: string;
  defaultValue?: string;
}) {
  const [url, setUrl] = useState(defaultValue ?? "");
  const [busy, setBusy] = useState(false);
  return (
    <div className="space-y-1.5">
      <label className="text-[10px] font-mono uppercase tracking-widest text-muted-foreground">{label}</label>
      <input type="hidden" name={name} value={url} />
      <div className="flex gap-2">
        <input
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="https://…"
          className="flex-1 bg-background border border-border px-3 h-10 text-sm focus:border-accent outline-none"
        />
        <label className="shrink-0 flex items-center justify-center size-10 border border-border cursor-pointer hover:border-accent transition-colors">
          <Upload className="size-4" />
          <input
            type="file"
            accept="image/*"
            className="hidden"
            disabled={busy}
            onChange={async (e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              setBusy(true);
              try {
                const ext = file.name.split(".").pop();
                const path = `${folder}/${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;
                const { error } = await supabase.storage.from("site_assets").upload(path, file);
                if (error) throw error;
                const { data } = supabase.storage.from("site_assets").getPublicUrl(path);
                setUrl(data.publicUrl);
              } catch (err: any) {
                toast.error(problem(err));
              } finally {
                setBusy(false);
              }
            }}
          />
        </label>
      </div>
      {url && (
        <div className="mt-2 size-20 bg-muted border border-border overflow-hidden relative group">
          <StorageImage src={url} alt="" className="size-full object-cover" />
          <button
            type="button"
            onClick={() => setUrl("")}
            className="absolute inset-0 bg-black/60 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
          >
            <Trash2 className="size-4 text-white" />
          </button>
        </div>
      )}
      {busy && <p className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">Uploading…</p>}
    </div>
  );
}

type SpecialRow = Scheduled & { id: string; day: string; badge: string; title: string; description: string; price: string; image_url: string | null; sort_order: number; active: boolean };

export function SpecialsSection() {
  const list = useRows<SpecialRow>("daily_specials", inOrder);
  const act = useActions();
  const [editing, setEditing] = useState<SpecialRow | null>(null);
  return (
    <div className="space-y-4">
      <AddButton onClick={() => setEditing({ id: "", day: "", badge: "", title: "", description: "", price: "", image_url: "", sort_order: nextSort(list.rows), active: true })}>Add special</AddButton>
      <ContentList<SpecialRow> table="daily_specials" list={list} act={act} empty="No daily specials." name={(r) => r.title} onEdit={setEditing} columns={[
        { label: "Title", cell: (r) => <><p className="font-medium">{r.title}</p><p className="text-xs text-muted-foreground">{[r.day, r.badge, r.price].filter(Boolean).join(" · ")}</p></> },
        { label: "Description", wide: true, cell: (r) => r.description },
      ]} />
      {editing && (
        <EntryForm title={editing.id ? "Edit Special" : "New Special"} onClose={() => setEditing(null)} onSave={(fd) => act.put("daily_specials", editing.id, {
          day: field(fd, "day"), badge: field(fd, "badge"), title: field(fd, "title"), description: field(fd, "description"),
          price: field(fd, "price"), image_url: field(fd, "image_url") || null, ...common(fd),
        }, `${field(fd, "title")} saved.`)}>
          <div className="grid grid-cols-2 gap-3">
            <Input name="day" label="Day (e.g. MONDAY)" defaultValue={editing.day} required />
            <Input name="badge" label="Badge (e.g. 1/2 OFF)" defaultValue={editing.badge} />
          </div>
          <Input name="title" label="Title" defaultValue={editing.title} required />
          <Textarea name="description" label="Description" defaultValue={editing.description} />
          <Input name="price" label="Price label" defaultValue={editing.price} />
          <SortField value={editing.sort_order} />
          <ImageUploadField name="image_url" label="Image (upload or URL)" folder="specials" defaultValue={editing.image_url ?? ""} />
          <DateFields row={editing} />
          <Active on={editing.active} />
        </EntryForm>
      )}
    </div>
  );
}

type PulseRow = Scheduled & { id: string; days_label: string; title: string; copy: string; accent: boolean; image_url: string | null; sort_order: number; active: boolean };

export function PulseSection() {
  const list = useRows<PulseRow>("weekly_pulse", inOrder);
  const act = useActions();
  const [editing, setEditing] = useState<PulseRow | null>(null);
  return (
    <div className="space-y-4">
      <AddButton onClick={() => setEditing({ id: "", days_label: "", title: "", copy: "", accent: false, image_url: "", sort_order: nextSort(list.rows), active: true })}>Add pulse item</AddButton>
      <ContentList<PulseRow> table="weekly_pulse" list={list} act={act} empty="No weekly pulse items." name={(r) => r.title} onEdit={setEditing} columns={[
        { label: "Title", cell: (r) => <><p className="font-medium">{r.title}</p><p className="text-xs text-muted-foreground">{r.days_label}{r.accent && " · highlighted"}</p></> },
        { label: "Copy", wide: true, cell: (r) => r.copy },
      ]} />
      {editing && (
        <EntryForm title={editing.id ? "Edit Pulse Item" : "New Pulse Item"} onClose={() => setEditing(null)} onSave={(fd) => act.put("weekly_pulse", editing.id, {
          days_label: field(fd, "days_label"), title: field(fd, "title"), copy: field(fd, "copy"), accent: fd.has("accent"),
          image_url: field(fd, "image_url") || null, ...common(fd),
        }, `${field(fd, "title")} saved.`)}>
          <div className="grid grid-cols-2 gap-3">
            <Input name="days_label" label="Days (e.g. MON to WED)" defaultValue={editing.days_label} required />
            <Input name="title" label="Title" defaultValue={editing.title} required />
          </div>
          <Textarea name="copy" label="Copy" defaultValue={editing.copy} />
          <ImageUploadField name="image_url" label="Image (upload or URL)" folder="pulse" defaultValue={editing.image_url ?? ""} />
          <SortField value={editing.sort_order} />
          <DateFields row={editing} />
          <div className="flex gap-6">
            <Active on={editing.active} />
            <label className="flex items-center gap-2 h-10"><input type="checkbox" name="accent" defaultChecked={editing.accent} /> Highlight</label>
          </div>
        </EntryForm>
      )}
    </div>
  );
}

export function MarqueeSection() {
  const list = useRows<{ id: string; image_url: string; display_order: number | null }>("marquee_images", (q) => q.order("display_order"));
  const { upgraded } = usePanel();
  const { canEdit } = useCan();
  const act = useActions();
  const [busy, setBusy] = useState(false);
  const [round, setRound] = useState(0); // a new number empties the form
  const order = useReorder<HTMLDivElement>(list.rows.map((r) => r.id), (ids) => act.reorder("marquee_images", ids), "grid");

  const addImage = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const url = field(new FormData(e.currentTarget), "image_url");
    if (!url) return void toast.error("Choose an image first.");
    setBusy(true);
    const last = list.rows.reduce((n, r) => Math.max(n, r.display_order ?? 0), 0);
    if (await act.put("marquee_images", undefined, { image_url: url, display_order: last + 1 }, "Image added to the slider.")) setRound((n) => n + 1);
    setBusy(false);
  };

  return (
    <div className="space-y-6">
      <EditOnly><div className="border border-border bg-surface/40 p-6">
        <h3 className="font-display text-lg uppercase mb-4">Add Slider Image</h3>
        <form key={round} onSubmit={addImage} className="flex items-start gap-3">
          <div className="flex-1"><ImageUploadField name="image_url" label="Slider image (upload or path)" folder="slider" /></div>
          <button disabled={busy} className="mt-[21px] h-10 px-6 bg-accent text-primary-foreground font-bold uppercase tracking-widest text-xs disabled:opacity-50">{busy ? "Adding..." : "Add"}</button>
        </form>
        <p className="mt-2 text-xs text-muted-foreground">Upload an image or paste a path like /assets/slider/marquee-images.png</p>
      </div></EditOnly>
      <ListState list={list} empty="No slider images yet.">
        <div ref={order.box} className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-4">
          {order.shown.map((id, i) => (
            <div key={id} data-sort={id} className={`relative aspect-video border bg-surface overflow-hidden ${order.dragging === id ? "border-accent opacity-70" : "border-border"}`}>
              <StorageImage src={list.rows.find((r) => r.id === id)!.image_url} alt={`Slider image ${i + 1}`} className="w-full h-full object-cover" />
              {upgraded && canEdit && <DragHandle {...order.handle(id, `image ${i + 1}`)} className="absolute left-1 top-1 bg-black/70 text-white" />}
              <DeleteOnly><button type="button" aria-label={`Delete image ${i + 1}`} onClick={() => void act.remove("marquee_images", [id], "the image")} className="absolute right-1 top-1 grid size-8 place-items-center bg-black/70 text-white hover:bg-red-500"><Trash2 className="size-4" /></button></DeleteOnly>
            </div>
          ))}
        </div>
      </ListState>
    </div>
  );
}

/* Party & events */

export function PartySection({ tab, onTab }: { tab: (typeof PARTY_TABS)[number]; onTab: (t: string) => void }) {
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-2 border-b border-border">
        <SubTab active={tab === "spaces"} onClick={() => onTab("spaces")} label="Spaces" />
        <SubTab active={tab === "shows"} onClick={() => onTab("shows")} label="Upcoming Events" />
        <SubTab active={tab === "events-gallery"} onClick={() => onTab("events-gallery")} label="Events Gallery" />
        <SubTab active={tab === "party-gallery"} onClick={() => onTab("party-gallery")} label="Party Gallery" />
      </div>
      {tab === "spaces" ? <SpacesCrud /> : tab === "shows" ? <ShowsCrud /> : <AdminGalleryManager key={tab} variant={tab === "events-gallery" ? "events" : "party"} />}
    </div>
  );
}

type PartySpace = { id: string; name: string; capacity: string; price: string; description: string; icon: string; sort_order: number; active: boolean };

function SpacesCrud() {
  const list = useRows<PartySpace>("party_spaces", inOrder);
  const act = useActions();
  const [editing, setEditing] = useState<PartySpace | null>(null);
  return (
    <div className="space-y-4">
      <AddButton onClick={() => setEditing({ id: "", name: "", capacity: "", price: "", description: "", icon: "Users", sort_order: nextSort(list.rows), active: true })}>Add space</AddButton>
      <ContentList<PartySpace> table="party_spaces" list={list} act={act} empty="No spaces." name={(r) => r.name} onEdit={setEditing} columns={[
        { label: "Name", cell: (r) => <><p className="font-medium">{r.name}</p><p className="text-xs text-muted-foreground">{[r.capacity, r.price].filter(Boolean).join(" · ")}</p></> },
        { label: "Description", wide: true, cell: (r) => r.description },
      ]} />
      {editing && (
        <EntryForm title={editing.id ? "Edit Space" : "New Space"} onClose={() => setEditing(null)} onSave={(fd) => act.put("party_spaces", editing.id, {
          name: field(fd, "name"), capacity: field(fd, "capacity"), price: field(fd, "price"), description: field(fd, "description"), icon: field(fd, "icon"), ...common(fd),
        }, `${field(fd, "name")} saved.`)}>
          <Input name="name" label="Name" defaultValue={editing.name} required />
          <Input name="capacity" label="Capacity" defaultValue={editing.capacity} required />
          <Input name="price" label="Price / min spend" defaultValue={editing.price} required />
          <Textarea name="description" label="Description" defaultValue={editing.description} />
          <SelectField name="icon" label="Icon (lucide)" defaultValue={editing.icon} options={[
            { value: "Users", label: "Users" }, { value: "PartyPopper", label: "Party Popper" }, { value: "Building2", label: "Building" },
            { value: "Mic2", label: "Mic" }, { value: "MapPin", label: "Pin" }, { value: "Star", label: "Star" },
          ]} />
          <SortField value={editing.sort_order} />
          <Active on={editing.active} />
        </EntryForm>
      )}
    </div>
  );
}

type PartyShow = Scheduled & { id: string; date_label: string; time_label: string; act: string; event_type: string; genre: string; image_url: string | null; ticket_url?: string | null; sort_order: number; active: boolean };

function ShowsCrud() {
  const list = useRows<PartyShow>("party_shows", inOrder);
  const act = useActions();
  const [editing, setEditing] = useState<PartyShow | null>(null);
  return (
    <div className="space-y-4">
      <AddButton onClick={() => setEditing({ id: "", date_label: "", time_label: "", act: "", event_type: "Live Band", genre: "", image_url: "", sort_order: nextSort(list.rows), active: true })}>Add event</AddButton>
      <ContentList<PartyShow> table="party_shows" list={list} act={act} empty="No events." name={(r) => r.act} onEdit={setEditing} columns={[
        { label: "Act", cell: (r) => <><p className="font-medium">{r.act}</p><p className="text-xs text-muted-foreground">{[r.date_label, r.time_label].filter(Boolean).join(" · ")}</p></> },
        { label: "Type", wide: true, cell: (r) => r.event_type },
        { label: "Genre", wide: true, cell: (r) => r.genre },
      ]} />
      {editing && (
        <EntryForm title={editing.id ? "Edit Event" : "New Event"} onClose={() => setEditing(null)} onSave={(fd) => act.put("party_shows", editing.id, {
          date_label: field(fd, "date_label"), time_label: field(fd, "time_label"), act: field(fd, "act"), event_type: field(fd, "event_type"), genre: field(fd, "genre"),
          image_url: field(fd, "image_url") || null, ticket_url: field(fd, "ticket_url") || null, ...common(fd),
        }, `${field(fd, "act")} saved.`)}>
          <div className="grid grid-cols-2 gap-3">
            <Input name="date_label" label="Date label (e.g. FRI · JUL 03)" defaultValue={editing.date_label} required />
            <Input name="time_label" label="Time label (e.g. 9:00 PM)" defaultValue={editing.time_label} required />
          </div>
          <Input name="act" label="Act" defaultValue={editing.act} required />
          <div className="grid grid-cols-2 gap-3">
            <Input name="event_type" label="Type (Live Band / DJ Set…)" defaultValue={editing.event_type} required />
            <Input name="genre" label="Genre" defaultValue={editing.genre} />
          </div>
          <Input name="ticket_url" label="Ticket link (optional, https://…)" defaultValue={editing.ticket_url ?? ""} />
          <ImageUploadField name="image_url" label="Event image" folder="events" defaultValue={editing.image_url ?? ""} />
          <SortField value={editing.sort_order} />
          <DateFields row={editing} />
          <Active on={editing.active} />
        </EntryForm>
      )}
    </div>
  );
}

/* Sports */

type SportsRow = Scheduled & { id: string; league: string; when_label: string; match_label: string; note: string; sort_order: number; active: boolean };

export function SportsSection() {
  const list = useRows<SportsRow>("sports_schedule", inOrder);
  const act = useActions();
  const [editing, setEditing] = useState<SportsRow | null>(null);
  return (
    <div className="space-y-4">
      <AddButton onClick={() => setEditing({ id: "", league: "", when_label: "", match_label: "", note: "", sort_order: nextSort(list.rows), active: true })}>Add fixture</AddButton>
      <ContentList<SportsRow> table="sports_schedule" list={list} act={act} empty="No fixtures." name={(r) => r.match_label} onEdit={setEditing} columns={[
        { label: "Match", cell: (r) => <><p className="font-medium">{r.match_label}</p><p className="text-xs text-muted-foreground">{[r.league, r.when_label].filter(Boolean).join(" · ")}</p></> },
        { label: "Note", wide: true, cell: (r) => r.note },
      ]} />
      {editing && (
        <EntryForm title={editing.id ? "Edit Fixture" : "New Fixture"} onClose={() => setEditing(null)} onSave={(fd) => act.put("sports_schedule", editing.id, {
          league: field(fd, "league"), when_label: field(fd, "when_label"), match_label: field(fd, "match_label"), note: field(fd, "note"), ...common(fd),
        }, `${field(fd, "match_label")} saved.`)}>
          <div className="grid grid-cols-2 gap-3">
            <Input name="league" label="League" defaultValue={editing.league} required />
            <Input name="when_label" label="When" defaultValue={editing.when_label} required />
          </div>
          <Input name="match_label" label="Match" defaultValue={editing.match_label} required />
          <Textarea name="note" label="Note" defaultValue={editing.note} />
          <SortField value={editing.sort_order} />
          <DateFields row={editing} />
          <Active on={editing.active} />
        </EntryForm>
      )}
    </div>
  );
}

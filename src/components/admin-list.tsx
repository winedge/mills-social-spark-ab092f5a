import { useState } from "react";
import { Download, Pencil, Trash2 } from "lucide-react";
import { DragHandle, useReorder } from "@/components/admin-sort";
import { ListState, usePanel, type Actions, type List } from "@/components/admin-data";
import { IconBtn, Input, Modal, SaveBar, ToggleActive, useCan } from "@/components/admin-ui";
import { downloadCsv } from "@/lib/csv";
import { scheduleState, scheduleText, type Scheduled } from "@/lib/venue-day";

/* Selecting several */

/** Which rows are ticked. Only rows that are on screen count, so a hidden row is never changed by accident. */
export function usePicked(ids: string[]) {
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const list = ids.filter((id) => picked.has(id));
  const all = ids.length > 0 && list.length === ids.length;
  return {
    list, all,
    has: (id: string) => picked.has(id),
    toggle: (id: string) => setPicked((p) => { const n = new Set(p); if (!n.delete(id)) n.add(id); return n; }),
    toggleAll: () => setPicked(all ? new Set() : new Set(ids)),
    clear: () => setPicked(new Set()),
  };
}
export type Picked = ReturnType<typeof usePicked>;

export function PickBox({ checked, onChange, label }: { checked: boolean; onChange: () => void; label: string }) {
  return (
    <label className="grid size-8 shrink-0 cursor-pointer place-items-center">
      <input type="checkbox" checked={checked} onChange={onChange} aria-label={label} className="size-4 accent-accent" />
    </label>
  );
}

/** What can be done with the ticked rows. Stays in sight at the bottom of the screen. */
export function BulkBar({ picked, children }: { picked: Picked; children: React.ReactNode }) {
  if (!picked.list.length) return null;
  return (
    <div role="region" aria-label="Selected entries" className="sticky bottom-3 z-20 flex flex-wrap items-center gap-2 border border-accent bg-surface p-3 shadow-xl">
      <span className="mr-2 text-sm font-medium">{picked.list.length} selected</span>
      {children}
      <button type="button" onClick={picked.clear} className="ml-auto px-3 h-9 text-xs text-muted-foreground hover:text-foreground">Clear</button>
    </div>
  );
}
export function BulkButton({ onClick, danger, children }: { onClick: () => void; danger?: boolean; children: React.ReactNode }) {
  const { canEdit, canDelete } = useCan();
  if (!(danger ? canDelete : canEdit)) return null;
  return (
    <button type="button" onClick={onClick} className={`inline-flex items-center gap-1.5 border border-border px-3 h-9 text-xs font-bold uppercase tracking-widest ${danger ? "hover:border-red-500 hover:text-red-500" : "hover:border-accent hover:text-accent"}`}>{children}</button>
  );
}

export function DownloadButton({ name, head, rows }: { name: string; head: string[]; rows: () => (string | number | null | undefined)[][] }) {
  return (
    <button type="button" onClick={() => downloadCsv(name, head, rows())} className="inline-flex items-center gap-2 border border-border px-4 h-10 text-xs font-bold uppercase tracking-widest hover:border-accent hover:text-accent">
      <Download className="size-3.5" /> Download
    </button>
  );
}

/* The list */

/** `wide` columns are left out on phones. The first column holds the name. */
export type Column<T> = { label: string; cell: (r: T) => React.ReactNode; wide?: boolean };

/** Rows with tick boxes, an optional drag handle, and buttons at the end. With `minWidth` each row becomes a card on phones. */
export function DataList<T extends { id: string }>({ list, rows = list.rows, columns, empty, name, actions, bulk, sort, minWidth }: {
  list: List<T>; rows?: T[]; columns: Column<T>[]; empty: string; name: (r: T) => string;
  actions?: (r: T) => React.ReactNode; bulk?: (picked: Picked) => React.ReactNode; sort?: (ids: string[]) => Promise<boolean>; minWidth?: string;
}) {
  const { canEdit, canDelete } = useCan();
  const ids = rows.map((r) => r.id);
  const picked = usePicked(ids);
  const order = useReorder<HTMLTableSectionElement>(ids, sort ?? (async () => false));
  const byId = new Map(rows.map((r) => [r.id, r]));
  const drag = !!sort && canEdit && rows.length > 1;
  const pick = !!bulk && (canEdit || canDelete);
  const card = !!minWidth;
  const head = "px-2 sm:px-4 py-3 text-left font-mono text-[10px] font-normal uppercase tracking-widest text-muted-foreground";
  return (
    <ListState list={list} empty={empty} count={rows.length}>
      <div className="relative border border-border bg-surface/40 overflow-x-auto">
        <table className={`w-full text-sm ${minWidth ?? ""}`}>
          <thead className={card ? "max-md:block" : ""}>
            <tr className={`border-b border-border bg-background/40 ${card ? "max-md:flex" : ""}`}>
              {(drag || pick) && <th className={`w-px py-1 pl-1 ${card ? "max-md:w-auto" : ""}`}><span className="flex justify-end">{pick && <PickBox checked={picked.all} onChange={picked.toggleAll} label="Select all" />}</span></th>}
              {columns.map((c) => <th key={c.label} className={`${head} ${c.wide || card ? "hidden md:table-cell" : ""}`}>{c.label}</th>)}
              {actions && <th className={`${head} ${card ? "hidden md:table-cell" : ""}`}><span className="sr-only">Actions</span></th>}
            </tr>
          </thead>
          <tbody ref={order.box} className={card ? "max-md:block" : ""}>
            {order.shown.map((id) => {
              const r = byId.get(id)!;
              return (
                <tr key={id} data-sort={id} className={`border-b border-border/60 last:border-b-0 align-top hover:bg-muted/20 ${card ? "max-md:flex max-md:flex-wrap max-md:pb-2" : ""} ${order.dragging === id ? "bg-accent/15" : ""} ${picked.has(id) ? "bg-accent/5" : ""}`}>
                  {(drag || pick) && (
                    <td className={`w-px py-1.5 pl-1 ${card ? "max-md:w-auto max-md:shrink-0" : ""}`}>
                      <div className="flex flex-col items-center sm:flex-row">
                        {drag && <DragHandle {...order.handle(id, name(r))} />}
                        {pick && <PickBox checked={picked.has(id)} onChange={() => picked.toggle(id)} label={`Select ${name(r)}`} />}
                      </div>
                    </td>
                  )}
                  {columns.map((c, i) => (
                    <td key={c.label} className={`px-2 sm:px-4 py-3 ${c.wide ? "hidden md:table-cell text-muted-foreground" : ""} ${card ? (i ? "max-md:flex max-md:w-full max-md:items-start max-md:gap-2 max-md:px-3 max-md:py-1" : "max-md:min-w-0 max-md:flex-1 max-md:break-words") : ""}`}>
                      {card && i > 0 && <span className="w-24 shrink-0 text-xs leading-5 text-muted-foreground md:hidden">{c.label}</span>}
                      {c.cell(r)}
                    </td>
                  ))}
                  {actions && <td className={`px-2 sm:px-4 py-2 text-right whitespace-nowrap ${card ? "max-md:w-full" : ""}`}>{actions(r)}</td>}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {bulk && <BulkBar picked={picked}>{bulk(picked)}</BulkBar>}
    </ListState>
  );
}

/* Lists of things on the website: shown or hidden, edited, deleted, dragged into order */

export type Entry = { id: string; sort_order?: number };

/** Whether an entry is on the website, and until or from when if it has dates. */
function Dates({ row, on }: { row: Scheduled; on: boolean }) {
  const text = scheduleText(row);
  if (!text) return null;
  const state = scheduleState(row);
  return <p className={`mt-1 text-xs ${on && state !== "now" ? "text-amber-400" : "text-muted-foreground"}`}>{text}{on && state !== "now" ? ", not on the website now" : ""}</p>;
}

export function ContentList<T extends Entry>({ table, list, rows = list.rows, columns, empty, name, onEdit, act, sort = true, field = "active", warning, extraBulk }: {
  table: string; list: List<T>; rows?: T[]; columns: Column<T>[]; empty: string; name: (r: T) => string; onEdit: (r: T) => void; act: Actions;
  /** Off for lists that have no order of their own, or while only part of a list is shown. */ sort?: boolean;
  /** The yes/no column that puts an entry on the website. */ field?: "active" | "is_active";
  warning?: string; extraBulk?: (picked: Picked) => React.ReactNode;
}) {
  const { upgraded } = usePanel();
  const on = (r: T) => !!(r as any)[field];
  const show = (ids: string[], v: boolean, what: string) => act.update(table, ids, { [field]: v }, `${what} ${ids.length === 1 ? "is" : "are"} ${v ? "on the website" : "hidden"} now.`);
  const [first, ...others] = columns;
  return (
    <DataList list={list} rows={rows} empty={empty} name={name} sort={sort && upgraded ? (ids) => act.reorder(table, ids) : undefined}
      columns={[
        { ...first, cell: (r) => <>{first.cell(r)}<Dates row={r as Scheduled} on={on(r)} /></> },
        ...others,
        { label: "Live", cell: (r) => <ToggleActive checked={on(r)} label={`Show ${name(r)} on the website`} onChange={(v) => void show([r.id], v, name(r))} /> },
      ]}
      actions={(r) => <>
        <IconBtn label="Edit" onClick={() => onEdit(r)}><Pencil className="size-3.5" /></IconBtn>
        <IconBtn label="Delete" danger onClick={() => void act.remove(table, [r.id], name(r), warning)}><Trash2 className="size-3.5" /></IconBtn>
      </>}
      bulk={(p) => <>
        <BulkButton onClick={async () => { if (await show(p.list, true, `${p.list.length} entries`)) p.clear(); }}>Show</BulkButton>
        <BulkButton onClick={async () => { if (await show(p.list, false, `${p.list.length} entries`)) p.clear(); }}>Hide</BulkButton>
        {extraBulk?.(p)}
        <BulkButton danger onClick={async () => { if (await act.remove(table, p.list, name(list.rows.find((r) => r.id === p.list[0])!), warning)) p.clear(); }}><Trash2 className="size-3.5" /> Delete</BulkButton>
      </>} />
  );
}

/** A window with a form. `onSave` gets the fields and says whether it worked; then the window closes. */
export function EntryForm({ title, onClose, onSave, label, children }: { title: string; onClose: () => void; onSave: (fd: FormData) => Promise<boolean>; label?: string; children: React.ReactNode }) {
  const [busy, setBusy] = useState(false);
  return (
    <Modal title={title} onClose={onClose}>
      <form className="space-y-4" onSubmit={async (e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        setBusy(true);
        const done = await onSave(fd).finally(() => setBusy(false));
        if (done) onClose();
      }}>
        {children}
        <SaveBar busy={busy} onCancel={onClose} label={label} />
      </form>
    </Modal>
  );
}

export const field = (fd: FormData, name: string) => String(fd.get(name) ?? "").trim();
export const nextSort = (rows: Entry[]) => rows.reduce((n, r) => Math.max(n, r.sort_order ?? 0), 0) + 1;

/** First and last day on the website. Left out until the database knows these columns. */
export function DateFields({ row }: { row: Scheduled }) {
  const { upgraded } = usePanel();
  if (!upgraded) return null;
  return (
    <fieldset>
      <div className="grid grid-cols-2 gap-3">
        <Input type="date" name="show_from" label="Show from" defaultValue={row.show_from ?? ""} />
        <Input type="date" name="show_until" label="Show until" defaultValue={row.show_until ?? ""} />
      </div>
      <p className="mt-1.5 text-xs text-muted-foreground">Optional. Both days are included. Leave empty to show it always.</p>
    </fieldset>
  );
}
export const dateValues = (fd: FormData): object => (fd.has("show_from") ? { show_from: field(fd, "show_from") || null, show_until: field(fd, "show_until") || null } : {});

/** A number to sort by, only as long as the list cannot be dragged into order yet. */
export function SortField({ value }: { value: number }) {
  const { upgraded } = usePanel();
  if (upgraded) return <input type="hidden" name="sort_order" value={value} />;
  return <Input name="sort_order" label="Sort" type="number" defaultValue={value} />;
}

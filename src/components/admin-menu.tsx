import { useMemo, useRef, useState, type FormEvent } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Loader2, Pencil, Plus, Sparkles, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { ListState, useActions, usePanel, useRows, type Actions } from "@/components/admin-data";
import { BulkButton, ContentList, EntryForm, field, nextSort, SortField } from "@/components/admin-list";
import { DragHandle, useReorder } from "@/components/admin-sort";
import { EditOnly, FilterBar, IconBtn, Input, Modal, SaveBar, SearchInput, Select, SelectField, Textarea, useCan } from "@/components/admin-ui";
import { estimateCalories } from "@/lib/menu-ai.functions";
import { problem } from "@/lib/problem";
import { isSoldOut, venueDay } from "@/lib/venue-day";

type MenuRow = {
  id: string; name: string; description: string; price: string;
  calories: number | null; category: string; category_id: string | null;
  tag: string | null; image_url: string | null; sort_order: number; active: boolean;
  sold_out_on?: string | null;
};

type CategoryRow = {
  id: string; name: string; slug: string; parent_id: string | null;
  sort_order: number; active: boolean;
};

type CatNode = CategoryRow & { children: CatNode[]; depth: number; pathLabel: string };

function buildCategoryTree(cats: CategoryRow[]): CatNode[] {
  const byId = new Map<string, CatNode>();
  cats.forEach((c) => byId.set(c.id, { ...c, children: [], depth: 0, pathLabel: c.name }));
  const roots: CatNode[] = [];
  byId.forEach((n) => {
    if (n.parent_id && byId.has(n.parent_id)) byId.get(n.parent_id)!.children.push(n);
    else roots.push(n);
  });
  const walk = (n: CatNode, d: number, parentPath: string) => {
    n.depth = d;
    n.pathLabel = parentPath ? `${parentPath} › ${n.name}` : n.name;
    n.children.sort((a, b) => a.sort_order - b.sort_order || a.name.localeCompare(b.name));
    n.children.forEach((c) => walk(c, d + 1, n.pathLabel));
  };
  roots.sort((a, b) => a.sort_order - b.sort_order || a.name.localeCompare(b.name));
  roots.forEach((r) => walk(r, 0, ""));
  return roots;
}

function flattenTree(nodes: CatNode[]): CatNode[] {
  const out: CatNode[] = [];
  const walk = (list: CatNode[]) => list.forEach((n) => { out.push(n); walk(n.children); });
  walk(nodes);
  return out;
}

function descendantIds(node: CatNode): Set<string> {
  const s = new Set<string>([node.id]);
  const walk = (n: CatNode) => n.children.forEach((c) => { s.add(c.id); walk(c); });
  walk(node);
  return s;
}

const byName = (q: any) => q.order("sort_order").order("name");
const useCategories = () => useRows<CategoryRow>("menu_categories", byName);
const addButton = "inline-flex items-center gap-2 px-4 h-10 bg-accent text-primary-foreground text-xs font-bold uppercase tracking-widest hover:brightness-110";

/** The price, changed right in the list: click, type, Enter. */
function PriceCell({ item, act }: { item: MenuRow; act: Actions }) {
  const { canEdit } = useCan();
  const [text, setText] = useState<string | null>(null);
  const leaving = useRef(false);
  if (!canEdit) return <>{item.price}</>;
  if (text === null) {
    return (
      <button type="button" onClick={() => { leaving.current = false; setText(item.price); }} aria-label={`Change the price of ${item.name}, now ${item.price}`}
        className="group inline-flex items-center gap-1.5 border-b border-dashed border-muted-foreground/60 py-0.5 text-left hover:border-accent hover:text-accent">
        {item.price || "No price"} <Pencil className="size-3 text-muted-foreground group-hover:text-accent" />
      </button>
    );
  }
  const close = async (save: boolean) => {
    if (leaving.current) return; // Enter and Escape also make the field lose focus
    leaving.current = true;
    const typed = text.trim();
    const price = /^\d+([.,]\d{1,2})?$/.test(typed) ? `$${typed.replace(",", ".")}` : typed;
    if (save && price && price !== item.price) {
      await act.update("menu_items", [item.id], { price }, `${item.name} is ${price} now.`, () => void act.update("menu_items", [item.id], { price: item.price }, `${item.name} is ${item.price} again.`));
    }
    setText(null);
  };
  return (
    <input autoFocus value={text} maxLength={60} aria-label={`Price of ${item.name}`} onChange={(e) => setText(e.target.value)} onFocus={(e) => e.target.select()} onBlur={() => void close(true)}
      onKeyDown={(e) => { if (e.key === "Enter") void close(true); if (e.key === "Escape") void close(false); }}
      className="h-8 w-24 border border-accent bg-background px-2 text-sm outline-none" />
  );
}

export function MenuSection() {
  const list = useRows<MenuRow>("menu_items", byName);
  const { upgraded } = usePanel();
  const { canEdit } = useCan();
  const act = useActions();
  const [editing, setEditing] = useState<MenuRow | null>(null);
  const [q, setQ] = useState("");
  const [catFilter, setCatFilter] = useState("all");
  const cats = useCategories().rows;
  const flat = useMemo(() => flattenTree(buildCategoryTree(cats)), [cats]);
  const catName = (i: MenuRow) => flat.find((c) => c.id === i.category_id)?.name ?? i.category;
  const today = venueDay();

  const rows = useMemo(() => {
    const node = flat.find((n) => n.id === catFilter);
    const within = node && descendantIds(node);
    // In the order of the website: category by category, and inside one by its own order.
    const place = new Map(flat.map((c, i) => [c.id, i]));
    const at = (i: MenuRow) => place.get(i.category_id ?? "") ?? flat.length;
    return list.rows
      .filter((i) => (catFilter === "all" || (catFilter === "soldout" ? isSoldOut(i, today) : within?.has(i.category_id ?? ""))) && i.name.toLowerCase().includes(q.trim().toLowerCase()))
      .sort((a, b) => at(a) - at(b));
  }, [list.rows, flat, catFilter, q, today]);
  const oneCategory = catFilter !== "all" && catFilter !== "soldout" && !q.trim() && new Set(rows.map((r) => r.category_id)).size === 1;
  const soldOut = (ids: string[], v: boolean, what: string) => act.update("menu_items", ids, { sold_out_on: v ? today : null }, v ? `${what}: sold out today. It is back on its own tomorrow.` : `${what}: available again.`);

  return (
    <div className="space-y-4">
      <FilterBar>
        <SearchInput value={q} onChange={setQ} placeholder="Search menu…" />
        <Select value={catFilter} onChange={setCatFilter} label="Category" options={[
          { value: "all", label: "All categories" },
          ...(upgraded ? [{ value: "soldout", label: "Sold out today" }] : []),
          ...flat.map((c) => ({ value: c.id, label: `${"- ".repeat(c.depth)}${c.name}` })),
        ]} />
        <EditOnly><button onClick={() => setEditing({
          id: "", name: "", description: "", price: "", calories: null, category: "",
          category_id: flat.some((c) => c.id === catFilter) ? catFilter : null, tag: null, image_url: null, sort_order: nextSort(list.rows), active: true,
        })} className={addButton}><Plus className="size-3.5" /> Add item</button></EditOnly>
      </FilterBar>
      {upgraded && canEdit && !oneCategory && rows.length > 1 && <p className="text-xs text-muted-foreground">To change the order, pick one category above and drag the items.</p>}
      <ContentList<MenuRow> table="menu_items" list={list} rows={rows} act={act} empty="No menu items." name={(i) => i.name} onEdit={setEditing} sort={oneCategory}
        columns={[
          { label: "Name", cell: (i) => (
            <div className="flex gap-3">
              <div className="hidden size-10 shrink-0 overflow-hidden border border-border bg-muted sm:block">{i.image_url && <img src={i.image_url} alt="" loading="lazy" className="size-full object-cover" />}</div>
              <div className="min-w-0">
                <p className="font-medium">{i.name}</p>
                <p className="text-xs text-muted-foreground md:hidden">{catName(i)}</p>
                {upgraded && (canEdit || isSoldOut(i, today)) && (
                  <button type="button" disabled={!canEdit} aria-pressed={isSoldOut(i, today)} aria-label={`${i.name} is sold out today`} onClick={() => void soldOut([i.id], !isSoldOut(i, today), i.name)}
                    className={`mt-1 border px-2 py-0.5 text-xs ${isSoldOut(i, today) ? "border-red-500 bg-red-500/15 text-red-400" : "border-border text-muted-foreground hover:border-accent hover:text-accent"}`}>
                    {isSoldOut(i, today) ? "Sold out today" : "Mark sold out"}
                  </button>
                )}
              </div>
            </div>
          ) },
          { label: "Price", cell: (i) => <PriceCell item={i} act={act} /> },
          { label: "Category", wide: true, cell: catName },
          { label: "Tag", wide: true, cell: (i) => i.tag ?? "-" },
        ]}
        extraBulk={(p) => upgraded && <>
          <BulkButton onClick={async () => { if (await soldOut(p.list, true, `${p.list.length} items`)) p.clear(); }}>Sold out today</BulkButton>
          <BulkButton onClick={async () => { if (await soldOut(p.list, false, `${p.list.length} items`)) p.clear(); }}>Available</BulkButton>
        </>} />
      {editing && <MenuEditor row={editing} categories={flat} act={act} onClose={() => setEditing(null)} />}
    </div>
  );
}

function MenuEditor({ row, categories, act, onClose }: { row: MenuRow; categories: CatNode[]; act: Actions; onClose: () => void }) {
  const { upgraded } = usePanel();
  const [busy, setBusy] = useState(false);
  const [aiBusy, setAiBusy] = useState(false);
  const [autoAi, setAutoAi] = useState(row.calories == null);
  const [form, setForm] = useState({
    name: row.name,
    description: row.description,
    price: row.price,
    calories: row.calories ?? ("" as number | ""),
    category_id: row.category_id ?? "",
    tag: row.tag ?? "",
    image_url: row.image_url ?? "",
    sort_order: row.sort_order,
    active: row.active,
  });
  const aiFn = useServerFn(estimateCalories);

  const runAi = async () => {
    if (!form.name) { toast.error("Enter a name first."); return; }
    setAiBusy(true);
    try {
      const catName = categories.find((c) => c.id === form.category_id)?.name ?? "";
      const { calories } = await aiFn({ data: { name: form.name, description: form.description, category: catName } });
      setForm((f) => ({ ...f, calories }));
    } catch (e: any) { toast.error(problem(e)); }
    finally { setAiBusy(false); }
  };

  const save = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setBusy(true);
    let cal = form.calories === "" ? null : Number(form.calories);
    if (autoAi && (cal == null || cal <= 0) && form.name) {
      try {
        const catName = categories.find((c) => c.id === form.category_id)?.name ?? "";
        const r = await aiFn({ data: { name: form.name, description: form.description, category: catName } });
        cal = r.calories;
      } catch { /* keep null */ }
    }
    const catName = categories.find((c) => c.id === form.category_id)?.name ?? row.category ?? "";
    const payload: any = {
      name: form.name, description: form.description, price: form.price,
      calories: cal, category: catName, category_id: form.category_id || null,
      tag: form.tag || null, image_url: form.image_url || null,
      sort_order: Number(form.sort_order) || 0, active: form.active,
    };
    const done = await act.put("menu_items", row.id, payload, `${payload.name} saved.`);
    setBusy(false);
    if (done) onClose();
  };

  return (
    <Modal title={row.id ? "Edit Item" : "New Item"} onClose={onClose}>
      <form onSubmit={save} className="space-y-4">
        <Input name="name" label="Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
        <Textarea name="description" label="Description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
        <div className="space-y-1.5">
          <label className="text-[10px] font-mono uppercase tracking-widest text-muted-foreground">Preview Image</label>
          <div className="flex gap-2">
            <input
              value={form.image_url}
              onChange={(e) => setForm({ ...form, image_url: e.target.value })}
              placeholder="https://..."
              className="flex-1 bg-background border border-border px-3 h-10 text-sm focus:border-accent outline-none"
            />
            <label className="shrink-0 flex items-center justify-center size-10 border border-border cursor-pointer hover:border-accent transition-colors">
              <Upload className="size-4" />
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  setBusy(true);
                  try {
                    const ext = file.name.split(".").pop();
                    const path = `menu/${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;
                    const { error } = await supabase.storage.from("site_assets").upload(path, file);
                    if (error) throw error;
                    const { data: { publicUrl } } = supabase.storage.from("site_assets").getPublicUrl(path);
                    setForm((f) => ({ ...f, image_url: publicUrl }));
                  } catch (err: any) { toast.error(problem(err)); }
                  finally { setBusy(false); }
                }}
                disabled={busy}
              />
            </label>
          </div>
          {form.image_url && (
            <div className="mt-2 size-20 bg-muted border border-border overflow-hidden relative group">
              <img src={form.image_url} alt="" className="size-full object-cover" />
              <button
                type="button"
                onClick={() => setForm({ ...form, image_url: "" })}
                className="absolute inset-0 bg-black/60 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
              >
                <Trash2 className="size-4 text-white" />
              </button>
            </div>
          )}
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Input name="price" label="Price (e.g. $15)" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} required />
          <div>
            <span className="block font-mono text-[10px] uppercase tracking-widest text-muted-foreground mb-1.5">Calories</span>
            <div className="flex gap-2">
              <input type="number" value={form.calories} onChange={(e) => setForm({ ...form, calories: e.target.value === "" ? "" : Number(e.target.value) })}
                className="flex-1 min-w-0 bg-background border border-border h-10 px-3 text-sm focus:border-accent outline-none" />
              <button type="button" onClick={runAi} disabled={aiBusy || !form.name} title="Estimate with AI"
                className="inline-flex items-center gap-1 px-3 h-10 border border-accent/60 text-accent text-[10px] font-bold uppercase tracking-widest hover:bg-accent hover:text-primary-foreground disabled:opacity-50">
                {aiBusy ? <Loader2 className="size-3.5 animate-spin" /> : <Sparkles className="size-3.5" />} AI
              </button>
            </div>
            <label className="flex items-center gap-2 mt-2 text-[10px] font-mono uppercase tracking-widest text-muted-foreground">
              <input type="checkbox" checked={autoAi} onChange={(e) => setAutoAi(e.target.checked)} />
              Auto-estimate on save if empty
            </label>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <SelectField name="category_id" label="Category" value={form.category_id} onChange={(e) => setForm({ ...form, category_id: e.target.value })}
            options={[{ value: "", label: "- None -" }, ...categories.map((c) => ({ value: c.id, label: `${"- ".repeat(c.depth)}${c.name}` }))]} />
          <SelectField name="tag" label="Tag" value={form.tag} onChange={(e) => setForm({ ...form, tag: e.target.value })} options={[
            { value: "", label: "None" }, { value: "New", label: "New" },
            { value: "Chef's Pick", label: "Chef's Pick" }, { value: "Spicy", label: "Spicy" }, { value: "Local", label: "Local" },
          ]} />
        </div>
        <div className="grid grid-cols-2 gap-3 items-end">
          {!upgraded && <Input name="sort_order" label="Sort order" type="number" value={form.sort_order} onChange={(e) => setForm({ ...form, sort_order: Number(e.target.value) })} />}
          <label className="flex items-center gap-2 h-10">
            <input type="checkbox" checked={form.active} onChange={(e) => setForm({ ...form, active: e.target.checked })} /> Active
          </label>
        </div>
        <SaveBar busy={busy} onCancel={onClose} />
      </form>
    </Modal>
  );
}

/* Categories */

export function CategoriesSection() {
  const list = useCategories();
  const act = useActions();
  const [editing, setEditing] = useState<Partial<CategoryRow> | null>(null);
  const tree = useMemo(() => buildCategoryTree(list.rows), [list.rows]);
  const flat = useMemo(() => flattenTree(tree), [tree]);
  // A category cannot be moved into itself or into something below it.
  const own = flat.find((c) => c.id === editing?.id);
  const below = own ? descendantIds(own) : new Set<string>();

  const save = async (fd: FormData) => {
    const name = field(fd, "name");
    return act.put("menu_categories", editing?.id, {
      name, slug: field(fd, "slug") || name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""),
      parent_id: field(fd, "parent_id") || null, sort_order: Number(field(fd, "sort_order")), active: fd.has("active"),
    }, `${name} saved.`);
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <FilterBar>
        <p className="text-xs text-muted-foreground flex-1">Organize the menu with nested categories. Sub-categories can go as deep as you need.</p>
        <EditOnly><button onClick={() => setEditing({})} className={addButton}><Plus className="size-3.5" /> New root</button></EditOnly>
      </FilterBar>
      <ListState list={list} empty="No categories yet.">
        <div className="border border-border bg-surface/40 p-4"><Branch nodes={tree} act={act} onEdit={setEditing} /></div>
      </ListState>
      {editing && (
        <EntryForm title={editing.id ? "Edit Category" : "New Category"} onClose={() => setEditing(null)} onSave={save}>
          <Input name="name" label="Name" defaultValue={editing.name ?? ""} required />
          <Input name="slug" label="Slug (optional)" defaultValue={editing.slug ?? ""} />
          <SelectField name="parent_id" label="Parent" defaultValue={editing.parent_id ?? ""}
            options={[{ value: "", label: "- Top level -" }, ...flat.filter((c) => !below.has(c.id)).map((c) => ({ value: c.id, label: `${"- ".repeat(c.depth)}${c.name}` }))]} />
          <SortField value={editing.sort_order ?? nextSort(list.rows)} />
          <label className="flex items-center gap-2 h-10"><input type="checkbox" name="active" defaultChecked={editing.active ?? true} /> Active</label>
        </EntryForm>
      )}
    </div>
  );
}

/** One level of the tree; its entries can be dragged among each other. */
function Branch({ nodes, act, onEdit }: { nodes: CatNode[]; act: Actions; onEdit: (c: Partial<CategoryRow>) => void }) {
  const { upgraded } = usePanel();
  const { canEdit } = useCan();
  const order = useReorder<HTMLUListElement>(nodes.map((n) => n.id), (ids) => act.reorder("menu_categories", ids));
  const byId = new Map(nodes.map((n) => [n.id, n]));
  return (
    <ul ref={order.box}>
      {order.shown.map((id) => {
        const n = byId.get(id)!;
        return (
          <li key={id} data-sort={id} className={order.dragging === id ? "bg-accent/15" : ""}>
            <div className="flex items-center gap-1 py-1.5 border-b border-border/60">
              <div style={{ paddingLeft: n.depth * 20 }} className="flex-1 flex items-center gap-1 min-w-0">
                {upgraded && canEdit && (nodes.length > 1 ? <DragHandle {...order.handle(id, n.name)} /> : <span className="w-8" />)}
                <span className="font-medium truncate">{n.name}</span>
                {!n.active && <span className="ml-1 text-xs text-muted-foreground">Hidden</span>}
              </div>
              <EditOnly><button onClick={() => onEdit({ parent_id: n.id })} className="px-2 h-8 text-xs whitespace-nowrap text-muted-foreground hover:text-accent">+ Sub</button></EditOnly>
              <IconBtn label={`Edit ${n.name}`} onClick={() => onEdit(n)}><Pencil className="size-3.5" /></IconBtn>
              <IconBtn label={`Delete ${n.name}`} danger onClick={() => void act.remove("menu_categories", [id], n.name, `${n.children.length ? "Its sub-categories go too. " : ""}Its menu items stay, without a category.`)}><Trash2 className="size-3.5" /></IconBtn>
            </div>
            {n.children.length > 0 && <Branch nodes={n.children} act={act} onEdit={onEdit} />}
          </li>
        );
      })}
    </ul>
  );
}

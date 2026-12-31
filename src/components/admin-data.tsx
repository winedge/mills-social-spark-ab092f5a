import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type MutableRefObject } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import type { AdminPageId } from "@/lib/admin-search";
import { problem } from "@/lib/problem";
import { isSetupMissing, pageLevel, type Access } from "@/lib/team-access";
import { Empty, LoaderBlock } from "@/components/admin-ui";

/* Loading and saving for the admin pages: lists that keep themselves fresh, and changes that always say how they went. */

/** The database types file does not know the columns added by supabase/admin-upgrade.sql. */
export const db = supabase as any;

/** Lists where something new waits for an answer; the side menu shows how many. */
const WAITING = {
  reservations: ["reservations", "new"],
  spaces: ["space_reservations", "new"],
  messages: ["contact_messages", "new"],
  applications: ["job_applications", "pending"],
} as const;
export type Counts = Partial<Record<AdminPageId, number>>;

const EVERY_MS = 30_000;

type Panel = {
  /** admin-upgrade.sql has been run. Null until known. */
  upgraded: boolean | null;
  counts: Counts;
  /** tick: every half minute. nudge: something was changed here, or someone came back to this tab. */
  beat: { tick: number; nudge: number };
  refresh: () => void;
  /** True while a row is being dragged, so that a list does not reload under the finger. */
  held: MutableRefObject<boolean>;
};
const PanelContext = createContext<Panel | null>(null);
export function usePanel(): Panel {
  const panel = useContext(PanelContext);
  if (!panel) throw new Error("usePanel needs a PanelProvider");
  return panel;
}

export function PanelProvider({ access, children }: { access: Access; children: React.ReactNode }) {
  const [upgraded, setUpgraded] = useState<boolean | null>(null);
  const [counts, setCounts] = useState<Counts>({});
  const [beat, setBeat] = useState({ tick: 0, nudge: 0 });
  const held = useRef(false);
  const refresh = useCallback(() => setBeat((b) => ({ ...b, nudge: b.nudge + 1 })), []);

  useEffect(() => {
    let last = Date.now();
    const timer = setInterval(() => { if (!document.hidden) { last = Date.now(); setBeat((b) => ({ ...b, tick: b.tick + 1 })); } }, EVERY_MS);
    const back = () => { if (!document.hidden && Date.now() - last > 5_000) { last = Date.now(); refresh(); } };
    document.addEventListener("visibilitychange", back);
    window.addEventListener("focus", back);
    return () => { clearInterval(timer); document.removeEventListener("visibilitychange", back); window.removeEventListener("focus", back); };
  }, [refresh]);

  useEffect(() => {
    let current = true;
    for (const page of Object.keys(WAITING) as (keyof typeof WAITING)[]) {
      if (pageLevel(access, page) === "none") continue;
      const [table, status] = WAITING[page];
      // A missed count just waits for the next round.
      db.from(table).select("id", { count: "exact", head: true }).eq("status", status)
        .then(({ count, error }: { count: number | null; error: unknown }) => { if (current && !error) setCounts((c) => ({ ...c, [page]: count ?? 0 })); });
    }
    return () => { current = false; };
  }, [access, beat]);

  useEffect(() => {
    if (upgraded !== null) return;
    let current = true;
    db.from("deleted_items").select("id").limit(1).then(({ error }: { error: { code?: string } | null }) => {
      if (!current || (error && !isSetupMissing(error))) return; // no connection: asked again at the next beat
      setUpgraded(!error);
      if (!error) db.rpc("trash_purge").then(() => {});
    });
    return () => { current = false; };
  }, [upgraded, beat]);

  const value = useMemo(() => ({ upgraded, counts, beat, refresh, held }), [upgraded, counts, beat, refresh]);
  return <PanelContext.Provider value={value}>{children}</PanelContext.Provider>;
}

/** For administrators, until the database has the new columns. */
export function UpgradeNotice() {
  return (
    <section className="max-w-3xl border border-accent/60 bg-accent/10 p-6">
      <h2 className="font-display text-2xl uppercase">One step left</h2>
      <p className="mt-2 text-sm text-muted-foreground">
        Undo, staff notes, phone bookings, drag to reorder, show and hide dates and "sold out today" need new fields in the database.
        In Lovable, open Cloud, then SQL editor. Run the file team-setup.sql if you have not done so yet, then admin-upgrade.sql, and reload this page.
      </p>
    </section>
  );
}

/* ---------- Lists ---------- */

export type List<T> = { rows: T[]; loading: boolean; error: string };
const PAGE = 1000; // the most rows the database gives in one answer

async function loadAll<T>(table: string, select: string, narrow: (q: any) => any): Promise<T[]> {
  const out: T[] = [];
  for (;;) {
    const { data, error } = await narrow(db.from(table).select(select)).order("id").range(out.length, out.length + PAGE - 1);
    if (error) throw error;
    out.push(...data);
    if (data.length < PAGE) return out;
  }
}

/**
 * All rows of a table. Loads again after every change and when someone returns to the tab;
 * `live` lists also every half minute. `narrow` filters and sorts: give `key` a new value when it changes.
 */
export function useRows<T>(table: string, narrow: (q: any) => any, { live = false, key = "", select = "*", skip = false } = {}): List<T> {
  const { beat, held } = usePanel();
  const [got, setGot] = useState<{ key: string; rows: T[] } | null>(null);
  const [error, setError] = useState("");
  const tick = live ? beat.tick : 0;
  useEffect(() => {
    if (skip || held.current) return;
    let current = true;
    loadAll<T>(table, select, narrow).then(
      (rows) => { if (current && !held.current) { setGot({ key, rows }); setError(""); } },
      (e) => { if (current) setError(problem(e)); },
    );
    return () => { current = false; };
    // `narrow` is written inline by callers; `key` stands for it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [table, select, key, skip, tick, beat.nudge]);
  const fresh = got?.key === key;
  return { rows: fresh ? got.rows : [], loading: !skip && !fresh && !error, error };
}

/** Loading, a problem with a button to try again, or the list. */
export function ListState({ list, empty, count = list.rows.length, children }: { list: List<unknown>; empty: string; count?: number; children: React.ReactNode }) {
  const { refresh } = usePanel();
  if (list.loading) return <LoaderBlock />;
  return (
    <>
      {list.error && (
        <p role="alert" className="flex flex-wrap items-center gap-3 border border-red-500/60 bg-red-500/10 p-4 text-sm">
          This list could not be loaded. {list.error}
          <button type="button" onClick={refresh} className="border border-border px-3 h-8 text-xs font-bold uppercase tracking-widest hover:border-accent hover:text-accent">Try again</button>
        </p>
      )}
      {count === 0 ? !list.error && <Empty label={empty} /> : children}
    </>
  );
}

/* ---------- Changes ---------- */

type Answer = { data: { id: string }[] | null; error: unknown };
const UNDO = { duration: 10_000 };

/** Every change goes through here: it says what happened, also when the database quietly changed nothing. */
export function useActions() {
  const { refresh, upgraded } = usePanel();
  return useMemo(() => {
    const save = async (query: PromiseLike<Answer>, done: string, undo?: () => void): Promise<boolean> => {
      const { data, error } = await query;
      refresh();
      if (error || !data?.length) {
        toast.error(error ? problem(error) : "Nothing was changed. It may be gone already, or your role does not allow it.");
        return false;
      }
      toast.success(done, undo && { ...UNDO, action: { label: "Undo", onClick: undo } });
      return true;
    };
    /** The same change for one or more rows. */
    const update = (table: string, ids: string[], values: object, done: string, undo?: () => void) =>
      save(db.from(table).update(values).in("id", ids).select("id"), done, undo);
    /** Saves a form: a new row when there is no id yet. */
    const put = (table: string, id: string | undefined, values: object, done: string) =>
      id ? update(table, [id], values, done) : save(db.from(table).insert(values).select("id"), done);

    const restore = async (batch: string) => {
      const { error } = await db.rpc("trash_restore", { _batch: batch });
      refresh();
      if (error) toast.error(problem(error));
      else toast.success("It is back.");
    };
    /** Deletes with an Undo button. Asks first for several rows, for `warning`, and as long as undo is not set up. */
    const remove = async (table: string, ids: string[], name: string, warning = ""): Promise<boolean> => {
      const what = ids.length === 1 ? name : `${ids.length} entries`;
      if ((warning || ids.length > 1 || !upgraded) && !confirm([`Delete ${what}?`, warning, upgraded ? "" : "This cannot be undone."].filter(Boolean).join(" "))) return false;
      if (!upgraded) return save(db.from(table).delete().in("id", ids).select("id"), `Deleted ${what}.`);
      const { data, error } = await db.rpc("admin_delete", { _table: table, _ids: ids });
      refresh();
      if (error) { toast.error(problem(error)); return false; }
      toast.success(`Deleted ${what}.`, { ...UNDO, action: { label: "Undo", onClick: () => void restore(data.batch) } });
      return true;
    };
    /** Removes something from Recently deleted, for good. */
    const erase = async (ids: number[], name: string) => {
      if (confirm(`Delete ${name} for good? This cannot be undone.`)) await save(db.from("deleted_items").delete().in("id", ids).select("id"), `${name} is gone for good.`);
    };
    const reorder = async (table: string, ids: string[]): Promise<boolean> => {
      const { error } = await db.rpc("admin_reorder", { _table: table, _ids: ids });
      refresh();
      if (error) toast.error(problem(error));
      else toast.success("Order saved.", { id: "order" });
      return !error;
    };
    return { update, put, restore, remove, erase, reorder };
  }, [refresh, upgraded]);
}
export type Actions = ReturnType<typeof useActions>;

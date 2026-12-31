import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { useMemo, useState, useEffect, useRef } from "react";
import { Beer, ChevronRight, CupSoda, Info, Martini, Maximize2, Search, SlidersHorizontal, TriangleAlert, Utensils, Wine, X } from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { StorageImage } from "@/components/storage-image";
import { SiteFooter } from "@/components/site-footer";
import { useMenuItems, useMenuCategories, useDailySpecialsState, type DbMenuCategory, type DbDailySpecial } from "@/lib/content";
import { isSoldOut } from "@/lib/venue-day";
import {
  Dialog,
  DialogContent,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";


const calorieRanges = [
  { id: "all", label: "All Calories", min: 0, max: Infinity },
  { id: "light", label: "Under 300", min: 0, max: 299 },
  { id: "mid", label: "300 to 600", min: 300, max: 600 },
  { id: "hearty", label: "600 to 900", min: 600, max: 900 },
  { id: "indulgent", label: "900+", min: 900, max: Infinity },
] as const;

type CalId = (typeof calorieRanges)[number]["id"];
const calIds = calorieRanges.map((c) => c.id) as [CalId, ...CalId[]];

// Only a filter someone has picked appears in the address, so the menu opens at plain /menu.
const menuSchema = z.object({
  catId: z.string().min(1).optional().catch(undefined),
  q: z.string().min(1).optional().catch(undefined),
  cal: z.enum(calIds).exclude(["all"]).optional().catch(undefined),
});

/** Shown even if the kitchen's menu entry forgets it; Jay asked for it on both BLTs until the kitchen confirms. */
const nutWarning = (item: { name: string; tag?: string | null }) =>
  /walnut|nuts/i.test(item.tag ?? "") ? item.tag! : /ray ray'?s blt/i.test(item.name) ? "Contains walnuts" : null;

import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/menu")({
  validateSearch: (search) => menuSchema.parse(search),
  head: () =>
    pageHead(
      "/menu",
      "Food, Drinks & Happy Hour Menu | Mill's Modern Social Tempe",
      "See our lunch, dinner, drink and happy hour menus: wings, tacos, sliders, flatbreads and cocktails in Tempe, AZ.",
    ),
  component: MenuPage,
});

type TreeNode = DbMenuCategory & { children: TreeNode[]; depth: number };

function buildTree(cats: DbMenuCategory[]): TreeNode[] {
  const byId = new Map<string, TreeNode>();
  cats.forEach((c) => byId.set(c.id, { ...c, children: [], depth: 0 }));
  const roots: TreeNode[] = [];
  byId.forEach((node) => {
    if (node.parent_id && byId.has(node.parent_id)) {
      const parent = byId.get(node.parent_id)!;
      node.depth = parent.depth + 1;
      parent.children.push(node);
    } else {
      roots.push(node);
    }
  });
  // Recompute depth via BFS to be safe when parents processed after children
  const walk = (n: TreeNode, d: number) => {
    n.depth = d;
    n.children.forEach((c) => walk(c, d + 1));
  };
  roots.forEach((r) => walk(r, 0));
  return roots;
}

function collectDescendantIds(node: TreeNode): Set<string> {
  const set = new Set<string>([node.id]);
  const walk = (n: TreeNode) => {
    n.children.forEach((c) => {
      set.add(c.id);
      walk(c);
    });
  };
  walk(node);
  return set;
}

function findNode(nodes: TreeNode[], id: string): TreeNode | null {
  for (const n of nodes) {
    if (n.id === id) return n;
    const found = findNode(n.children, id);
    if (found) return found;
  }
  return null;
}

function MenuPage() {
  const { catId = "", q = "", cal = "all" } = Route.useSearch();
  const navigate = Route.useNavigate();
  const [query, setQuery] = useState(q);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const { items: dbItems, loading: itemsLoading } = useMenuItems();
  const { items: cats, loading: catsLoading } = useMenuCategories();
  const { items: specials } = useDailySpecialsState();

  const loading = itemsLoading || catsLoading;

  const tree = useMemo(() => buildTree(cats), [cats]);
  const nameById = useMemo(() => {
    const m = new Map<string, string>();
    cats.forEach((c) => m.set(c.id, c.name));
    return m;
  }, [cats]);

  const activeCal = calorieRanges.find((r) => r.id === cal) ?? calorieRanges[0];

  const selectedIds = useMemo(() => {
    if (!catId) return null;
    const node = findNode(tree, catId);
    return node ? collectDescendantIds(node) : new Set([catId]);
  }, [catId, tree]);

  const filtered = useMemo(() => {
    if (loading) return [];
    const needle = query.trim().toLowerCase();
    return dbItems.filter((i) => {
      const inCat = !selectedIds || (i.category_id && selectedIds.has(i.category_id));
      const inQ =
        !needle ||
        i.name.toLowerCase().includes(needle) ||
        (i.description ?? "").toLowerCase().includes(needle);
      // Items without a calorie value only show when no calorie filter is active
      const c = i.calories ?? null;
      const inCal =
        activeCal.id === "all" ? true : c != null && c > 0 && c >= activeCal.min && c <= activeCal.max;
      return inCat && inQ && inCal;
    });
  }, [dbItems, selectedIds, query, activeCal, loading]);


  const catOrder = useMemo(() => {
    const m = new Map<string, number>();
    let i = 0;
    const walk = (n: TreeNode) => {
      m.set(n.id, i++);
      n.children.forEach(walk);
    };
    tree.forEach(walk);
    return m;
  }, [tree]);

  const slugById = useMemo(() => {
    const m = new Map<string, string>();
    cats.forEach((c) => m.set(c.id, c.slug));
    return m;
  }, [cats]);

  const dailyCatId = useMemo(() => cats.find((c) => c.slug === "daily-specials")?.id ?? "", [cats]);
  const isDailyTab = !!dailyCatId && catId === dailyCatId;

  const grouped = useMemo(() => {
    const g = new Map<string, { items: typeof filtered; order: number; id: string }>();
    for (const i of filtered) {
      const label = (i.category_id && nameById.get(i.category_id)) || i.category || "Other";
      const order = (i.category_id ? catOrder.get(i.category_id) : undefined) ?? Number.MAX_SAFE_INTEGER;
      if (!g.has(label)) g.set(label, { items: [], order, id: i.category_id || "" });
      g.get(label)!.items.push(i);
    }
    return Array.from(g.entries())
      .sort((a, b) => a[1].order - b[1].order)
      .map(([label, v]) => {
        const slug = slugById.get(v.id) ?? "";
        const hh = /^hh-\d+-food$/.test(slug) ? "food" : /^hh-\d+-drinks$/.test(slug) ? "drinks" : null;
        return { id: v.id, label, items: v.items, hh };
      });
  }, [filtered, nameById, catOrder, slugById]);


  const counts = useMemo(() => {
    const m = new Map<string, number>();
    // For each category node, count items where item's category_id is in its descendant set
    const walk = (n: TreeNode) => {
      const set = collectDescendantIds(n);
      let c = 0;
      for (const it of dbItems) if (it.category_id && set.has(it.category_id)) c++;
      if (n.slug === "daily-specials") c += specials.length; // specials are kept in their own table
      m.set(n.id, c);
      n.children.forEach(walk);
    };
    tree.forEach(walk);
    return m;
  }, [tree, dbItems, specials.length]);

  const happyHourPriceMap = useMemo(() => {
    const map = new Map<string, string>();
    const happy = tree.find((n) => n.name.toLowerCase().includes("happy hour"));
    if (happy) {
      happy.children.forEach((child) => {
        const match = child.name.match(/^\$(\d+)/);
        if (match && !map.has(match[1])) map.set(match[1], child.id);
      });
    }
    return map;
  }, [tree]);

  const filterBarRef = useRef<HTMLElement>(null);
  const resultsRef = useRef<HTMLDivElement>(null);
  const showResultsNext = useRef<"always" | "if-past" | null>(null);

  // Line the first result up just below the sticky filter bar.
  function showResults(when: "always" | "if-past") {
    const bar = filterBarRef.current;
    const results = resultsRef.current;
    if (!bar || !results) return;
    const barBottom = (parseFloat(getComputedStyle(bar).top) || 0) + bar.offsetHeight;
    const distance = results.getBoundingClientRect().top - barBottom;
    if (when === "if-past" && distance >= 0) return;
    const smooth =
      Math.abs(distance) < window.innerHeight && !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollBy({ top: distance, behavior: smooth ? "smooth" : "instant" });
  }

  // Runs once the new filter is on screen. Back/forward leaves the flag unset, so the router restores the old position.
  useEffect(() => {
    const when = showResultsNext.current;
    showResultsNext.current = null;
    if (when) showResults(when);
  }, [catId, cal, q]);

  // resetScroll: false stops the router jumping to the top of the page on every filter change.
  function setCat(id: string) {
    if (id === catId) return showResults("always");
    showResultsNext.current = "always";
    navigate({
      search: (prev: z.infer<typeof menuSchema>) => ({ ...prev, catId: id || undefined }),
      resetScroll: false,
    });
  }
  function setCal(id: CalId) {
    if (id === cal) return showResults("always");
    showResultsNext.current = "always";
    navigate({
      search: (prev: z.infer<typeof menuSchema>) => ({ ...prev, cal: id === "all" ? undefined : id }),
      resetScroll: false,
    });
  }
  function setSearch(value: string) {
    setQuery(value);
    showResultsNext.current = "if-past";
    navigate({
      search: (prev: z.infer<typeof menuSchema>) => ({ ...prev, q: value || undefined }),
      replace: true,
      resetScroll: false,
    });
  }
  function toggleExpand(id: string) {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  }

  const activeName = catId ? nameById.get(catId) ?? "All" : "All";

  const renderNode = (node: TreeNode) => {
    const active = catId === node.id;
    const hasChildren = node.children.length > 0;
    const open = expanded.has(node.id) || active || node.children.some((c) => c.id === catId);
    return (
      <li key={node.id}>
        <div className={`flex items-center gap-1 group`}>
          {hasChildren ? (
            <button
              onClick={() => toggleExpand(node.id)}
              aria-label={open ? "Collapse" : "Expand"}
              className="p-1.5 text-muted-foreground hover:text-foreground shrink-0"
            >
              <ChevronRight className={`size-3.5 transition-transform ${open ? "rotate-90" : ""}`} />
            </button>
          ) : (
            <span className="w-6 shrink-0" />
          )}
          <button
            onClick={() => setCat(node.id)}
            className={`flex-1 flex items-center justify-between gap-2 px-3 py-2 text-xs font-bold uppercase tracking-widest border transition ${
              active
                ? "bg-accent text-primary-foreground border-accent"
                : "border-border/60 text-foreground hover:border-accent/60"
            }`}
          >
            <span className="truncate">{node.name}</span>
            <span className={`font-mono text-[10px] ${active ? "text-primary-foreground/70" : "text-muted-foreground"}`}>
              {counts.get(node.id) ?? 0}
            </span>
          </button>
        </div>
        {hasChildren && open && (
          <ul className="mt-1 ml-4 pl-3 border-l border-border/50 space-y-1">
            {node.children.map(renderNode)}
          </ul>
        )}
      </li>
    );
  };

  return (
    <div className="bg-background text-foreground font-body min-h-screen">
      <SiteHeader showTicker={false} />

      {/* Hero */}
      <section className="px-6 pt-14 md:pt-20 pb-8 md:pb-12 max-w-7xl mx-auto">
        <span className="font-mono text-accent text-xs tracking-[0.3em] block mb-4">
          KITCHEN · BAR · DRAFTS
        </span>
        <h1 className="font-display text-5xl md:text-8xl lg:text-9xl uppercase leading-[0.9] mb-6 whitespace-nowrap overflow-hidden text-ellipsis">
          The <span className="text-accent">Menu</span>
        </h1>
        <p className="text-muted-foreground max-w-xl text-pretty">
          Elevated game-day food and craft cocktails. Browse by category or search for your favorite.
        </p>

        {/* Happy Hour emphasis panel */}
        <div className="mt-8 md:mt-10 relative overflow-hidden rounded-lg border border-accent/40 bg-card/60">
          <div className="pointer-events-none absolute -left-20 -top-24 h-64 w-64 rounded-full bg-accent/[0.08] blur-3xl" />
          <div className="pointer-events-none absolute -right-20 -bottom-24 h-64 w-64 rounded-full bg-accent/[0.05] blur-3xl" />
          <div className="absolute inset-y-0 left-0 w-1 bg-accent" />
          <div className="relative grid gap-6 p-5 md:p-7 md:grid-cols-[auto_1fr_auto] md:items-center">
            {/* Price tokens */}
            <div className="flex items-center gap-2 md:gap-3">
              {["6", "9", "12"].map((p, i) => {
                const catId = happyHourPriceMap.get(p);
                return (
                  <div key={p} className="flex items-center gap-2 md:gap-3">
                    {i > 0 && <span className="text-accent/50 text-xl leading-none">·</span>}
                    <button
                      onClick={() => {
                        if (catId) setCat(catId);
                      }}
                      className="flex items-baseline rounded-md border border-accent/50 bg-accent/10 px-2.5 py-1.5 md:px-3.5 md:py-2 cursor-pointer hover:bg-accent/20 hover:border-accent transition-colors"
                    >
                      <span className="font-mono text-accent text-xs md:text-sm">$</span>
                      <span className="font-display text-accent text-3xl md:text-5xl leading-none">
                        {p}
                      </span>
                    </button>
                  </div>
                );
              })}
            </div>

            {/* Headline */}
            <div className="min-w-0">
              <h2 className="font-display uppercase text-2xl md:text-4xl leading-[0.95] whitespace-nowrap overflow-hidden text-ellipsis">
                Happy Hour <span className="text-accent">Specials</span>
              </h2>
              <p className="font-mono text-[11px] md:text-xs tracking-[0.22em] uppercase text-muted-foreground mt-2">
                Every day 3PM to 7PM · Dine-in only
              </p>
            </div>

            {/* New item flag */}
            <div className="flex items-center gap-3 md:flex-col md:items-end md:gap-1 md:text-right">
              <span className="font-mono text-[10px] tracking-[0.3em] uppercase text-accent animate-pulse">
                New
              </span>
              <span className="font-display uppercase text-lg md:text-xl leading-none">
                Loaded Street Fries
              </span>
            </div>
          </div>
        </div>
      </section>


      {/* Sticky filter bar */}
      <section ref={filterBarRef} className="sticky top-20 lg:top-28 z-30 bg-background/95 backdrop-blur-md border-y border-border">
        <div className="md:hidden max-w-7xl mx-auto px-4 md:px-6 py-3 flex items-center gap-2">
          <div className="relative flex-1 min-w-0">
            <Search className="size-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <input
              value={query}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search the menu"
              className="bg-surface border border-border pl-9 pr-9 h-11 w-full text-sm outline-none focus:border-accent placeholder:text-muted-foreground"
            />
            {query && (
              <button
                onClick={() => setSearch("")}
                aria-label="Clear search"
                className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-muted-foreground hover:text-foreground"
              >
                <X className="size-4" />
              </button>
            )}
          </div>

          <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
            <SheetTrigger asChild>
              <button
                type="button"
                onClick={() => setSheetOpen(true)}
                className="shrink-0 h-11 px-4 border border-border bg-surface flex items-center gap-2 text-xs font-bold uppercase tracking-widest hover:border-accent"
              >
                <SlidersHorizontal className="size-4" />
                <span className="hidden sm:inline">{activeName}</span>
                <span className="sm:hidden">Filter</span>
              </button>
            </SheetTrigger>
            <SheetContent
              side="bottom"
              className="!top-auto !bottom-0 !z-[90] h-[min(40rem,85vh)] rounded-t-2xl border-t border-accent/20 bg-background/95 backdrop-blur-xl data-[state=open]:sheet-anim-in data-[state=closed]:sheet-anim-out [&_[data-radix-dialog-overlay]]:hidden overflow-y-auto pb-0 md:h-auto md:max-h-[85vh]"
            >
              <style>{`
                body:has([role="dialog"][data-state="open"]) nav[aria-label="Primary"] {
                  opacity: 0;
                  transform: translateY(110%);
                  pointer-events: none;
                  transition: opacity 180ms ease, transform 240ms var(--ease-out-expo);
                }
              `}</style>
              <div className="mx-auto mb-4 h-1.5 w-12 rounded-full bg-foreground/20" />
              <SheetHeader>
                <SheetTitle className="font-display text-2xl uppercase text-left">Filters</SheetTitle>
              </SheetHeader>

              <div className="mt-5">
                <div className="flex items-center justify-between mb-2">
                  <div className="font-mono text-[10px] text-muted-foreground tracking-widest">CATEGORY</div>
                  {catId && (
                    <button
                      onClick={() => setCat("")}
                      className="font-mono text-[10px] text-accent uppercase tracking-widest"
                    >
                      Clear
                    </button>
                  )}
                </div>
                <button
                  onClick={() => setCat("")}
                  className={`w-full flex items-center justify-between gap-2 px-3 py-2 text-xs font-bold uppercase tracking-widest border mb-2 ${
                    !catId ? "bg-accent text-primary-foreground border-accent" : "border-border/60"
                  }`}
                >
                  <span>All items</span>
                  <span className={`font-mono text-[10px] ${!catId ? "text-primary-foreground/70" : "text-muted-foreground"}`}>
                    {dbItems.length}
                  </span>
                </button>
                <ul className="space-y-1">{tree.map(renderNode)}</ul>
              </div>

              <div className="mt-6">
                <div className="font-mono text-[10px] text-muted-foreground tracking-widest mb-2">CALORIES</div>
                <div className="grid grid-cols-2 gap-2">
                  {calorieRanges.map((r) => {
                    const active = cal === r.id;
                    return (
                      <button
                        key={r.id}
                        onClick={() => setCal(r.id)}
                        className={`min-h-12 px-4 text-xs font-bold uppercase tracking-widest border transition-all hover:scale-[1.02] active:scale-[0.98] ${
                          active
                            ? "bg-accent text-primary-foreground border-accent shadow-[0_0_20px_-4px] shadow-accent/60"
                            : "border-border text-foreground hover:border-accent/50"
                        }`}
                      >
                        {r.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="sticky bottom-0 -mx-6 mt-6 px-6 pt-4 pb-4 bg-background/95 border-t border-border/70 shadow-[0_-18px_28px_-22px] shadow-accent/40 backdrop-blur-xl">
                <button
                  onClick={() => setSheetOpen(false)}
                  className="w-full h-12 bg-accent text-primary-foreground text-xs font-bold uppercase tracking-widest hover:brightness-110 active:scale-[0.98] transition"
                >
                  Show {filtered.length} {filtered.length === 1 ? "item" : "items"}
                </button>
              </div>
            </SheetContent>
          </Sheet>
        </div>

        {/* Desktop command grid */}
        <div className="hidden md:block">
          <div className="max-w-7xl mx-auto px-6 py-4">
            <div className="border border-border bg-surface/30">
              {/* Header / search row */}
              <div className="grid grid-cols-12 border-b border-border">
                <div className="col-span-3 border-r border-border p-3 bg-surface/40">
                  <h2 className="font-display text-xl uppercase tracking-tight text-foreground leading-8">Filter</h2>
                </div>
                <div className="col-span-9 relative flex items-center px-4 bg-background/40">
                  <Search className="size-4 mr-3 shrink-0 text-accent" aria-hidden="true" />
                  <input
                    value={query}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search the menu"
                    aria-label="Search the menu"
                    className="bg-transparent border-none outline-none w-full text-base text-foreground placeholder:text-muted-foreground py-3"
                  />
                </div>
              </div>

              {/* Category grid - no scroll */}
              <div
                className="grid border-b border-border"
                style={{ gridTemplateColumns: `repeat(${tree.length + 1}, minmax(0,1fr))` }}
              >
                {[{ id: "", name: "All", count: dbItems.length }, ...tree.map((n) => ({ id: n.id, name: n.name, count: counts.get(n.id) ?? 0 }))].map(
                  (c, idx, arr) => {
                    const inBranch = c.id !== "" && !!catId && (findNode(tree, c.id)?.children.some((ch) => collectDescendantIds(ch).has(catId)) ?? false);
                    const active = c.id === "" ? !catId : catId === c.id || inBranch;
                    const featured = /happy hour|daily special/i.test(c.name);
                    return (
                      <button
                        key={c.id || "all"}
                        onClick={() => setCat(c.id)}
                        className={`relative group flex flex-col items-start p-4 text-left transition-colors ${
                          idx < arr.length - 1 ? "border-r border-border" : ""
                        } ${active ? "bg-surface border-b-2 border-b-accent" : "hover:bg-surface/60 border-b-2 border-b-transparent"} ${
                          featured && !active ? "bg-accent/[0.06]" : ""
                        }`}
                      >
                        <span className={`text-xs mb-1 ${featured || active ? "text-accent" : "text-muted-foreground"}`}>
                          {c.count} {/daily special/i.test(c.name) ? (c.count === 1 ? "deal" : "deals") : c.count === 1 ? "item" : "items"}
                        </span>
                        <span
                          className={`font-display text-lg uppercase tracking-tight leading-[0.95] ${
                            active || featured ? "text-accent" : "text-foreground/80 group-hover:text-foreground"
                          }`}
                        >
                          {c.name}
                        </span>
                      </button>
                    );
                  },
                )}
              </div>

              {/* Sub-category row for the active top-level category */}
              {(() => {
                if (!catId) return null;
                const top = tree.find((n) => collectDescendantIds(n).has(catId));
                const subs = top?.children ?? [];
                if (subs.length === 0) return null;
                const renderSubs = (nodes: TreeNode[]) => (
                  <div className="flex flex-wrap gap-2">
                    {nodes.map((s) => {
                      const on = catId === s.id || collectDescendantIds(s).has(catId);
                      return (
                        <button
                          key={s.id}
                          onClick={() => setCat(s.id)}
                          className={`px-3 py-1.5 font-mono text-[11px] uppercase tracking-widest border transition-colors ${
                            on ? "bg-accent text-primary-foreground border-accent" : "border-border text-muted-foreground hover:text-foreground hover:border-accent/60"
                          }`}
                        >
                          {s.name}
                          <span className="ml-2 opacity-60">{counts.get(s.id) ?? 0}</span>
                        </button>
                      );
                    })}
                  </div>
                );
                const activeSub = subs.find((s) => collectDescendantIds(s).has(catId));
                return (
                  <div className="border-b border-border px-4 py-3 bg-background/40 space-y-2">
                    <div className="flex items-center gap-3">
                      <span className="font-mono text-[10px] text-accent shrink-0">{top!.name}</span>
                      {renderSubs(subs)}
                      {catId !== top!.id && (
                        <button onClick={() => setCat(top!.id)} className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground hover:text-accent">
                          Clear
                        </button>
                      )}
                    </div>
                    {activeSub && activeSub.children.length > 0 && (
                      <div className="pl-4 border-l border-border/60">{renderSubs(activeSub.children)}</div>
                    )}
                  </div>
                );
              })()}


              {/* Calorie range bar */}
              <div className="grid grid-cols-12">
                <div className="col-span-3 border-r border-border px-4 py-2 flex items-center justify-between bg-background/40">
                  <span className="text-sm text-muted-foreground">Calories</span>
                </div>
                <div className="col-span-9 flex">
                  {calorieRanges.map((r, i) => {
                    const active = cal === r.id;
                    return (
                      <button
                        key={r.id}
                        onClick={() => setCal(r.id)}
                        className={`flex-1 py-2 font-mono text-[11px] uppercase transition-colors ${
                          i < calorieRanges.length - 1 ? "border-r border-border" : ""
                        } ${active ? "bg-accent text-primary-foreground font-bold" : "text-muted-foreground hover:text-foreground hover:bg-surface/60"}`}
                      >
                        {r.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>


      <div ref={resultsRef} />
      {(!catId || isDailyTab) && <DailySpecialsStrip />}

      {/* Menu list */}
      {!isDailyTab && (
      <section className="px-4 md:px-6 py-12 md:py-16 max-w-7xl mx-auto">
        {loading ? (
          <div className="space-y-16 md:space-y-20">
            {[1, 2, 3].map((group) => (
              <div key={group} className="space-y-8">
                <div className="h-10 w-48 bg-surface animate-pulse border-b border-border" />
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-8 lg:gap-x-12 gap-y-8">
                  {[1, 2, 3, 4, 5, 6].map((item) => (
                    <div key={item} className="flex gap-4 pb-6 border-b border-border/60 animate-pulse">
                      <div className="size-20 md:size-24 bg-surface shrink-0" />
                      <div className="flex-1 space-y-3">
                        <div className="h-5 w-3/4 bg-surface" />
                        <div className="h-4 w-full bg-surface" />
                        <div className="flex justify-between items-center pt-2">
                          <div className="h-6 w-16 bg-surface" />
                          <div className="h-4 w-12 bg-surface" />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        ) : grouped.length === 0 ? (
          <p className="text-center text-muted-foreground font-mono text-sm py-24">
            Nothing matches. Try another search or clear the filter.
          </p>
        ) : (
          <div className="space-y-16 md:space-y-20">
            {grouped.map(({ id, label: section, items: list, hh }, gi) => (
              <div
                key={section}
                id={id ? `menu-section-${id}` : undefined}
                className={hh ? "relative border-2 border-accent/40 bg-accent/[0.04] p-5 md:p-8" : undefined}
              >
                {hh && grouped[gi - 1]?.hh !== hh && (
                  <div className="mb-8 flex items-center gap-4">
                    <span className="font-mono text-[10px] tracking-[0.3em] uppercase bg-accent text-primary-foreground px-3 py-1.5 whitespace-nowrap">
                      Happy Hour {hh === "food" ? "Food" : "Drinks"}
                    </span>
                    <span className="h-px flex-1 bg-accent/30" />
                  </div>
                )}
                <div className={`flex items-baseline justify-between mb-6 md:mb-8 pb-4 border-b ${hh ? "border-accent/40" : "border-border"}`}>
                  <h2 className="font-display text-3xl md:text-4xl uppercase">
                    {hh ? <span className="text-accent">{section}</span> : section}
                  </h2>
                  <span className="font-mono text-xs text-muted-foreground tracking-widest">
                    {list.length} {list.length === 1 ? "item" : "items"}
                  </span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-8 lg:gap-x-12 gap-y-6 md:gap-y-8">
                  {list.map((i) => (
                    <article
                      key={i.id}
                      className="group flex gap-4 pb-6 border-b border-border/60"
                    >
                      <div className="shrink-0">
                        {i.image_url ? (
                          <Dialog>
                            <DialogTrigger asChild>
                              <button className="size-20 md:size-24 bg-surface border border-border overflow-hidden relative group/img cursor-zoom-in">
                                <StorageImage
                                  src={i.image_url}
                                  imageWidth={240}
                                  alt={i.name}
                                  loading="lazy"
                                  className="absolute inset-0 size-full object-cover transition-transform duration-500 group-hover/img:scale-110"
                                  onError={(e) => {
                                    const target = e.currentTarget;
                                    target.style.display = 'none';
                                    target.parentElement?.querySelector('.fallback-icon')?.classList.remove('hidden');
                                    // If this is a dialog trigger, we might want to prevent zoom
                                    target.parentElement?.classList.add('cursor-default');
                                    target.parentElement?.classList.remove('cursor-zoom-in');
                                  }}
                                />
                                <div className="absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 group-hover/img:opacity-100 transition-opacity">
                                  <Maximize2 className="size-5 text-white" />
                                </div>
                                <div className="fallback-icon hidden absolute inset-0"><NoPhoto slug={slugById.get(i.category_id ?? "")} /></div>
                              </button>
                            </DialogTrigger>
                            <DialogContent className="max-w-[95vw] md:max-w-3xl p-0 border-none bg-transparent shadow-none [&>button]:text-white [&>button]:bg-black/40 [&>button]:rounded-full [&>button]:size-10 [&>button]:hover:bg-black/60">
                              <div className="relative aspect-square w-full overflow-hidden rounded-lg">
                                <StorageImage
                                  src={i.image_url}
                                  alt={i.name}
                                  className="size-full object-cover animate-in zoom-in-95 duration-300"
                                />
                                <div className="absolute bottom-0 inset-x-0 p-6 bg-gradient-to-t from-black/80 to-transparent">
                                  <h3 className="font-display text-2xl text-white uppercase">{i.name}</h3>
                                  {i.description && (
                                    <p className="text-white/80 text-sm mt-1 max-w-lg">{i.description}</p>
                                  )}
                                </div>
                              </div>
                            </DialogContent>
                          </Dialog>
                        ) : (
                          <div className="size-20 md:size-24 border border-border overflow-hidden">
                            <NoPhoto slug={slugById.get(i.category_id ?? "")} />
                          </div>
                        )}
                      </div>
                      <div className="flex-1 min-w-0 flex flex-col justify-between">
                        <div>
                          <div className="flex flex-wrap items-center gap-2 mb-1.5">
                            <h3 className="font-display text-lg md:text-xl uppercase tracking-wide group-hover:text-accent transition-colors">
                              {i.name}
                            </h3>
                            {i.tag && !nutWarning(i) && (
                              <TooltipProvider>
                                <Tooltip>
                                  <TooltipTrigger asChild>
                                    <button className="flex items-center justify-center size-5 rounded-full border border-accent/40 text-accent hover:bg-accent hover:text-primary-foreground transition-colors shrink-0">
                                      <Info className="size-3" />
                                    </button>
                                  </TooltipTrigger>
                                  <TooltipContent side="right" className="bg-surface border border-border text-foreground font-mono text-[10px] uppercase tracking-widest">
                                    {i.tag}
                                  </TooltipContent>
                                </Tooltip>
                              </TooltipProvider>
                            )}
                          </div>
                          <p className="text-[13px] leading-relaxed text-muted-foreground text-pretty">
                            {i.description}
                          </p>
                          {nutWarning(i) && (
                            <p className="mt-1.5 flex items-center gap-1.5 text-xs font-semibold text-amber-300">
                              <TriangleAlert className="size-3.5 shrink-0" aria-hidden="true" /> {nutWarning(i)}
                            </p>
                          )}
                        </div>
                        <div className="mt-2 flex items-center justify-between">
                          <div className={`font-mono text-lg ${isSoldOut(i) ? "text-muted-foreground line-through" : "text-accent"}`}>{i.price}</div>
                          {isSoldOut(i) && <span className="border border-red-500/60 px-2 py-0.5 text-xs font-semibold text-red-400">Sold out today</span>}
                          {i.calories != null && i.calories > 0 && (
                            <div className="font-mono text-[10px] text-muted-foreground tracking-widest">
                              {i.calories} CAL
                            </div>
                          )}
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
      )}

      <SiteFooter />
    </div>
  );
}

/** One matching tile for every item that has no photo yet. */
function NoPhoto({ slug = "" }: { slug?: string }) {
  const Icon = /wine|champagne/.test(slug) ? Wine
    : /cocktail/.test(slug) ? Martini
    : /seltzer|non-alcoholic/.test(slug) ? CupSoda
    : /beer|bottle|draft/.test(slug) ? Beer
    : /drink/.test(slug) ? Martini
    : Utensils;
  return (
    <div className="grid size-full place-items-center bg-gradient-to-br from-accent/20 to-surface">
      <Icon className="size-8 text-accent" strokeWidth={1.5} aria-hidden="true" />
    </div>
  );
}

function DailySpecialsStrip() {
  const { items: specials, loading } = useDailySpecialsState();
  if (loading) {
    return (
      <section className="relative border-y-2 border-accent/40 bg-card/50 overflow-hidden">
        <div className="relative max-w-7xl mx-auto px-4 md:px-6 py-10 md:py-16">
          <div className="h-16 w-64 bg-surface animate-pulse mb-8" />
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="aspect-[4/3] bg-surface animate-pulse border border-border" />
            ))}
          </div>
        </div>
      </section>
    );
  }
  if (specials.length === 0) return null;
  return (
    <section className="relative border-y-2 border-accent/40 bg-card/50 overflow-hidden">
      <div className="pointer-events-none absolute -left-24 top-0 h-72 w-72 rounded-full bg-accent/[0.07] blur-3xl" />
      <div className="relative max-w-7xl mx-auto px-4 md:px-6 py-10 md:py-16">
        <div className="flex flex-wrap items-end justify-between gap-3 mb-8 pb-4 border-b border-accent/30">
          <div>
            <span className="font-mono text-[10px] tracking-[0.3em] uppercase text-accent block mb-2">
              Monday to Thursday
            </span>
            <h2 className="font-display text-4xl md:text-5xl uppercase leading-[0.9]">
              Daily <span className="text-accent">Specials</span>
            </h2>
          </div>
          <span className="font-mono text-[10px] tracking-widest text-muted-foreground">
            {specials.length} deals
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {specials.map((s: DbDailySpecial) => (
            <article
              key={s.id}
              className="group flex flex-col border border-border bg-background hover:border-accent/60 transition-colors overflow-hidden"
            >
              {/* Image top */}
              <div className="relative aspect-[4/5] bg-surface overflow-hidden border-b border-border">
                {s.image_url ? (
                  <StorageImage
                    src={s.image_url}
                    alt={`${s.title} - ${s.day} special`}
                    loading="lazy"
                    className="absolute inset-0 h-full w-full object-cover object-top transition-transform duration-500 group-hover:scale-105"
                  />
                ) : (
                  <div className="absolute inset-0 flex items-center justify-center bg-[radial-gradient(circle_at_30%_20%,color-mix(in_oklab,var(--accent)_18%,transparent),transparent_70%)]">
                    <span className="font-display text-5xl uppercase text-accent/30">{s.day.slice(0, 3)}</span>
                  </div>
                )}
                <span className="absolute left-0 top-0 font-mono text-[10px] tracking-[0.25em] uppercase bg-accent text-primary-foreground px-3 py-1.5">
                  {s.day}
                </span>
              </div>

              {/* Info bottom */}
              <div className="p-5 flex flex-col flex-1">
                <div className="flex flex-wrap items-center gap-2 mb-2">
                  <h3 className="font-display text-xl uppercase group-hover:text-accent transition-colors">
                    {s.title}
                  </h3>
                  {s.badge && (
                    <TooltipProvider>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <button className="flex items-center justify-center size-5 rounded-full border border-accent/40 text-accent hover:bg-accent hover:text-primary-foreground transition-colors shrink-0">
                            <Info className="size-3" />
                          </button>
                        </TooltipTrigger>
                        <TooltipContent side="right" className="bg-surface border border-border text-foreground font-mono text-[10px] uppercase tracking-widest">
                          {s.badge}
                        </TooltipContent>
                      </Tooltip>
                    </TooltipProvider>
                  )}
                </div>
                <p className="text-sm text-muted-foreground leading-relaxed">{s.description}</p>
                {s.price && (
                  <div className="mt-4 font-mono text-accent text-xl">{s.price}</div>
                )}
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>

  );
}

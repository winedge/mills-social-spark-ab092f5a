import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { useServerFn } from "@tanstack/react-start";
import {
  LogOut, Shield, Loader2, Mail, Calendar, Users, MapPin, KeyRound,
  LayoutDashboard, UtensilsCrossed, PartyPopper, Trophy,
  Settings as SettingsIcon, Menu as MenuIcon, X, Save,
  MessageCircle, ChevronRight, Sparkles, FolderTree, Eye, Activity,
  TrendingUp, Tv, CalendarClock, Upload, Briefcase, Radio, Trash2, UsersRound,
} from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Toaster } from "@/components/ui/sonner";
import { useStorageUrl } from "@/components/storage-image";
import { BookingList, BookingsPage } from "@/components/admin-bookings";
import { MarqueeSection, PartySection, PulseSection, SpecialsSection, SportsSection } from "@/components/admin-content";
import { AdminCredentials } from "@/components/admin-credentials";
import { db, PanelProvider, UpgradeNotice, usePanel, useActions, type Counts } from "@/components/admin-data";
import { ApplicationsSection, CareersSection, MessagesSection, SubscribersSection, TrashSection, WifiGuestsSection } from "@/components/admin-inbox";
import { CategoriesSection, MenuSection } from "@/components/admin-menu";
import { AdminNflSection } from "@/components/admin-nfl-section";
import { AdminTeamSection } from "@/components/admin-team-section";
import { UfcAdminWrapper } from "@/components/admin-ufc-wrapper";
import { AccessLevel, EditOnly, Empty, Input, LoaderBlock, Textarea, ToggleActive, useCan, useUnsaved } from "@/components/admin-ui";
import { AdminUnifiSettings } from "@/components/admin-unifi-settings";
import { AdminWifiSection } from "@/components/admin-wifi-section";
import logo from "@/assets/mills-logo.png";
import { BOOKING_TABS, currentTab, OVERVIEW_TABS, parseAdminSearch, PARTY_TABS, TEAM_TABS, UFC_TABS, type AdminPageId } from "@/lib/admin-search";
import { getAnalytics, type AnalyticsStats } from "@/lib/analytics.functions";
import { heroVideoSource } from "@/lib/hero-video";
import { problem } from "@/lib/problem";
import { PUBLIC_PATHS } from "@/lib/seo";
import { ADMIN_ACCESS, areaLevel, hasAnyAccess, isSetupMissing, pageLevel, type Access } from "@/lib/team-access";

export const Route = createFileRoute("/admin")({
  // The open page lives in the address, so refresh, Back and bookmarks all return to it.
  validateSearch: parseAdminSearch,
  head: ({ match }) => ({
    meta: [
      { title: `${sectionLabel(match.search.page ?? "overview")} | Admin - Mill's Modern Social` },
      { name: "description", content: "Admin panel." },
      { name: "robots", content: "noindex, nofollow" },
      { property: "og:title", content: "Admin | Mill's Modern Social" },
      { property: "og:description", content: "Manage Mill's Modern Social content and bookings." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AdminPage,
});

type Section = AdminPageId;

type NavItem = { id: Section; label: string; icon: any };
type NavGroup = { label: string; icon: any; children: NavItem[] };
type NavEntry = NavItem | NavGroup;

const isGroup = (e: NavEntry): e is NavGroup => "children" in e;

const NAV: NavEntry[] = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  {
    label: "Bookings", icon: Calendar, children: [
      { id: "reservations", label: "Table Reservations", icon: Calendar },
      { id: "spaces", label: "Space Requests", icon: MapPin },
    ],
  },
  {
    label: "Menu", icon: UtensilsCrossed, children: [
      { id: "menu", label: "Menu Items", icon: UtensilsCrossed },
      { id: "categories", label: "Categories", icon: FolderTree },
    ],
  },
  {
    label: "Homepage", icon: Sparkles, children: [
      { id: "hero", label: "Hero Video", icon: Upload },
      { id: "specials", label: "Daily Specials", icon: UtensilsCrossed },
      { id: "pulse", label: "Weekly Pulse", icon: CalendarClock },
      { id: "marquee", label: "Marquee Slider", icon: Tv },
    ],
  },
  { id: "party", label: "Party & Events", icon: PartyPopper },
  {
    label: "Sports", icon: Trophy, children: [
      { id: "sports", label: "Big Screen Schedule", icon: Trophy },
      { id: "ufc", label: "UFC Fight Nights", icon: Tv },
      { id: "nfl", label: "NFL 2026", icon: Tv },
    ],
  },
  {
    label: "Contact", icon: Mail, children: [
      { id: "messages", label: "Contact Messages", icon: MessageCircle },
      { id: "subscribers", label: "Newsletter", icon: Mail },
      { id: "wifiguests", label: "Wi-Fi Guests", icon: Mail },
      { id: "contactinfo", label: "Contact Details", icon: MapPin },
      { id: "wifi", label: "Guest Wi-Fi", icon: MapPin },
    ],
  },
  {
    label: "Careers", icon: Briefcase, children: [
      { id: "careers", label: "Job Listings", icon: Briefcase },
      { id: "applications", label: "Applications", icon: Users },
    ],
  },
  { id: "team", label: "Team & Roles", icon: UsersRound },
  { id: "trash", label: "Recently Deleted", icon: Trash2 },
  {
    label: "Settings", icon: SettingsIcon, children: [
      { id: "settings", label: "General", icon: SettingsIcon },
      { id: "unifi", label: "Wi-Fi Connection", icon: Radio },
      { id: "credentials", label: "Credentials", icon: Shield },
    ],
  },
];

const ALL_SECTIONS: NavItem[] = NAV.flatMap((e) => (isGroup(e) ? e.children : [e]));
const sectionLabel = (s: Section) => ALL_SECTIONS.find((n) => n.id === s)?.label ?? "";


/** What this person may do. Works before the team tables exist too: then only administrators get in. */
async function loadAccess(userId: string): Promise<Access> {
  const team = await (supabase as any).rpc("team_access") as { data: Access | null; error: { code?: string } | null };
  if (team.data && hasAnyAccess(team.data)) return team.data;
  const isAdmin = async () => {
    const { data, error } = await supabase.from("user_roles").select("role").eq("user_id", userId).eq("role", "admin").maybeSingle();
    if (error) throw error;
    return !!data;
  };
  if (await isAdmin()) return ADMIN_ACCESS;
  // No connection is not the same as no access.
  if (team.error && !isSetupMissing(team.error)) throw team.error;
  await supabase.rpc("claim_first_admin");
  if (await isAdmin()) return ADMIN_ACCESS;
  return team.data ?? { ...ADMIN_ACCESS, admin: false };
}

function AdminPage() {
  const [session, setSession] = useState<any>(undefined); // undefined until the saved sign-in has been read
  const [access, setAccess] = useState<Access | "failed" | null>(null);
  const userId: string | undefined = session?.user?.id;

  useEffect(() => {
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    return () => sub.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    setAccess(null);
    if (!userId) return;
    let current = true;
    loadAccess(userId).then((a) => { if (current) setAccess(a); }, () => { if (current) setAccess("failed"); });
    return () => { current = false; };
  }, [userId]);

  if (session === undefined || (session && !access)) {
    return <div className="min-h-screen bg-background grid place-items-center">
      <Loader2 className="size-8 animate-spin text-accent" /></div>;
  }
  if (!session || !access) return <AdminLogin />;
  if (access === "failed") {
    return <Notice title="Couldn't connect" text="Your access could not be checked. Please check the internet connection and try again."
      action="Try again" onAction={() => window.location.reload()} />;
  }
  const email: string = session.user.email ?? "";
  if (!hasAnyAccess(access)) return <NoAccess email={email} access={access} />;
  return <PanelProvider access={access}><Dashboard email={email} userId={session.user.id} access={access} /></PanelProvider>;
}

function AdminLogin() {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault(); setErr(null); setBusy(true);
    const fd = new FormData(e.currentTarget);
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: String(fd.get("email")), password: String(fd.get("password")),
      });
      if (error) throw error;
    } catch (e: any) { setErr(e?.message ?? "Failed"); } finally { setBusy(false); }
  };
  return (
    <div className="min-h-screen bg-background text-foreground grid place-items-center px-4">
      <div className="w-full max-w-md border border-border bg-surface p-8">
        <img src={logo} alt="Mill's" className="h-14 mx-auto mb-6" />
        <div className="flex items-center gap-2 mb-4 justify-center">
          <Shield className="size-4 text-accent" />
          <p className="font-mono text-[10px] tracking-[0.3em] text-accent uppercase">Admin Access</p>
        </div>
        <form onSubmit={submit} className="space-y-4">
          <Input name="email" type="email" label="Email" required autoComplete="email" />
          <Input name="password" type="password" label="Password" required autoComplete="current-password" />
          {err && <p className="text-sm text-red-500">{err}</p>}
          <button disabled={busy} className="w-full bg-accent text-primary-foreground py-3 font-bold uppercase tracking-widest text-sm hover:brightness-110 disabled:opacity-60">
            {busy ? "Signing in…" : "Sign in"}
          </button>
          <p className="text-center"><Link to="/reset" className="text-sm text-muted-foreground underline hover:text-accent">Forgot password?</Link></p>
        </form>
      </div>
    </div>
  );
}

function NoAccess({ email, access }: { email: string; access: Access }) {
  const signOut = { action: "Sign out", onAction: () => { supabase.auth.signOut(); } };
  if (access.status === "suspended") return <Notice title="Access paused" text={`Access for ${email} is paused. Ask an administrator to switch it back on.`} {...signOut} />;
  if (access.status === "active") return <Notice title="No role yet" text={`You are on the team as ${email}, but you have no role yet. Ask an administrator to add you to a team, then sign in again.`} {...signOut} />;
  return <Notice title="Not authorized" text={`${email} isn't on the team. If you were invited, open the link in your invitation email.`} {...signOut} />;
}

function Notice({ title, text, action, onAction }: { title: string; text: string; action: string; onAction: () => void }) {
  return (
    <div className="min-h-screen bg-background text-foreground grid place-items-center px-4">
      <div className="max-w-md text-center border border-border bg-surface p-8">
        <Shield className="size-8 text-accent mx-auto mb-4" />
        <h1 className="font-display text-3xl uppercase mb-2">{title}</h1>
        <p className="text-sm text-muted-foreground mb-6 break-words">{text}</p>
        <button onClick={onAction} className="px-6 h-11 bg-accent text-primary-foreground font-bold uppercase tracking-widest text-xs">{action}</button>
      </div>
    </div>
  );
}

/** The menu with only the pages this person may open. */
function navFor(access: Access): NavEntry[] {
  const allowed = (item: NavItem) => pageLevel(access, item.id) !== "none";
  return NAV.flatMap((e): NavEntry[] => {
    if (!isGroup(e)) return allowed(e) ? [e] : [];
    const children = e.children.filter(allowed);
    return children.length ? [{ ...e, children }] : [];
  });
}

function Dashboard({ email, userId, access }: { email: string; userId: string; access: Access }) {
  const { page: section = "overview", tab } = Route.useSearch();
  const navigate = Route.useNavigate();
  const level = pageLevel(access, section);
  const nav = useMemo(() => navFor(access), [access]);
  const [navOpen, setNavOpen] = useState(false);
  const { counts, upgraded } = usePanel();
  const waiting = Object.values(counts).reduce((n, c) => n + c, 0);
  // So that something new also shows on a tab in the background.
  useEffect(() => { document.title = `${waiting ? `(${waiting}) ` : ""}${sectionLabel(section)} | Admin - Mill's Modern Social`; }, [waiting, section]);
  const menuRef = useRef<HTMLElement>(null);
  // Keep the highlighted entry in sight, also after a refresh on a page far down the menu.
  useEffect(() => { menuRef.current?.querySelector('[aria-current="page"]')?.scrollIntoView({ block: "nearest" }); }, [section]);
  const openTab = (t: string) => navigate({ search: { page: section === "overview" ? undefined : section, tab: t }, resetScroll: false });

  return (
    <div className="min-h-screen bg-background text-foreground flex">
      <Toaster theme="dark" position="bottom-right" />
      {/* Sidebar */}
      <aside className={`fixed inset-y-0 left-0 z-40 flex w-68 flex-col bg-surface border-r border-border transform transition-transform lg:translate-x-0 ${navOpen ? "translate-x-0" : "-translate-x-full"}`}>
        <div className="p-6 border-b border-border flex items-center justify-between">
          <img src={logo} alt="Mill's" className="h-10" />
          <button className="lg:hidden" aria-label="Close menu" onClick={() => setNavOpen(false)}><X className="size-5" /></button>
        </div>
        <nav ref={menuRef} className="min-h-0 flex-1 p-3 space-y-1 overflow-y-auto [scrollbar-width:thin]">
          {nav.map((entry) => {
            if (!isGroup(entry)) {
              return (
                <NavButton key={entry.id} item={entry} count={counts[entry.id]} active={section === entry.id}
                  onClick={() => setNavOpen(false)} />
              );
            }
            const GI = entry.icon;
            const groupActive = entry.children.some((c) => c.id === section);
            return (
              <div key={entry.label} className="pt-3">
                <p className={`flex items-center gap-2 px-3 pb-1 font-mono text-[10px] uppercase tracking-[0.25em] ${groupActive ? "text-accent" : "text-muted-foreground/70"}`}>
                  <GI className="size-3" /> {entry.label}
                </p>
                <div className="space-y-1">
                  {entry.children.map((c) => (
                    <NavButton key={c.id} item={c} count={counts[c.id]} active={section === c.id} nested
                      onClick={() => setNavOpen(false)} />
                  ))}
                </div>
              </div>
            );
          })}
        </nav>

        <div className="shrink-0 p-4 border-t border-border">
          {access.name && <p className="text-sm font-medium truncate">{access.name}</p>}
          <p className="text-[10px] font-mono text-muted-foreground truncate" title={email}>{email}</p>
          <p className="mb-3 text-xs text-accent truncate">{access.admin ? "Administrator" : access.teams.join(", ")}</p>
          <Link to="/reset" className="mb-3 flex items-center gap-2 text-xs text-muted-foreground hover:text-accent"><KeyRound className="size-3.5" /> Change password</Link>
          <button onClick={() => supabase.auth.signOut()}
            className="w-full flex items-center justify-center gap-2 px-3 h-9 border border-border hover:border-accent hover:text-accent text-xs font-bold uppercase tracking-widest">
            <LogOut className="size-3.5" /> Sign out
          </button>
        </div>
      </aside>
      {navOpen && <div className="fixed inset-0 z-30 bg-black/60 lg:hidden" onClick={() => setNavOpen(false)} />}

      {/* Main */}
      <div className="flex-1 lg:ml-68 min-w-0">
        <header className="border-b border-border bg-surface/60 backdrop-blur sticky top-0 z-20">
          <div className="flex items-center gap-3 px-6 py-4">
            <button className="relative lg:hidden" aria-label="Open menu" onClick={() => setNavOpen(true)}><MenuIcon className="size-5" />{waiting > 0 && <span className="absolute -right-1 -top-1 size-2.5 rounded-full bg-accent" />}</button>
            <p className="font-mono text-[10px] tracking-[0.3em] text-accent uppercase">Mill's · Admin</p>
            <ChevronRight className="size-3 text-muted-foreground" />
            <h1 className="font-display text-lg uppercase tracking-tight">{sectionLabel(section)}</h1>
            {level === "view" && section !== "overview" && (
              <span className="ml-auto shrink-0 border border-border px-2 py-1 font-mono text-[10px] uppercase tracking-widest text-muted-foreground">View only</span>
            )}
          </div>
        </header>
        <main className="p-6">
          {level === "none" ? (
            <Empty label="Your role does not include this page" />
          ) : (
            <AccessLevel level={level}>
              {section === "overview" && access.admin && upgraded === false && <div className="mb-8"><UpgradeNotice /></div>}
              {section === "overview" && <Overview access={access} view={currentTab(OVERVIEW_TABS, tab)} onView={openTab} onNav={(page) => navigate({ search: { page } })} />}
              {section === "reservations" && <BookingsPage tab={currentTab(BOOKING_TABS, tab)} onTab={openTab} admin={access.admin} />}
              {section === "spaces" && <BookingList kind="space" />}
              {section === "menu" && <MenuSection />}
              {section === "categories" && <CategoriesSection />}
              {section === "party" && <PartySection tab={currentTab(PARTY_TABS, tab)} onTab={openTab} />}
              {section === "sports" && <SportsSection />}
              {section === "ufc" && <UfcAdminWrapper tab={currentTab(UFC_TABS, tab)} onTab={openTab} />}
              {section === "nfl" && <AdminNflSection />}
              {section === "messages" && <MessagesSection />}
              {section === "subscribers" && <SubscribersSection />}
              {section === "wifiguests" && <WifiGuestsSection />}
              {section === "contactinfo" && <ContactInfoSection />}
              {section === "wifi" && <AdminWifiSection />}
              {section === "hero" && <HeroVideoUploader />}
              {section === "specials" && <SpecialsSection />}
              {section === "pulse" && <PulseSection />}
              {section === "marquee" && <MarqueeSection />}
              {section === "settings" && <SettingsSection />}
              {section === "unifi" && <AdminUnifiSettings />}
              {section === "credentials" && <AdminCredentials />}
              {section === "careers" && <CareersSection />}
              {section === "applications" && <ApplicationsSection />}
              {section === "team" && <AdminTeamSection tab={currentTab(TEAM_TABS, tab)} onTab={openTab} userId={userId} />}
              {section === "trash" && <TrashSection admin={access.admin} />}
            </AccessLevel>
          )}
        </main>
      </div>
    </div>
  );
}

function NavButton({ item, count = 0, active, nested, onClick }: { item: NavItem; count?: number; active: boolean; nested?: boolean; onClick: () => void }) {
  const I = item.icon;
  return (
    <Link to="/admin" search={{ page: item.id === "overview" ? undefined : item.id }} activeOptions={{ explicitUndefined: true }} onClick={onClick}
      className={`w-full flex items-center gap-3 py-2.5 font-medium uppercase transition ${nested ? "pl-5 pr-2 text-[13px] tracking-normal" : "px-3 text-sm tracking-wider"} ${
        active ? "bg-accent/15 text-accent border-l-2 border-accent" : "text-muted-foreground hover:bg-muted/40 hover:text-foreground border-l-2 border-transparent"
      }`}>
      <I className="size-4 shrink-0" /> <span className="truncate text-left">{item.label}</span>
      {count > 0 && <span className="ml-auto shrink-0 bg-accent px-1.5 py-0.5 text-xs font-bold tabular-nums tracking-normal text-primary-foreground">{count}<span className="sr-only"> new</span></span>}
    </Link>
  );
}



/* ================= OVERVIEW ================= */

type OverviewView = (typeof OVERVIEW_TABS)[number];
const TRAFFIC_TITLE: Record<OverviewView, string> = {
  traffic: "Website visitors", visitors: "Unique visitors", views: "Page views", active: "On the site right now",
};

function Overview({ access, view, onView, onNav }: { access: Access; view: OverviewView; onView: (v: OverviewView) => void; onNav: (s: Section) => void }) {
  const { counts, beat } = usePanel();
  const [totals, setTotals] = useState<Counts>({});
  const [range, setRange] = useState<"week" | "month" | "year">("week");
  const [analytics, setAnalytics] = useState<AnalyticsStats | null>(null);
  const [aLoading, setALoading] = useState(true);
  const [aError, setAError] = useState<string | null>(null);

  const fetchAnalytics = useServerFn(getAnalytics);
  const traffic = areaLevel(access, "traffic") !== "none";
  const bookings = areaLevel(access, "bookings") !== "none";

  useEffect(() => {
    let current = true;
    for (const [page, table] of [["reservations", "reservations"], ["spaces", "space_reservations"], ["applications", "job_applications"]] as const) {
      if (pageLevel(access, page) === "none") continue;
      db.from(table).select("id", { count: "exact", head: true })
        .then(({ count, error }: { count: number | null; error: unknown }) => { if (current && !error) setTotals((t) => ({ ...t, [page]: count ?? 0 })); });
    }
    return () => { current = false; };
  }, [access, beat]);

  const live = view === "active";
  useEffect(() => {
    if (!traffic) return;
    let current = true;
    setALoading(true);
    setAError(null);
    fetchAnalytics({ data: { range } })
      .then((d) => { if (current) setAnalytics(d); })
      .catch((e: any) => {
        if (!current) return;
        setAnalytics(null);
        setAError(e?.message ? `Couldn't load traffic: ${e.message}` : "Couldn't load traffic data.");
      })
      .finally(() => { if (current) setALoading(false); });
    // The "right now" list keeps itself fresh; a missed update just waits for the next one.
    const timer = live ? setInterval(() => {
      fetchAnalytics({ data: { range } }).then((d) => { if (current) { setAnalytics(d); setAError(null); } }).catch(() => {});
    }, 30_000) : undefined;
    return () => { current = false; clearInterval(timer); };
  }, [range, live, traffic, fetchAnalytics]);

  const trafficRef = useRef<HTMLElement>(null);
  /** Opens a widget's details below; pressing it again goes back to the full chart. */
  const toggle = (v: OverviewView) => {
    onView(view === v ? "traffic" : v);
    trafficRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  };
  const showViews = view !== "visitors";
  const showVisitors = view !== "views";

  const cards = (["reservations", "spaces", "applications"] as const).filter((id) => pageLevel(access, id) !== "none")
    .map((id) => ({ id, label: id === "applications" ? "Job Applications" : sectionLabel(id), value: totals[id] ?? 0, badge: counts[id] ?? 0 }));
  const newTables = counts.reservations ?? 0, newSpaces = counts.spaces ?? 0;

  const peak = Math.max(1, ...(analytics?.series.map((s) => (showViews ? s.views : s.visitors)) ?? [0]));

  return (
    <div className="space-y-8">
      {!access.admin && <MyPages access={access} />}

      {/* Live analytics summary */}
      {(traffic || bookings) && <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {traffic && <>
        <StatTile icon={Activity} label="Active now" value={analytics?.activeNow ?? 0} accent hint="last 5 min" pressed={view === "active"} onClick={() => toggle("active")} />
        <StatTile icon={Users} label="Unique visitors" value={analytics?.totalVisitors ?? 0} hint={rangeLabel(range)} pressed={view === "visitors"} onClick={() => toggle("visitors")} />
        <StatTile icon={Eye} label="Page views" value={analytics?.totalViews ?? 0} hint={rangeLabel(range)} pressed={view === "views"} onClick={() => toggle("views")} />
        </>}
        {bookings && <StatTile icon={TrendingUp} label="Bookings" value={(totals.reservations ?? 0) + (totals.spaces ?? 0)} hint={`${newTables + newSpaces} new`}
          onClick={() => onNav(newSpaces > 0 && newTables === 0 ? "spaces" : "reservations")} />}
      </div>}

      {/* Traffic chart */}
      {traffic && <section ref={trafficRef} className="border border-border bg-surface/40 p-6 scroll-mt-20 scroll-mb-6">
        <div className="flex items-center justify-between mb-6 flex-wrap gap-3">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-widest text-accent mb-1">TRAFFIC</p>
            <h2 className="font-display text-2xl uppercase">{TRAFFIC_TITLE[view]}</h2>
          </div>
          {!live && <div className="flex border border-border">
            {(["week", "month", "year"] as const).map((r) => (
              <button key={r} onClick={() => setRange(r)}
                className={`px-4 h-9 text-[11px] font-bold uppercase tracking-widest border-r border-border last:border-r-0 ${
                  range === r ? "bg-accent text-primary-foreground" : "text-muted-foreground hover:text-foreground"
                }`}>
                {r === "week" ? "7 days" : r === "month" ? "30 days" : "12 months"}
              </button>
            ))}
          </div>}
        </div>
        {aLoading ? <div className="h-56 grid place-items-center"><Loader2 className="size-6 animate-spin text-accent" /></div> :
          aError ? <div className="h-56 grid place-items-center text-center text-muted-foreground font-mono text-xs px-4">{aError}</div> :
          live ? (analytics?.activePaths?.length ? (
            <PathList rows={analytics.activePaths.map((p) => ({ path: p.path, count: p.visitors }))} />
          ) : <div className="h-56 grid place-items-center text-muted-foreground font-mono text-xs">NOBODY IS ON THE SITE RIGHT NOW</div>) :
          !analytics || analytics.series.length === 0 ? <div className="h-56 grid place-items-center text-muted-foreground font-mono text-xs">NO DATA YET</div> : (
          <div>
            <div className="flex items-center gap-4 mb-3 font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
              {showViews && <span className="flex items-center gap-1.5"><span className="size-2.5 bg-accent" /> Views</span>}
              {showVisitors && <span className="flex items-center gap-1.5"><span className={`size-2.5 ${showViews ? "bg-accent/35" : "bg-accent"}`} /> Visitors</span>}
              <span className="ml-auto">Peak {peak} {showViews ? "views" : "visitors"}</span>
            </div>
            <div className="relative h-56 pl-10">
              {/* Y axis */}
              {[1, 0.75, 0.5, 0.25, 0].map((f) => (
                <div key={f} className="absolute inset-x-0 flex items-center gap-2" style={{ bottom: `${f * 100}%`, left: 0 }}>
                  <span className="w-9 text-right font-mono text-[9px] text-muted-foreground shrink-0">{Math.round(peak * f)}</span>
                  <span className="flex-1 border-t border-border/50" />
                </div>
              ))}
              <div className="absolute inset-y-0 left-10 right-0 flex items-end gap-[3px]">
                {analytics.series.map((s, idx) => {
                  const hv = (s.views / peak) * 100;
                  const hu = (s.visitors / peak) * 100;
                  return (
                    <div key={idx} className="flex-1 min-w-0 group relative h-full flex items-end justify-center gap-[2px]">
                      {showViews && <div className="w-1/2 bg-accent group-hover:brightness-125 transition-all"
                        style={{ height: `${Math.max(s.views > 0 ? 3 : 0.5, hv)}%` }} />}
                      {showVisitors && <div className={`w-1/2 transition-all ${showViews ? "bg-accent/35 group-hover:bg-accent/60" : "bg-accent group-hover:brightness-125"}`}
                        style={{ height: `${Math.max(s.visitors > 0 ? 3 : 0.5, hu)}%` }} />}
                      <div className={`pointer-events-none absolute bottom-full mb-2 hidden group-hover:block bg-background border border-border px-2 py-1 text-[10px] font-mono whitespace-nowrap z-10 ${idx * 2 < analytics.series.length ? "left-0" : "right-0"}`}>
                        {s.date} · {s.views} views · {s.visitors} visitors
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
            <div className="flex justify-between mt-3 pl-10 font-mono text-[10px] text-muted-foreground uppercase tracking-widest">
              <span>{analytics.series[0]?.date}</span>
              <span>{analytics.series[analytics.series.length - 1]?.date}</span>
            </div>

            {showViews && analytics.topPaths.length > 0 && (
              <div className="mt-6 pt-6 border-t border-border">
                <p className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground mb-3">TOP PAGES</p>
                <PathList rows={analytics.topPaths.map((p) => ({ path: p.path, count: p.views }))} />
              </div>
            )}
          </div>
        )}
      </section>}

      {/* Booking cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {cards.map((c) => (
          <button key={c.id} onClick={() => onNav(c.id)}
            className="text-left border border-border bg-surface/40 p-6 hover:border-accent transition">
            <p className="font-mono text-[10px] tracking-widest uppercase text-muted-foreground mb-2">{c.label}</p>
            <div className="flex items-end justify-between">
              <span className="font-display text-5xl">{c.value}</span>
              {c.badge > 0 && <span className="bg-accent text-primary-foreground px-2 py-1 text-[10px] font-mono uppercase tracking-widest">{c.badge} new</span>}
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}

/** For team members: who they are here, and a button for each page their role opens. */
function MyPages({ access }: { access: Access }) {
  const pages = ALL_SECTIONS.filter((p) => p.id !== "overview" && pageLevel(access, p.id) !== "none");
  return (
    <section className="border border-border bg-surface/40 p-6">
      <h2 className="font-display text-2xl uppercase">Hi {access.name ?? "there"}</h2>
      <p className="mt-1 mb-5 text-sm text-muted-foreground">
        {access.teams.length > 0 ? `You are in ${access.teams.join(", ")}. ` : ""}These are your pages.
      </p>
      <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
        {pages.map((p) => (
          <Link key={p.id} to="/admin" search={{ page: p.id }} className="flex items-center gap-3 border border-border px-4 h-12 text-sm hover:border-accent hover:text-accent transition">
            <p.icon className="size-4 shrink-0 text-accent" /> <span className="truncate">{p.label}</span>
            {pageLevel(access, p.id) === "view" && <span className="ml-auto text-xs text-muted-foreground">View only</span>}
          </Link>
        ))}
      </div>
    </section>
  );
}

function rangeLabel(r: "week" | "month" | "year") {
  return r === "week" ? "past 7 days" : r === "month" ? "past 30 days" : "past 12 months";
}

/** Pages with a count each, most first. Opens the page in a new tab. */
function PathList({ rows }: { rows: { path: string; count: number }[] }) {
  return (
    <div className="space-y-1.5">
      {rows.map(({ path, count }) => {
        const line = (
          <>
            <span className="font-mono text-muted-foreground group-hover:text-foreground truncate flex-1">{path || "/"}</span>
            <span className="w-20 sm:w-32 h-1.5 bg-muted">
              <span className="block h-full bg-accent" style={{ width: `${(count / rows[0].count) * 100}%` }} />
            </span>
            <span className="font-mono text-accent w-12 text-right">{count}</span>
          </>
        );
        const row = "flex items-center gap-3 text-xs py-1";
        // Visitors' browsers report these addresses, so only our own known pages become links.
        return PUBLIC_PATHS.includes(path)
          ? <a key={path} href={path} target="_blank" rel="noreferrer" className={`${row} group`}>{line}</a>
          : <div key={path} className={row}>{line}</div>;
      })}
    </div>
  );
}

function StatTile({ icon: Icon, label, value, hint, accent, pressed, onClick }: { icon: any; label: string; value: number; hint?: string; accent?: boolean; pressed?: boolean; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={pressed}
      className={`text-left border p-5 transition hover:border-accent ${pressed ? "border-accent bg-accent/15" : `bg-surface/40 ${accent ? "border-accent/60" : "border-border"}`}`}>
      <div className="flex items-center gap-2 mb-3">
        <Icon className={`size-3.5 ${accent ? "text-accent" : "text-muted-foreground"}`} />
        <p className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">{label}</p>
      </div>
      <div className={`font-display text-4xl ${accent ? "text-accent" : ""}`}>{value}</div>
      {hint && <p className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground mt-1">{hint}</p>}
    </button>
  );
}

/* ================= SETTINGS ================= */

function HeroVideoUploader() {
  return <div className="grid gap-6 lg:grid-cols-2">
    <HeroVideoUpload variant="desktop" />
    <HeroVideoUpload variant="mobile" />
  </div>;
}

function HeroVideoUpload({ variant }: { variant: "desktop" | "mobile" }) {
  const column = variant === "desktop" ? "hero_video_url" : "mobile_hero_video_url";
  const label = variant === "desktop" ? "Desktop · Horizontal" : "Mobile · Vertical";
  const fileInput = useRef<HTMLInputElement>(null);
  const [current, setCurrent] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const load = async () => {
    const { data, error } = await supabase.from("site_media").select("hero_video_url, mobile_hero_video_url").eq("id", 1).maybeSingle();
    if (error) { setMsg(error.message); return; }
    setCurrent(data?.[column] ?? null);
  };
  useEffect(() => { void load(); }, [column]);

  const upload = async (file: File) => {
    if (!file.type.startsWith("video/")) return setMsg("Please choose a video file.");
    setBusy(true); setMsg(null);
    const path = `hero/${variant}/${crypto.randomUUID()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
    try {
      const { error: upErr } = await supabase.storage.from("site-media").upload(path, file, {
        cacheControl: "31536000", upsert: false, contentType: file.type,
      });
      if (upErr) throw upErr;
      const video = variant === "desktop" ? { hero_video_url: path } : { mobile_hero_video_url: path };
      const { error } = await supabase.from("site_media").upsert({ id: 1, ...video, updated_at: new Date().toISOString() });
      if (error) { await supabase.storage.from("site-media").remove([path]); throw error; }
      setMsg(`${variant === "desktop" ? "Desktop" : "Mobile"} video updated.`);
      await load();
    } catch (error) { setMsg(error instanceof Error ? error.message : "Upload failed. Please try again."); }
    finally { setBusy(false); }
  };

  const clear = async () => {
    setBusy(true);
    try {
      const video = variant === "desktop" ? { hero_video_url: null } : { mobile_hero_video_url: null };
      const { error } = await supabase.from("site_media").upsert({ id: 1, ...video, updated_at: new Date().toISOString() });
      if (error) throw error;
      setMsg(variant === "mobile" ? "Using the desktop video on mobile." : "Using the built-in desktop video.");
      await load();
    } catch (error) { setMsg(error instanceof Error ? error.message : "Couldn't reset the video."); }
    finally { setBusy(false); }
  };

  return (
    <section aria-label={`${variant} homepage video`} className="space-y-4">
      <span className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
        {label}
      </span>
      {current ? (
        <HeroVideoPreview path={current} variant={variant} />
      ) : (
        <p className="text-xs text-muted-foreground">{variant === "mobile" ? "Using the desktop video until a mobile video is uploaded." : "Using the default built-in hero video."}</p>
      )}
      <EditOnly><div className="flex flex-wrap items-center gap-3">
        <input ref={fileInput} type="file" accept="video/mp4,video/webm" aria-label={`${variant} homepage video file`} className="hidden" disabled={busy}
          onChange={(e) => { const file = e.target.files?.[0]; if (file) void upload(file); e.target.value = ""; }} />
        <Button type="button" disabled={busy} onClick={() => fileInput.current?.click()} className="h-11 bg-accent text-primary-foreground font-bold uppercase">
          {busy ? <Loader2 className="animate-spin" /> : <Upload />} {busy ? "Uploading…" : "Upload from computer"}
        </Button>
        {current && (
          <Button type="button" variant="outline" onClick={clear} disabled={busy}>
            {variant === "mobile" ? "Use desktop video" : "Use default"}
          </Button>
        )}
      </div>
      <p className="text-xs text-muted-foreground">MP4 or WebM, muted loop recommended. Keep it under ~30 MB for fast loading.</p></EditOnly>
      {msg && <p className="text-xs font-mono uppercase tracking-widest text-accent">{msg}</p>}
    </section>
  );
}

function HeroVideoPreview({ path, variant }: { path: string; variant: "desktop" | "mobile" }) {
  const src = useStorageUrl(heroVideoSource(path));
  return <video src={src ?? undefined} muted loop autoPlay controls playsInline className={variant === "mobile" ? "aspect-[9/16] w-full max-w-56 object-cover border border-border" : "aspect-video w-full object-cover border border-border"} />;
}

const FEATURES: { key: string; label: string; hint: string }[] = [
  { key: "beer_pong", label: "Beer Pong 3D game", hint: "The playable 3D beer pong section on the Play page." },
];

function FeatureToggles() {
  const [flags, setFlags] = useState<Record<string, boolean>>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      const { data } = await (supabase as any).from("site_features").select("key, enabled");
      const map: Record<string, boolean> = {};
      for (const f of FEATURES) map[f.key] = true;
      for (const r of (data ?? []) as { key: string; enabled: boolean }[]) map[r.key] = r.enabled;
      setFlags(map);
      setLoading(false);
    })();
  }, []);

  const set = async (key: string, value: boolean) => {
    setFlags((f) => ({ ...f, [key]: value }));
    const { error } = await (supabase as any)
      .from("site_features")
      .upsert({ key, enabled: value, updated_at: new Date().toISOString() }, { onConflict: "key" });
    if (error) {
      toast.error(problem(error));
      setFlags((f) => ({ ...f, [key]: !value }));
    }
  };

  return (
    <div className="border border-border bg-surface/40 p-6 space-y-4">
      <span className="block font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
        Website Sections
      </span>
      {loading ? (
        <LoaderBlock />
      ) : (
        FEATURES.map((f) => (
          <div key={f.key} className="flex items-start justify-between gap-4">
            <div>
              <p className="text-sm font-medium">{f.label}</p>
              <p className="text-xs text-muted-foreground">{f.hint}</p>
            </div>
            <ToggleActive checked={flags[f.key] ?? true} onChange={(v) => set(f.key, v)} />
          </div>
        ))
      )}
    </div>
  );
}

function SettingsSection() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [whatsapp, setWhatsapp] = useState("");
  const [notifyEmail, setNotifyEmail] = useState("");
  const [failed, setFailed] = useState("");
  const [dirty, setDirty] = useState(false);
  useUnsaved(dirty);

  useEffect(() => {
    (async () => {
      const { data, error } = await supabase.from("site_settings").select("*").eq("id", 1).maybeSingle();
      // Never show empty fields for settings that could not be read: saving them would wipe the real ones.
      if (error) return setFailed(problem(error));
      setWhatsapp(data?.whatsapp_number ?? "");
      setNotifyEmail(data?.notification_email ?? "");
      setLoading(false);
    })();
  }, []);

  const save = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSaving(true);
    const { error } = await supabase.from("site_settings").upsert({
      id: 1, whatsapp_number: whatsapp, notification_email: notifyEmail,
    });
    setSaving(false);
    if (error) return void toast.error(problem(error));
    setDirty(false);
    toast.success("Settings saved.");
  };

  if (failed) return <Empty label={`Settings could not be loaded. ${failed}`} />;
  if (loading) return <LoaderBlock />;
  return (
    <div className="max-w-2xl space-y-6">
      <FeatureToggles />
      <HeroVideoUploader />
      <form onSubmit={save} onChange={() => setDirty(true)} className="space-y-6 border border-border bg-surface/40 p-6">
        <div>
          <label className="block">
            <span className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-widest text-muted-foreground mb-2">
              <MessageCircle className="size-3.5" /> Admin WhatsApp Number
            </span>
            <input value={whatsapp} onChange={(e) => setWhatsapp(e.target.value)}
              placeholder="+1 and your number" className="w-full bg-background border border-border h-11 px-3 text-sm focus:border-accent outline-none" />
          </label>
          <p className="text-xs text-muted-foreground mt-2">
            Include country code. New bookings are sent here automatically from the server. Automatic delivery needs the WhatsApp API keys below to be configured; otherwise the WhatsApp button falls back to opening a pre-filled chat.
          </p>
        </div>
        <div>
          <label className="block">
            <span className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-widest text-muted-foreground mb-2">
              <Mail className="size-3.5" /> Notification Email
            </span>
            <input type="email" value={notifyEmail} onChange={(e) => setNotifyEmail(e.target.value)}
              placeholder="admin@millsmodern.social" className="w-full bg-background border border-border h-11 px-3 text-sm focus:border-accent outline-none" />
          </label>
          <p className="text-xs text-muted-foreground mt-2">
            Private - only admins can read this. Used as the internal reservations contact.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button disabled={saving} className="inline-flex items-center gap-2 px-6 h-11 bg-accent text-primary-foreground font-bold uppercase tracking-widest text-xs disabled:opacity-60">
            <Save className="size-3.5" /> {saving ? "Saving…" : "Save settings"}
          </button>
        </div>
      </form>
    </div>
  );
}

/* ================= CONTACT INFO ================= */

type ContactInfoRow = {
  id: number;
  address_line: string;
  hours_weekday: string;
  hours_weekend: string;
  phone: string;
  email: string;
  instagram_url: string;
  x_url: string;
  tiktok_url: string;
  map_embed_url: string;
};

function ContactInfoSection() {
  const { canEdit } = useCan();
  const act = useActions();
  const [row, setRow] = useState<ContactInfoRow | null>(null);
  const [failed, setFailed] = useState("");
  const [busy, setBusy] = useState(false);
  const [dirty, setDirty] = useState(false);
  useUnsaved(dirty);

  useEffect(() => {
    db.from("contact_info").select("*").eq("id", 1).maybeSingle()
      .then(({ data, error }: { data: ContactInfoRow | null; error: unknown }) => { setRow(data); if (error || !data) setFailed(problem(error)); });
  }, []);

  if (failed) return <Empty label={`Contact details could not be loaded. ${failed}`} />;
  if (!row) return <LoaderBlock />;

  const set = (k: keyof ContactInfoRow, v: string) => { setRow({ ...row, [k]: v }); setDirty(true); };

  const save = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const { id, ...rest } = row;
    if (await act.update("contact_info", [String(id)], rest, "Saved. The footer and contact page are updated.")) setDirty(false);
    setBusy(false);
  };

  return (
    <form onSubmit={save} className="max-w-2xl space-y-4 border border-border bg-surface/40 p-6">
      <p className="text-sm text-muted-foreground">
        These details power the footer ("Come hang") and the contact page.
      </p>
      <fieldset disabled={!canEdit} className="space-y-4 disabled:opacity-70">
      <Input label="Address" value={row.address_line} onChange={(e) => set("address_line", e.target.value)} />
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Input label="Hours (Sun to Thu)" value={row.hours_weekday} onChange={(e) => set("hours_weekday", e.target.value)} />
        <Input label="Hours (Fri to Sat)" value={row.hours_weekend} onChange={(e) => set("hours_weekend", e.target.value)} />
        <Input label="Phone" value={row.phone} onChange={(e) => set("phone", e.target.value)} />
        <Input label="Public email" value={row.email} onChange={(e) => set("email", e.target.value)} />
        <Input label="Instagram URL" value={row.instagram_url} onChange={(e) => set("instagram_url", e.target.value)} />
        <Input label="X / Twitter URL" value={row.x_url} onChange={(e) => set("x_url", e.target.value)} />
        <Input label="TikTok URL" value={row.tiktok_url} onChange={(e) => set("tiktok_url", e.target.value)} />
      </div>
      <Textarea label="Google Maps embed URL" rows={3} value={row.map_embed_url} onChange={(e) => set("map_embed_url", e.target.value)} />
      </fieldset>
      <EditOnly><button disabled={busy} className="inline-flex items-center gap-2 px-5 h-10 bg-accent text-primary-foreground text-xs font-bold uppercase tracking-widest disabled:opacity-60">
        <Save className="size-3.5" /> {busy ? "Saving…" : "Save contact details"}
      </button></EditOnly>
    </form>
  );
}

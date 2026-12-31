import type { AdminPageId } from "./admin-search";

/** How much someone may do in one area. The database enforces the same levels (see supabase/team-setup.sql). */
export type Level = "none" | "view" | "edit" | "full";
const RANK: Record<Level, number> = { none: 0, view: 1, edit: 2, full: 3 };
export const LEVEL_LABEL: Record<Level, string> = { none: "No access", view: "View", edit: "Edit", full: "Edit & delete" };

export const AREAS = [
  { id: "bookings", label: "Bookings", hint: "Table reservations and space requests", levels: ["none", "view", "edit", "full"] },
  { id: "messages", label: "Messages", hint: "Contact messages, newsletter list and Wi-Fi guests", levels: ["none", "view", "edit", "full"] },
  { id: "menu", label: "Menu", hint: "Items, prices, photos and categories", levels: ["none", "view", "edit", "full"] },
  { id: "homepage", label: "Homepage", hint: "Hero video, daily specials, weekly pulse and slider", levels: ["none", "view", "edit", "full"] },
  { id: "events", label: "Party & events", hint: "Spaces, shows and photo galleries", levels: ["none", "view", "edit", "full"] },
  { id: "sports", label: "Sports", hint: "Big screen schedule, UFC and NFL", levels: ["none", "view", "edit", "full"] },
  { id: "careers", label: "Careers", hint: "Job listings, applications and resumes", levels: ["none", "view", "edit", "full"] },
  { id: "contactinfo", label: "Contact details", hint: "Address, hours, phone and social links", levels: ["none", "view", "edit"] },
  { id: "traffic", label: "Visitor numbers", hint: "The traffic charts on the overview", levels: ["none", "view"] },
] as const satisfies readonly { id: string; label: string; hint: string; levels: readonly Level[] }[];
export type Area = (typeof AREAS)[number]["id"];
export type Permissions = Partial<Record<Area, Level>>;

/** What the signed-in person may do, as answered by the database. */
export type Access = { admin: boolean; permissions: Permissions; name: string | null; status: string | null; teams: string[] };
export const ADMIN_ACCESS: Access = { admin: true, permissions: {}, name: null, status: null, teams: [] };

const PAGE_AREA: Record<AdminPageId, Area | "everyone" | "administrators" | "deleters"> = {
  overview: "everyone",
  reservations: "bookings", spaces: "bookings",
  menu: "menu", categories: "menu",
  hero: "homepage", specials: "homepage", pulse: "homepage", marquee: "homepage",
  party: "events",
  sports: "sports", ufc: "sports", nfl: "sports",
  messages: "messages", subscribers: "messages", wifiguests: "messages",
  contactinfo: "contactinfo",
  careers: "careers", applications: "careers",
  trash: "deleters",
  // These hold passwords, keys or access itself, so no role can include them.
  team: "administrators", settings: "administrators", unifi: "administrators", credentials: "administrators", wifi: "administrators",
};

export const areaLevel = (access: Access, area: Area): Level => (access.admin ? "full" : access.permissions[area] ?? "none");

export function pageLevel(access: Access, page: AdminPageId): Level {
  const area = PAGE_AREA[page];
  if (access.admin) return "full";
  if (area === "administrators") return "none";
  // Deleted things: only for people who may delete somewhere. The database shows them just those areas.
  if (area === "deleters") return AREAS.some((a) => areaLevel(access, a.id) === "full") ? "full" : "none";
  return area === "everyone" ? "view" : areaLevel(access, area);
}

export const atLeast = (level: Level, needed: Level) => RANK[level] >= RANK[needed];
export const hasAnyAccess = (a: Access) => a.admin || AREAS.some((area) => areaLevel(a, area.id) !== "none");

/** Several roles add up: for each area the highest level counts. */
export function combine(list: Permissions[]): Permissions {
  const out: Permissions = {};
  for (const permissions of list) {
    for (const { id } of AREAS) {
      const level = permissions[id];
      if (level && level !== "none" && atLeast(level, out[id] ?? "none")) out[id] = level;
    }
  }
  return out;
}

export type TeamRole = { id: string; name: string; description: string; permissions: Permissions };
export type Team = { id: string; name: string; description: string; color: string; role_id: string };
export type Membership = { team_id: string; member_id: string; role_id: string | null };
export type Member = {
  id: string; user_id: string | null; name: string; email: string; job_title: string; phone: string;
  status: "invited" | "active" | "suspended"; invite_expires_at: string | null; joined_at: string | null; last_seen_at: string | null;
};

/** What someone may do with these teams. A role of their own in a team replaces the team's role. */
export const permissionsFrom = (picks: { team_id: string; role_id: string | null }[], teams: Team[], roles: TeamRole[]): Permissions =>
  combine(picks.map((p) => {
    const roleId = p.role_id ?? teams.find((t) => t.id === p.team_id)?.role_id;
    return roles.find((r) => r.id === roleId)?.permissions ?? {};
  }));

export type MemberState = "active" | "suspended" | "invited" | "expired" | "nolink";
export function memberState(m: Pick<Member, "status" | "invite_expires_at">, now = Date.now()): MemberState {
  if (m.status !== "invited") return m.status;
  if (!m.invite_expires_at) return "nolink";
  return Date.parse(m.invite_expires_at) < now ? "expired" : "invited";
}

/** "Just now", "12 min ago", "5 h ago", "3 days ago", then the date. */
export function ago(iso: string | null, now = Date.now()): string {
  if (!iso) return "Never";
  const min = Math.floor((now - Date.parse(iso)) / 60_000);
  if (min < 2) return "Just now";
  if (min < 60) return `${min} min ago`;
  if (min < 24 * 60) return `${Math.floor(min / 60)} h ago`;
  const days = Math.floor(min / (24 * 60));
  if (days < 14) return days === 1 ? "1 day ago" : `${days} days ago`;
  return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

type DbError = { code?: string; message?: string; details?: string | null };

/** The team tables or functions are not in the database yet. */
export const isSetupMissing = (e: DbError | null) => ["42P01", "42883", "PGRST202", "PGRST205"].includes(e?.code ?? "");

/** Database errors in words that say what to do. */
export function teamError(e: DbError): string {
  const text = `${e.message ?? ""} ${e.details ?? ""}`;
  if (e.code === "23505") {
    if (text.includes("team_members_email")) return "Someone with this email is already on the list.";
    if (text.includes("teams_name")) return "There is already a team with this name.";
    if (text.includes("team_roles_name")) return "There is already a role with this name.";
  }
  if (e.code === "23503") return "This role is still in use. Give those teams or people another role first.";
  if (e.code === "23514") return text.includes("email") ? "Please check the email address." : "Please check the fields: one is empty or too long.";
  return e.message || "Something went wrong. Please try again.";
}

/** The secret part of an invitation link, or null when the address holds none. */
export const inviteToken = (hash: string) => /^#?([0-9a-f]{64})$/.exec(hash)?.[1] ?? null;

/** Pages for staff: no public menu bar, no visitor counting, no cookie banner, no effects. */
export const isStaffPath = (pathname: string) => /^\/(admin|join|reset)(\/|$)/.test(pathname);

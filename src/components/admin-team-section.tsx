import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Check, Copy, Files, KeyRound, Loader2, Mail, Pause, Pencil, Play, Plus, Shield, ShieldOff, Trash2, UserPlus } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Empty, FilterBar, IconBtn, Input, LoaderBlock, Modal, SaveBar, SearchInput, Select, SelectField, SubTab, Textarea } from "@/components/admin-ui";
import type { TEAM_TABS } from "@/lib/admin-search";
import { sendPasswordLink } from "@/lib/password";
import { inviteTeamMember } from "@/lib/team.functions";
import {
  ago, AREAS, isSetupMissing, LEVEL_LABEL, memberState, permissionsFrom, teamError,
  type Level, type Member, type Membership, type MemberState, type Permissions, type Team, type TeamRole,
} from "@/lib/team-access";

type Tab = (typeof TEAM_TABS)[number];
type Data = { members: Member[]; teams: Team[]; roles: TeamRole[]; memberships: Membership[]; admins: Set<string> };
/** Which teams (or people) are picked, each with a role of its own or null for the team's role. */
type Picks = Record<string, string | null>;
type Say = (text: string, bad?: boolean) => void;
type TabProps = { data: Data; reload: () => Promise<void>; say: Say };

const db = supabase as any;

const COLORS: Record<string, string> = {
  sky: "bg-sky-400", emerald: "bg-emerald-400", amber: "bg-amber-400", rose: "bg-rose-400",
  violet: "bg-violet-400", orange: "bg-orange-400", teal: "bg-teal-400", slate: "bg-slate-400",
};
const Dot = ({ color }: { color: string }) => <span aria-hidden className={`inline-block size-2.5 shrink-0 rounded-full ${COLORS[color] ?? COLORS.slate}`} />;
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const addButton = "inline-flex items-center gap-2 px-4 h-10 bg-accent text-primary-foreground text-xs font-bold uppercase tracking-widest hover:brightness-110";
const plainButton = "inline-flex items-center gap-2 px-4 h-10 border border-border text-xs font-bold uppercase tracking-widest hover:border-accent hover:text-accent disabled:opacity-60";

export function AdminTeamSection({ tab, onTab, userId }: { tab: Tab; onTab: (t: string) => void; userId: string }) {
  const [data, setData] = useState<Data | null>(null);
  const [problem, setProblem] = useState<{ setup: boolean; text: string } | null>(null);
  const [message, setMessage] = useState<{ text: string; bad: boolean } | null>(null);
  const say = useCallback<Say>((text, bad = false) => setMessage({ text, bad }), []);

  const reload = useCallback(async () => {
    const [members, teams, roles, memberships, admins] = await Promise.all([
      db.from("team_members").select("id,user_id,name,email,job_title,phone,status,invite_expires_at,joined_at,last_seen_at").order("name"),
      db.from("teams").select("id,name,description,color,role_id").order("name"),
      db.from("team_roles").select("id,name,description,permissions").order("name"),
      db.from("team_memberships").select("team_id,member_id,role_id"),
      db.from("user_roles").select("user_id").eq("role", "admin"),
    ]);
    const error = [members, teams, roles, memberships, admins].find((r) => r.error)?.error;
    if (error) return setProblem({ setup: isSetupMissing(error), text: teamError(error) });
    setProblem(null);
    setData({
      members: members.data, teams: teams.data, roles: roles.data, memberships: memberships.data,
      admins: new Set(admins.data.map((r: { user_id: string }) => r.user_id)),
    });
  }, []);
  useEffect(() => { reload(); }, [reload]);
  useEffect(() => { setMessage(null); }, [tab]);

  if (problem?.setup) {
    return (
      <section className="max-w-2xl border border-accent/60 bg-accent/10 p-6">
        <h2 className="font-display text-2xl uppercase">One step left</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          The database does not have the team tables yet. In Lovable, open Cloud, then SQL editor. Paste the whole file team-setup.sql, press Run, and reload this page.
        </p>
      </section>
    );
  }
  if (problem) return <Empty label={problem.text} />;
  if (!data) return <LoaderBlock />;

  const tabs: [Tab, string, number?][] = [
    ["members", "Members", data.members.length], ["teams", "Teams", data.teams.length], ["roles", "Roles", data.roles.length + 1], ["activity", "Activity"],
  ];
  const props = { data, reload, say };
  return (
    <div className="space-y-6">
      <div className="flex overflow-x-auto border-b border-border [scrollbar-width:none]">
        {tabs.map(([id, label, count]) => (
          <SubTab key={id} active={tab === id} onClick={() => onTab(id)} label={<>{label}{count !== undefined && <span className="hidden sm:inline"> ({count})</span>}</>} />
        ))}
      </div>
      <p role="status" className={message ? `text-sm ${message.bad ? "text-red-400" : "text-accent"}` : "sr-only"}>{message?.text}</p>
      {tab === "members" && <MembersTab {...props} userId={userId} onTab={onTab} />}
      {tab === "teams" && <TeamsTab {...props} />}
      {tab === "roles" && <RolesTab {...props} />}
      {tab === "activity" && <ActivityTab />}
    </div>
  );
}

/* ---------- Members ---------- */

const STATES: Record<MemberState, { label: string; look: string }> = {
  active: { label: "Active", look: "border-emerald-500/50 text-emerald-400" },
  invited: { label: "Invited", look: "border-accent/60 text-accent" },
  expired: { label: "Link expired", look: "border-amber-500/60 text-amber-400" },
  nolink: { label: "Not invited yet", look: "border-amber-500/60 text-amber-400" },
  suspended: { label: "Suspended", look: "border-red-500/60 text-red-400" },
};

function MembersTab({ data, reload, say, userId, onTab }: TabProps & { userId: string; onTab: (t: string) => void }) {
  const { members, teams, roles, memberships, admins } = data;
  const [q, setQ] = useState("");
  const [state, setState] = useState("all");
  const [team, setTeam] = useState("all");
  const [editing, setEditing] = useState<Member | "new" | null>(null);
  const [inviting, setInviting] = useState<{ member: Pick<Member, "id" | "name" | "email">; send: boolean } | null>(null);
  const isAdmin = (m: Member) => !!m.user_id && admins.has(m.user_id);

  const shown = members.filter((m) => {
    const s = memberState(m);
    if (state === "waiting" ? m.status !== "invited" : state === "admins" ? !isAdmin(m) : state !== "all" && s !== state) return false;
    if (team !== "all" && !memberships.some((x) => x.member_id === m.id && x.team_id === team)) return false;
    return `${m.name} ${m.email} ${m.job_title}`.toLowerCase().includes(q.trim().toLowerCase());
  });

  const remove = async (m: Member) => {
    if (!confirm(`Remove ${m.name} from the team? They lose access right away.`)) return;
    const { error } = await db.from("team_members").delete().eq("id", m.id);
    say(error ? teamError(error) : `${m.name} was removed.`, !!error);
    await reload();
  };

  return (
    <div className="space-y-4">
      <FilterBar>
        <SearchInput value={q} onChange={setQ} placeholder="Search name, email, job title…" />
        <Select value={state} onChange={setState} options={[
          { value: "all", label: "Everyone" }, { value: "active", label: "Active" }, { value: "waiting", label: "Waiting to join" },
          { value: "suspended", label: "Suspended" }, { value: "admins", label: "Administrators" },
        ]} />
        <Select value={team} onChange={setTeam} options={[{ value: "all", label: "All teams" }, ...teams.map((t) => ({ value: t.id, label: t.name }))]} />
        <button onClick={() => setEditing("new")} className={addButton}><UserPlus className="size-3.5" /> Add member</button>
      </FilterBar>

      {teams.length === 0 && (
        <p className="border border-border bg-surface/40 p-4 text-sm text-muted-foreground">
          Start with a team. A team has a role, and everyone you put in it gets that access.{" "}
          <button onClick={() => onTab("teams")} className="text-accent underline underline-offset-4">Create the first team</button>
        </p>
      )}

      {shown.length === 0 ? <Empty label="Nobody matches" /> : (
        <ul className="divide-y divide-border/60 border border-border bg-surface/40">
          {shown.map((m) => {
            const mine = memberships.filter((x) => x.member_id === m.id);
            const s = memberState(m);
            return (
              <li key={m.id} className="grid gap-x-6 gap-y-3 p-4 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1.6fr)_10rem_7rem_9.5rem] lg:items-center">
                <div className="min-w-0">
                  <p className="font-medium break-words">{m.name}{m.user_id === userId && <span className="text-muted-foreground"> (you)</span>}</p>
                  <p className="text-xs text-muted-foreground break-all">{m.email}</p>
                  {m.job_title && <p className="text-xs text-muted-foreground">{m.job_title}</p>}
                </div>
                <div className="flex flex-wrap gap-1.5 text-xs">
                  {isAdmin(m) && <span className="inline-flex items-center gap-1.5 bg-accent px-2 py-1 text-primary-foreground"><Shield className="size-3" /> Administrator</span>}
                  {mine.map((x) => {
                    const t = teams.find((y) => y.id === x.team_id);
                    if (!t) return null;
                    return (
                      <span key={x.team_id} className="inline-flex items-center gap-1.5 border border-border px-2 py-1">
                        <Dot color={t.color} /> {t.name}: {roles.find((r) => r.id === (x.role_id ?? t.role_id))?.name}
                      </span>
                    );
                  })}
                  {mine.length === 0 && !isAdmin(m) && <span className="py-1 text-amber-400">No team, so no access</span>}
                </div>
                <div className="text-xs">
                  <span className={`inline-block border px-2 py-1 ${STATES[s].look}`}>{STATES[s].label}</span>
                  {s === "invited" && <span className="mt-1 block text-muted-foreground">Link works until {new Date(m.invite_expires_at!).toLocaleDateString("en-US", { month: "short", day: "numeric" })}</span>}
                </div>
                <p className="text-xs text-muted-foreground"><span className="lg:sr-only">Last seen: </span>{ago(m.last_seen_at)}</p>
                <div className="flex items-center lg:justify-end">
                  {m.status === "invited" && (
                    <button onClick={() => setInviting({ member: m, send: false })} className="inline-flex items-center gap-1.5 px-3 h-8 border border-border text-xs hover:border-accent hover:text-accent">
                      <Mail className="size-3.5" /> Invite
                    </button>
                  )}
                  <IconBtn label={`Edit ${m.name}`} onClick={() => setEditing(m)}><Pencil className="size-3.5" /></IconBtn>
                  {!isAdmin(m) && <IconBtn label={`Remove ${m.name}`} danger onClick={() => remove(m)}><Trash2 className="size-3.5" /></IconBtn>}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {editing && (
        <MemberEditor member={editing === "new" ? null : editing} data={data} isAdmin={editing !== "new" && isAdmin(editing)} isMe={editing !== "new" && editing.user_id === userId}
          onClose={() => setEditing(null)}
          onDone={async (text, invite) => { setEditing(null); say(text); await reload(); if (invite) setInviting(invite); }} />
      )}
      {inviting && <InviteDialog {...inviting} onClose={() => { setInviting(null); reload(); }} />}
    </div>
  );
}

function MemberEditor({ member, data, isAdmin, isMe, onClose, onDone }: {
  member: Member | null; data: Data; isAdmin: boolean; isMe: boolean; onClose: () => void;
  onDone: (text: string, invite?: { member: Pick<Member, "id" | "name" | "email">; send: boolean }) => void;
}) {
  const { teams, roles, memberships } = data;
  const [picks, setPicks] = useState<Picks>(() =>
    Object.fromEntries(memberships.filter((x) => x.member_id === member?.id).map((x) => [x.team_id, x.role_id])));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const joined = !!member?.user_id;
  const list = Object.entries(picks).map(([team_id, role_id]) => ({ team_id, role_id }));

  const save = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const field = (k: string) => String(fd.get(k) ?? "").trim();
    const name = field("name");
    const email = joined ? member!.email : field("email").toLowerCase();
    setBusy(true); setError(null);
    const { data: id, error: failed } = await db.rpc("team_save_member", {
      _id: member?.id ?? null, _name: name, _email: email, _job_title: field("job_title"), _phone: field("phone"), _teams: list,
    });
    setBusy(false);
    if (failed) return setError(teamError(failed));
    if (!member) return onDone(`${name} was added.`, { member: { id, name, email }, send: fd.get("send") === "on" });
    // A new address cancels the old link, so offer a new one straight away.
    onDone(`${name} was saved.`, email !== member.email ? { member: { id, name, email }, send: false } : undefined);
  };

  const act = async (question: string, run: () => Promise<{ error: any }>, done: string) => {
    if (!confirm(question)) return;
    setBusy(true); setError(null);
    const { error: failed } = await run();
    setBusy(false);
    if (failed) setError(teamError(failed)); else onDone(done);
  };
  const setAdmin = (admin: boolean) => db.rpc("team_set_admin", { _member: member!.id, _admin: admin });
  const setStatus = (status: Member["status"]) => db.from("team_members").update({ status }).eq("id", member!.id);

  return (
    <Modal wide title={member ? `Edit ${member.name}` : "Add member"} onClose={onClose}>
      <form onSubmit={save} className="space-y-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Name" name="name" required maxLength={100} defaultValue={member?.name} autoFocus={!member} />
          <Input label={joined ? "Email (their sign-in, can't change)" : "Email (they sign in with this)"} name="email" type="email" required maxLength={320} defaultValue={member?.email} disabled={joined} />
          <Input label="Job title (optional)" name="job_title" maxLength={100} defaultValue={member?.job_title} />
          <Input label="Phone (optional)" name="phone" type="tel" maxLength={40} defaultValue={member?.phone} />
        </div>
        {teams.length === 0
          ? <p className="text-sm text-amber-400">There are no teams yet. Create one under Teams, then add this person to it.</p>
          : <Picker legend="Teams" options={teams.map((t) => ({ id: t.id, label: t.name, color: t.color, role: roles.find((r) => r.id === t.role_id)?.name ?? "" }))}
              picks={picks} onChange={setPicks} roles={roles} />}
        <div className="border border-border bg-background/40 p-4">
          <p className="mb-2 text-sm font-medium">What this person can do</p>
          {isAdmin ? <p className="text-sm text-muted-foreground">Everything, including this page. Teams do not limit an administrator.</p>
            : <Allowed permissions={permissionsFrom(list, teams, roles)} empty="Nothing yet. Pick a team above." />}
        </div>
        {!member && (
          <label className="flex items-center gap-3 text-sm">
            <input type="checkbox" name="send" defaultChecked className="size-4 accent-accent" /> Email the invitation right away
          </label>
        )}
        {error && <p role="alert" className="text-sm text-red-400">{error}</p>}
        <SaveBar busy={busy} onCancel={onClose} label={member ? "Save" : "Add member"} />
      </form>

      {member && joined && !isMe && (
        <div className="mt-6 space-y-3 border-t border-border pt-5">
          <p className="text-sm font-medium">Access</p>
          <div className="flex flex-wrap gap-3">
            <button type="button" disabled={busy} className={plainButton}
              onClick={() => act(`Email ${member.email} a link to choose a new password? The current password keeps working until then.`, () => sendPasswordLink(member.email).then(() => ({ error: null }), (error) => ({ error })), `A password link is on its way to ${member.email}.`)}>
              <KeyRound className="size-3.5" /> Send password link
            </button>
            {member.status === "active" && (isAdmin ? (
              <button type="button" disabled={busy} className={plainButton}
                onClick={() => act(`Remove administrator access from ${member.name}? They keep only what their teams allow.`, () => setAdmin(false), `${member.name} is no longer an administrator.`)}>
                <ShieldOff className="size-3.5" /> Remove administrator
              </button>
            ) : (
              <button type="button" disabled={busy} className={plainButton}
                onClick={() => act(`Make ${member.name} an administrator? They can then change everything: settings, the team and other administrators.`, () => setAdmin(true), `${member.name} is now an administrator.`)}>
                <Shield className="size-3.5" /> Make administrator
              </button>
            ))}
            {!isAdmin && (member.status === "suspended" ? (
              <button type="button" disabled={busy} className={plainButton}
                onClick={() => act(`Give ${member.name} access again?`, () => setStatus("active"), `${member.name} has access again.`)}>
                <Play className="size-3.5" /> Restore access
              </button>
            ) : (
              <button type="button" disabled={busy} className={plainButton}
                onClick={() => act(`Suspend ${member.name}? They lose access right away. You can restore it at any time.`, () => setStatus("suspended"), `${member.name} is suspended.`)}>
                <Pause className="size-3.5" /> Suspend
              </button>
            ))}
          </div>
          {isAdmin && <p className="text-xs text-muted-foreground">To suspend or remove an administrator, remove administrator access first.</p>}
        </div>
      )}
    </Modal>
  );
}

function InviteDialog({ member, send, onClose }: { member: Pick<Member, "id" | "name" | "email">; send: boolean; onClose: () => void }) {
  const invite = useServerFn(inviteTeamMember);
  const [busy, setBusy] = useState(send);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ link: string; sent: boolean; asked: boolean } | null>(null);
  const [copied, setCopied] = useState(false);
  const started = useRef(false);

  const run = async (sendEmail: boolean) => {
    setBusy(true); setError(null);
    try { setResult({ ...(await invite({ data: { memberId: member.id, sendEmail } })), asked: sendEmail }); }
    catch (e) { setError(e instanceof Error ? e.message : "The invitation could not be made. Please try again."); }
    finally { setBusy(false); }
  };
  useEffect(() => { if (send && !started.current) { started.current = true; run(true); } }, []);

  return (
    <Modal title={`Invite ${member.name}`} onClose={onClose}>
      <div className="space-y-4 text-sm">
        {error && <p role="alert" className="text-red-400">{error}</p>}
        {busy ? <p className="flex items-center gap-2"><Loader2 className="size-4 animate-spin text-accent" /> Making the invitation…</p> : result ? (
          <>
            {result.sent && <p className="flex items-start gap-2"><Check className="mt-0.5 size-4 shrink-0 text-accent" /> <span className="break-words min-w-0">The invitation was emailed to {member.email}.</span></p>}
            {result.asked && !result.sent && <p role="alert" className="text-amber-400">The email could not be sent. Copy the link and send it to {member.name} yourself.</p>}
            <p className="text-muted-foreground">{result.sent ? "You can also share the link yourself." : "Share this link with them."} It works once, only for {member.email}, for 7 days.</p>
            <div className="flex gap-2">
              <input readOnly aria-label="Invitation link" value={result.link} onFocus={(e) => e.currentTarget.select()} className="min-w-0 flex-1 bg-background border border-border h-10 px-3 text-xs outline-none focus:border-accent" />
              <button type="button" className={plainButton} onClick={async () => { await navigator.clipboard.writeText(result.link); setCopied(true); }}>
                {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />} {copied ? "Copied" : "Copy"}
              </button>
            </div>
            <button type="button" onClick={onClose} className={addButton}>Done</button>
          </>
        ) : (
          <>
            <p className="text-muted-foreground">They get a private link to choose a password. A new link replaces any earlier one.</p>
            <div className="flex flex-wrap gap-3">
              <button type="button" onClick={() => run(true)} className={addButton}><Mail className="size-3.5" /> Email it</button>
              <button type="button" onClick={() => run(false)} className={plainButton}><Copy className="size-3.5" /> Only make a link</button>
            </div>
          </>
        )}
      </div>
    </Modal>
  );
}

/* ---------- Teams ---------- */

/** Common teams for a venue, offered until they exist. */
const IDEAS = [
  { name: "Management", role: "Manager", color: "violet", description: "Runs the day to day." },
  { name: "Front of house", role: "Host", color: "sky", description: "Hosts and servers who answer bookings." },
  { name: "Kitchen", role: "Kitchen", color: "amber", description: "Keeps the menu and specials right." },
  { name: "Events", role: "Events", color: "rose", description: "Parties, shows and photo galleries." },
  { name: "Marketing", role: "Marketing", color: "emerald", description: "Homepage, events and sports." },
  { name: "Hiring", role: "Hiring", color: "teal", description: "Job listings and applications." },
];

function TeamsTab({ data, reload, say }: TabProps) {
  const { teams, roles, members, memberships } = data;
  const [editing, setEditing] = useState<Partial<Team> | null>(null);
  const ideas = IDEAS.filter((i) => roles.some((r) => r.name === i.role) && !teams.some((t) => t.name.toLowerCase() === i.name.toLowerCase()));

  const remove = async (t: Team, count: number) => {
    if (!confirm(`Delete the team "${t.name}"?${count ? ` ${plural(count, "person loses", "people lose")} the access it gives.` : ""}`)) return;
    const { error } = await db.from("teams").delete().eq("id", t.id);
    say(error ? teamError(error) : `The team ${t.name} was deleted.`, !!error);
    await reload();
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-2xl text-sm text-muted-foreground">Everyone in a team gets the team's role. You can give one person a different role inside a team.</p>
        <button onClick={() => setEditing({})} className={addButton}><Plus className="size-3.5" /> New team</button>
      </div>
      {ideas.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="text-muted-foreground">Quick start:</span>
          {ideas.map((i) => (
            <button key={i.name} onClick={() => setEditing({ name: i.name, color: i.color, description: i.description, role_id: roles.find((r) => r.name === i.role)!.id })}
              className="inline-flex items-center gap-2 border border-dashed border-border px-3 h-9 hover:border-accent hover:text-accent"><Dot color={i.color} /> {i.name}</button>
          ))}
        </div>
      )}
      {teams.length === 0 ? <Empty label="No teams yet" /> : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {teams.map((t) => {
            const inside = memberships.filter((x) => x.team_id === t.id);
            return (
              <article key={t.id} className="flex flex-col gap-4 border border-border bg-surface/40 p-5">
                <div className="flex items-start gap-3">
                  <span className="mt-1.5"><Dot color={t.color} /></span>
                  <div className="min-w-0 flex-1">
                    <h3 className="text-lg font-medium break-words">{t.name}</h3>
                    {t.description && <p className="text-sm text-muted-foreground break-words">{t.description}</p>}
                  </div>
                  <div className="shrink-0">
                    <IconBtn label={`Edit ${t.name}`} onClick={() => setEditing(t)}><Pencil className="size-3.5" /></IconBtn>
                    <IconBtn label={`Delete ${t.name}`} danger onClick={() => remove(t, inside.length)}><Trash2 className="size-3.5" /></IconBtn>
                  </div>
                </div>
                <p className="text-sm">Role: <span className="text-accent">{roles.find((r) => r.id === t.role_id)?.name}</span></p>
                <div className="mt-auto border-t border-border/60 pt-3 text-sm">
                  <p className="mb-2 text-muted-foreground">{plural(inside.length, "person", "people")}</p>
                  <ul className="flex flex-wrap gap-1.5 text-xs">
                    {inside.map((x) => {
                      const own = x.role_id && x.role_id !== t.role_id ? roles.find((r) => r.id === x.role_id)?.name : null;
                      return <li key={x.member_id} className="border border-border px-2 py-1">{members.find((m) => m.id === x.member_id)?.name}{own && <span className="text-accent"> ({own})</span>}</li>;
                    })}
                  </ul>
                </div>
              </article>
            );
          })}
        </div>
      )}
      {editing && <TeamEditor team={editing} data={data} onClose={() => setEditing(null)} onDone={async (text) => { setEditing(null); say(text); await reload(); }} />}
    </div>
  );
}

function TeamEditor({ team, data, onClose, onDone }: { team: Partial<Team>; data: Data; onClose: () => void; onDone: (text: string) => void }) {
  const { roles, members, memberships } = data;
  const [color, setColor] = useState(team.color ?? "sky");
  const [roleId, setRoleId] = useState(team.role_id ?? "");
  const [picks, setPicks] = useState<Picks>(() => Object.fromEntries(memberships.filter((x) => x.team_id === team.id).map((x) => [x.member_id, x.role_id])));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const role = roles.find((r) => r.id === roleId);

  const save = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const name = String(fd.get("name")).trim();
    setBusy(true); setError(null);
    const { error: failed } = await db.rpc("team_save_team", {
      _id: team.id ?? null, _name: name, _description: String(fd.get("description")).trim(), _color: color, _role_id: roleId,
      _members: Object.entries(picks).map(([member_id, role_id]) => ({ member_id, role_id })),
    });
    setBusy(false);
    if (failed) setError(teamError(failed)); else onDone(`The team ${name} was saved.`);
  };

  return (
    <Modal wide title={team.id ? `Edit ${team.name}` : "New team"} onClose={onClose}>
      <form onSubmit={save} className="space-y-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Team name" name="name" required maxLength={60} defaultValue={team.name} />
          <SelectField label="Role for everyone in the team" required value={roleId} onChange={(e) => setRoleId(e.target.value)}
            options={[{ value: "", label: "Choose a role" }, ...roles.map((r) => ({ value: r.id, label: r.name }))]} />
        </div>
        <Textarea label="What is this team for? (optional)" name="description" rows={2} maxLength={300} defaultValue={team.description} />
        <fieldset>
          <legend className="mb-2 font-mono text-[10px] uppercase tracking-widest text-muted-foreground">Colour</legend>
          <div className="flex flex-wrap gap-2">
            {Object.entries(COLORS).map(([id, look]) => (
              <label key={id} className="cursor-pointer" title={id}>
                <input type="radio" name="color" value={id} checked={color === id} onChange={() => setColor(id)} className="peer sr-only" aria-label={id} />
                <span className={`block size-8 rounded-full border-4 border-surface ${look} peer-checked:ring-2 peer-checked:ring-foreground peer-focus-visible:ring-2 peer-focus-visible:ring-accent`} />
              </label>
            ))}
          </div>
        </fieldset>
        {role && (
          <div className="border border-border bg-background/40 p-4">
            <p className="mb-2 text-sm font-medium">What {role.name} can do</p>
            <Allowed permissions={role.permissions} empty="Nothing yet. Edit this role under Roles." />
          </div>
        )}
        {members.length > 0 && (
          <Picker legend="People in this team" options={members.map((m) => ({ id: m.id, label: m.name, note: m.email, role: role?.name ?? "" }))} picks={picks} onChange={setPicks} roles={roles} />
        )}
        {error && <p role="alert" className="text-sm text-red-400">{error}</p>}
        <SaveBar busy={busy} onCancel={onClose} label="Save team" />
      </form>
    </Modal>
  );
}

/** Tick teams or people; each ticked line can keep the team's role or get one of its own. */
function Picker({ legend, options, picks, onChange, roles }: {
  legend: string; options: { id: string; label: string; note?: string; color?: string; role: string }[]; picks: Picks; onChange: (p: Picks) => void; roles: TeamRole[];
}) {
  return (
    <fieldset>
      <legend className="mb-2 font-mono text-[10px] uppercase tracking-widest text-muted-foreground">{legend}</legend>
      <ul className="max-h-64 divide-y divide-border/60 overflow-y-auto border border-border">
        {options.map((o) => {
          const on = o.id in picks;
          return (
            <li key={o.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-3 py-2">
              <label className="flex min-w-0 flex-1 basis-44 cursor-pointer items-center gap-3 py-1 text-sm">
                <input type="checkbox" checked={on} className="size-4 shrink-0 accent-accent"
                  onChange={() => { const next = { ...picks }; if (on) delete next[o.id]; else next[o.id] = null; onChange(next); }} />
                {o.color && <Dot color={o.color} />}
                <span className="min-w-0 break-words">{o.label}{o.note && <span className="block text-xs text-muted-foreground break-all">{o.note}</span>}</span>
              </label>
              {on && (
                <select aria-label={`Role of ${o.label}`} value={picks[o.id] ?? ""} onChange={(e) => onChange({ ...picks, [o.id]: e.target.value || null })}
                  className="h-9 max-w-full border border-border bg-background px-2 text-xs outline-none focus:border-accent">
                  <option value="">Team role{o.role && ` (${o.role})`}</option>
                  {roles.map((r) => <option key={r.id} value={r.id}>Own role: {r.name}</option>)}
                </select>
              )}
            </li>
          );
        })}
      </ul>
    </fieldset>
  );
}

function Allowed({ permissions, empty }: { permissions: Permissions; empty: string }) {
  const areas = AREAS.filter((a) => (permissions[a.id] ?? "none") !== "none");
  if (areas.length === 0) return <p className="text-sm text-muted-foreground">{empty}</p>;
  return (
    <ul className="flex flex-wrap gap-1.5 text-xs">
      {areas.map((a) => <li key={a.id} className="border border-border px-2 py-1">{a.label}: <span className="text-accent">{LEVEL_LABEL[permissions[a.id]!]}</span></li>)}
    </ul>
  );
}

/* ---------- Roles ---------- */

function RolesTab({ data, reload, say }: TabProps) {
  const { roles, teams, memberships } = data;
  const [editing, setEditing] = useState<Partial<TeamRole> | null>(null);
  /** Teams with this role, and how many people it reaches. */
  const usage = useMemo(() => new Map(roles.map((r) => {
    const people = new Set(memberships.filter((x) => (x.role_id ?? teams.find((t) => t.id === x.team_id)?.role_id) === r.id).map((x) => x.member_id));
    return [r.id, { teams: teams.filter((t) => t.role_id === r.id).length, people: people.size, used: teams.some((t) => t.role_id === r.id) || memberships.some((x) => x.role_id === r.id) }];
  })), [roles, teams, memberships]);

  const remove = async (r: TeamRole) => {
    if (!confirm(`Delete the role "${r.name}"?`)) return;
    const { error } = await db.from("team_roles").delete().eq("id", r.id);
    say(error ? teamError(error) : `The role ${r.name} was deleted.`, !!error);
    await reload();
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-2xl text-sm text-muted-foreground">A role says which pages people can open and what they can change there. Changes apply right away.</p>
        <button onClick={() => setEditing({})} className={addButton}><Plus className="size-3.5" /> New role</button>
      </div>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        <article className="border border-accent/60 bg-accent/10 p-5">
          <h3 className="flex items-center gap-2 text-lg font-medium"><Shield className="size-4 text-accent" /> Administrator</h3>
          <p className="mt-1 text-sm text-muted-foreground">Everything, including Settings, Wi-Fi, credentials and this page. To give it to someone, open them under Members and choose "Make administrator".</p>
          <p className="mt-4 text-sm">{plural(data.admins.size, "person", "people")}</p>
        </article>
        {roles.map((r) => {
          const u = usage.get(r.id)!;
          return (
            <article key={r.id} className="flex flex-col gap-4 border border-border bg-surface/40 p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="text-lg font-medium break-words">{r.name}</h3>
                  {r.description && <p className="mt-1 text-sm text-muted-foreground break-words">{r.description}</p>}
                </div>
                <div className="flex shrink-0">
                  <IconBtn label={`Edit ${r.name}`} onClick={() => setEditing(r)}><Pencil className="size-3.5" /></IconBtn>
                  <IconBtn label={`Copy ${r.name}`} onClick={() => setEditing({ name: `${r.name} copy`.slice(0, 60), description: r.description, permissions: r.permissions })}><Files className="size-3.5" /></IconBtn>
                  {!u.used && <IconBtn label={`Delete ${r.name}`} danger onClick={() => remove(r)}><Trash2 className="size-3.5" /></IconBtn>}
                </div>
              </div>
              <Allowed permissions={r.permissions} empty="No access to anything yet." />
              <p className="mt-auto border-t border-border/60 pt-3 text-sm text-muted-foreground">
                {u.used ? `Used by ${plural(u.teams, "team")} and ${plural(u.people, "person", "people")}` : "Not used yet"}
              </p>
            </article>
          );
        })}
      </div>
      {editing && <RoleEditor role={editing} people={editing.id ? usage.get(editing.id)!.people : 0} onClose={() => setEditing(null)} onDone={async (text) => { setEditing(null); say(text); await reload(); }} />}
    </div>
  );
}

function RoleEditor({ role, people, onClose, onDone }: { role: Partial<TeamRole>; people: number; onClose: () => void; onDone: (text: string) => void }) {
  const [permissions, setPermissions] = useState<Permissions>(role.permissions ?? {});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const save = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const row = {
      name: String(fd.get("name")).trim(), description: String(fd.get("description")).trim(),
      permissions: Object.fromEntries(Object.entries(permissions).filter(([, level]) => level !== "none")),
    };
    setBusy(true); setError(null);
    const { error: failed } = role.id ? await db.from("team_roles").update(row).eq("id", role.id) : await db.from("team_roles").insert(row);
    setBusy(false);
    if (failed) setError(teamError(failed)); else onDone(`The role ${row.name} was saved.`);
  };

  return (
    <Modal wide title={role.id ? `Edit ${role.name}` : "New role"} onClose={onClose}>
      <form onSubmit={save} className="space-y-5">
        <Input label="Role name" name="name" required maxLength={60} defaultValue={role.name} />
        <Textarea label="Short description (optional)" name="description" rows={2} maxLength={300} defaultValue={role.description} />
        <div className="divide-y divide-border/60 border border-border">
          {AREAS.map((a) => (
            <fieldset key={a.id} className="grid gap-2 p-3 sm:grid-cols-[1fr_auto] sm:items-center">
              <legend className="sr-only">{a.label}</legend>
              <div>
                <p aria-hidden className="text-sm font-medium">{a.label}</p>
                <p className="text-xs text-muted-foreground">{a.hint}</p>
              </div>
              <div className="flex w-fit border border-border">
                {a.levels.map((level: Level) => (
                  <label key={level} className="cursor-pointer border-r border-border last:border-r-0">
                    <input type="radio" name={`level-${a.id}`} value={level} checked={(permissions[a.id] ?? "none") === level} className="peer sr-only"
                      onChange={() => setPermissions({ ...permissions, [a.id]: level })} />
                    <span className="block px-3 py-2 text-xs text-muted-foreground hover:text-foreground peer-checked:bg-accent peer-checked:text-primary-foreground peer-focus-visible:ring-2 peer-focus-visible:ring-accent">{LEVEL_LABEL[level]}</span>
                  </label>
                ))}
              </div>
            </fieldset>
          ))}
        </div>
        {people > 0 && <p className="text-sm text-amber-400">{plural(people, "person has", "people have")} this role. Their access changes as soon as you save.</p>}
        {error && <p role="alert" className="text-sm text-red-400">{error}</p>}
        <SaveBar busy={busy} onCancel={onClose} label="Save role" />
      </form>
    </Modal>
  );
}

/* ---------- Activity ---------- */

const PAGE = 50;

function ActivityTab() {
  const [rows, setRows] = useState<{ id: number; at: string; actor: string; action: string }[] | null>(null);
  const [more, setMore] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (before?: number) => {
    let query = db.from("team_activity").select("id,at,actor,action").order("id", { ascending: false }).limit(PAGE);
    if (before) query = query.lt("id", before);
    const { data, error: failed } = await query;
    if (failed) return setError(teamError(failed));
    setMore(data.length === PAGE);
    setRows((old) => (before ? [...(old ?? []), ...data] : data));
  }, []);
  useEffect(() => { load(); }, [load]);

  if (error) return <Empty label={error} />;
  if (!rows) return <LoaderBlock />;
  if (rows.length === 0) return <Empty label="Changes to the team will show up here" />;
  return (
    <div className="space-y-4">
      <ul className="divide-y divide-border/60 border border-border bg-surface/40">
        {rows.map((r) => (
          <li key={r.id} className="grid gap-1 px-4 py-3 text-sm sm:grid-cols-[11rem_minmax(0,1fr)] sm:gap-4">
            <time dateTime={r.at} className="text-xs leading-5 text-muted-foreground">{new Date(r.at).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" })}</time>
            <p className="break-words"><span className="text-muted-foreground">{r.actor}:</span> {r.action}</p>
          </li>
        ))}
      </ul>
      {more && <button onClick={() => load(rows[rows.length - 1].id)} className={plainButton}>Show older</button>}
    </div>
  );
}

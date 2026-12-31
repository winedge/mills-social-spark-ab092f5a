import type { SupabaseClient } from "@supabase/supabase-js";
import type { Area, Level } from "./team-access";

/** Administrators may do everything; everyone else needs a team role that covers the area. */
export async function mayAccess(db: SupabaseClient<any>, userId: string, area: Area, level: Exclude<Level, "none">): Promise<boolean> {
  const { data: admin } = await db.from("user_roles").select("role").eq("user_id", userId).eq("role", "admin").maybeSingle();
  if (admin) return true;
  const { data: allowed } = await db.rpc("team_can", { _area: area, _level: level });
  return allowed === true;
}

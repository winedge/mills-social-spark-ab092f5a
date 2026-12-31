-- ============================================================================
-- Team & Roles for the Mill's admin panel
-- Run once in Lovable: Cloud > SQL editor. Paste the whole file and press Run.
-- It is one transaction: if any line fails, nothing is changed.
-- Your own administrator access is not touched. It only ADDS rules, except for
-- one resume rule (section 8) that is widened from administrators to people
-- whose role includes Careers.
-- ============================================================================
BEGIN;

-- 1. Tables ------------------------------------------------------------------

-- Which areas exist and how much access is possible: view < edit < full (= may delete).
CREATE FUNCTION public.team_permissions_valid(_p jsonb) RETURNS boolean
LANGUAGE sql IMMUTABLE SET search_path = public, pg_temp AS $$
  SELECT jsonb_typeof(_p) = 'object' AND NOT EXISTS (
    SELECT 1 FROM jsonb_each_text(CASE WHEN jsonb_typeof(_p) = 'object' THEN _p ELSE '{}' END) AS e(area, level)
    WHERE NOT (
      (e.area IN ('bookings','menu','homepage','events','sports','messages','contactinfo','careers') AND e.level IN ('view','edit','full'))
      OR (e.area = 'traffic' AND e.level = 'view')
    )
  )
$$;

CREATE TABLE public.team_roles (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name        text NOT NULL CHECK (length(btrim(name)) BETWEEN 1 AND 60),
  description text NOT NULL DEFAULT '' CHECK (length(description) <= 300),
  permissions jsonb NOT NULL DEFAULT '{}' CHECK (public.team_permissions_valid(permissions)),
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX team_roles_name_key ON public.team_roles (lower(btrim(name)));

CREATE TABLE public.teams (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name        text NOT NULL CHECK (length(btrim(name)) BETWEEN 1 AND 60),
  description text NOT NULL DEFAULT '' CHECK (length(description) <= 300),
  color       text NOT NULL DEFAULT 'sky' CHECK (color ~ '^[a-z]{2,12}$'),
  role_id     uuid NOT NULL REFERENCES public.team_roles(id) ON DELETE RESTRICT,
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX teams_name_key ON public.teams (lower(btrim(name)));
CREATE INDEX teams_role_idx ON public.teams (role_id);

CREATE TABLE public.team_members (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id           uuid UNIQUE REFERENCES auth.users(id) ON DELETE SET NULL,
  name              text NOT NULL CHECK (length(btrim(name)) BETWEEN 1 AND 100),
  email             text NOT NULL UNIQUE CHECK (email = lower(btrim(email)) AND email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' AND length(email) <= 320),
  job_title         text NOT NULL DEFAULT '' CHECK (length(job_title) <= 100),
  phone             text NOT NULL DEFAULT '' CHECK (length(phone) <= 40),
  status            text NOT NULL DEFAULT 'invited' CHECK (status IN ('invited','active','suspended')),
  invite_hash       text UNIQUE,           -- the link itself is never stored
  invite_expires_at timestamptz,
  joined_at         timestamptz,
  last_seen_at      timestamptz,
  created_at        timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.team_memberships (
  team_id    uuid NOT NULL REFERENCES public.teams(id) ON DELETE CASCADE,
  member_id  uuid NOT NULL REFERENCES public.team_members(id) ON DELETE CASCADE,
  role_id    uuid REFERENCES public.team_roles(id) ON DELETE RESTRICT, -- empty = the team's role
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (team_id, member_id)
);
CREATE INDEX team_memberships_member_idx ON public.team_memberships (member_id);
CREATE INDEX team_memberships_role_idx ON public.team_memberships (role_id);

CREATE TABLE public.team_activity (
  id     bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  at     timestamptz NOT NULL DEFAULT now(),
  actor  text NOT NULL,
  action text NOT NULL
);
CREATE INDEX team_activity_at_idx ON public.team_activity (at DESC);

-- Only administrators can see or change any of this.
ALTER TABLE public.team_roles       ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.teams            ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.team_members     ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.team_memberships ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.team_activity    ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.team_roles, public.teams, public.team_members, public.team_memberships, public.team_activity FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.team_roles, public.teams, public.team_members, public.team_memberships TO authenticated;
GRANT SELECT ON public.team_activity TO authenticated;
GRANT ALL ON public.team_roles, public.teams, public.team_members, public.team_memberships, public.team_activity TO service_role;

CREATE POLICY "Administrators manage team roles" ON public.team_roles TO authenticated
  USING ((SELECT public.has_role(auth.uid(), 'admin'))) WITH CHECK ((SELECT public.has_role(auth.uid(), 'admin')));
CREATE POLICY "Administrators manage teams" ON public.teams TO authenticated
  USING ((SELECT public.has_role(auth.uid(), 'admin'))) WITH CHECK ((SELECT public.has_role(auth.uid(), 'admin')));
CREATE POLICY "Administrators manage team members" ON public.team_members TO authenticated
  USING ((SELECT public.has_role(auth.uid(), 'admin'))) WITH CHECK ((SELECT public.has_role(auth.uid(), 'admin')));
CREATE POLICY "Administrators manage team memberships" ON public.team_memberships TO authenticated
  USING ((SELECT public.has_role(auth.uid(), 'admin'))) WITH CHECK ((SELECT public.has_role(auth.uid(), 'admin')));
CREATE POLICY "Administrators read team activity" ON public.team_activity FOR SELECT TO authenticated
  USING ((SELECT public.has_role(auth.uid(), 'admin')));

-- 2. What may the signed-in person do? ----------------------------------------

-- 0 nothing, 1 view, 2 edit, 3 edit and delete. Several teams: the highest counts.
CREATE FUNCTION public.team_level(_area text) RETURNS integer
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT CASE WHEN public.has_role(auth.uid(), 'admin') THEN 3 ELSE coalesce((
    SELECT max(CASE r.permissions ->> _area WHEN 'full' THEN 3 WHEN 'edit' THEN 2 WHEN 'view' THEN 1 ELSE 0 END)
    FROM public.team_members m
    JOIN public.team_memberships s ON s.member_id = m.id
    JOIN public.teams t ON t.id = s.team_id
    JOIN public.team_roles r ON r.id = coalesce(s.role_id, t.role_id)
    WHERE m.user_id = auth.uid() AND m.status = 'active'
  ), 0) END
$$;

CREATE FUNCTION public.team_can(_area text, _level text) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT coalesce(public.team_level(_area) >= CASE _level WHEN 'view' THEN 1 WHEN 'edit' THEN 2 WHEN 'full' THEN 3 END, false)
$$;

-- Asked once when the admin panel opens. Also records when the person was last seen.
CREATE FUNCTION public.team_access() RETURNS jsonb
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  me public.team_members;
  names text[] := ARRAY['none','view','edit','full'];
  perms jsonb;
BEGIN
  IF auth.uid() IS NULL THEN RETURN NULL; END IF;
  UPDATE public.team_members SET last_seen_at = now()
    WHERE user_id = auth.uid() AND status = 'active' RETURNING * INTO me;
  IF me.id IS NULL THEN SELECT * INTO me FROM public.team_members WHERE user_id = auth.uid(); END IF;
  SELECT coalesce(jsonb_object_agg(a, names[public.team_level(a) + 1]) FILTER (WHERE public.team_level(a) > 0), '{}') INTO perms
    FROM unnest(ARRAY['bookings','menu','homepage','events','sports','messages','contactinfo','careers','traffic']) a;
  RETURN jsonb_build_object(
    'admin', public.has_role(auth.uid(), 'admin'),
    'permissions', perms,
    'name', me.name,
    'status', me.status,
    'teams', coalesce((SELECT jsonb_agg(t.name ORDER BY t.name) FROM public.team_memberships s
                       JOIN public.teams t ON t.id = s.team_id WHERE s.member_id = me.id), '[]'));
END $$;

-- 3. History --------------------------------------------------------------------

CREATE FUNCTION public.team_log(_action text) RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path = public, pg_temp AS $$
  INSERT INTO public.team_activity (actor, action) VALUES (
    coalesce((SELECT name FROM public.team_members WHERE user_id = auth.uid()),
             (SELECT email::text FROM auth.users WHERE id = auth.uid()), 'System'),
    left(_action, 500))
$$;

CREATE FUNCTION public.team_track() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  team_name text; member_name text;
  role_name text; old_role text;
BEGIN
  IF TG_TABLE_NAME = 'teams' THEN
    IF TG_OP = 'INSERT' THEN
      PERFORM public.team_log(format('Created the team %s with the role %s', NEW.name, (SELECT name FROM public.team_roles WHERE id = NEW.role_id)));
    ELSIF TG_OP = 'DELETE' THEN PERFORM public.team_log(format('Deleted the team %s', OLD.name));
    ELSE
      IF NEW.name <> OLD.name THEN PERFORM public.team_log(format('Renamed the team %s to %s', OLD.name, NEW.name)); END IF;
      IF NEW.role_id <> OLD.role_id THEN
        PERFORM public.team_log(format('Changed the role of the team %s from %s to %s', NEW.name,
          (SELECT name FROM public.team_roles WHERE id = OLD.role_id), (SELECT name FROM public.team_roles WHERE id = NEW.role_id)));
      END IF;
    END IF;
  ELSIF TG_TABLE_NAME = 'team_roles' THEN
    IF TG_OP = 'INSERT' THEN PERFORM public.team_log(format('Created the role %s', NEW.name));
    ELSIF TG_OP = 'DELETE' THEN PERFORM public.team_log(format('Deleted the role %s', OLD.name));
    ELSE
      IF NEW.name <> OLD.name THEN PERFORM public.team_log(format('Renamed the role %s to %s', OLD.name, NEW.name)); END IF;
      IF NEW.permissions <> OLD.permissions THEN PERFORM public.team_log(format('Changed what the role %s can do', NEW.name)); END IF;
    END IF;
  ELSIF TG_TABLE_NAME = 'team_members' THEN
    IF TG_OP = 'INSERT' THEN PERFORM public.team_log(format('Added %s (%s)', NEW.name, NEW.email));
    ELSIF TG_OP = 'DELETE' THEN PERFORM public.team_log(format('Removed %s (%s)', OLD.name, OLD.email));
    ELSIF NEW.status <> OLD.status THEN
      PERFORM public.team_log(CASE
        WHEN NEW.status = 'invited' THEN format('The login of %s was deleted', NEW.name)
        WHEN NEW.status = 'suspended' THEN format('Suspended %s', NEW.name)
        WHEN OLD.status = 'suspended' THEN format('Restored %s', NEW.name)
        ELSE 'Accepted the invitation' END);
    END IF;
  ELSE -- team_memberships
    SELECT name INTO team_name FROM public.teams WHERE id = coalesce(NEW.team_id, OLD.team_id);
    SELECT name INTO member_name FROM public.team_members WHERE id = coalesce(NEW.member_id, OLD.member_id);
    -- When a whole team or person is deleted, that one line is enough.
    IF team_name IS NULL OR member_name IS NULL THEN RETURN NULL; END IF;
    IF TG_OP = 'DELETE' THEN
      PERFORM public.team_log(format('Took %s out of the team %s', member_name, team_name));
    ELSE
      SELECT r.name INTO role_name FROM public.team_roles r WHERE r.id = coalesce(NEW.role_id, (SELECT role_id FROM public.teams WHERE id = NEW.team_id));
      IF TG_OP = 'INSERT' THEN
        PERFORM public.team_log(format('Added %s to the team %s as %s', member_name, team_name, role_name));
      ELSIF NEW.role_id IS DISTINCT FROM OLD.role_id THEN
        PERFORM public.team_log(format('Changed the role of %s in the team %s to %s', member_name, team_name, role_name));
      END IF;
    END IF;
  END IF;
  RETURN NULL;
END $$;

-- An administrator has to lose that access first, so nobody keeps it unnoticed.
CREATE FUNCTION public.team_guard_admin() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  IF OLD.user_id IS NOT NULL AND public.has_role(OLD.user_id, 'admin') AND
     (TG_OP = 'DELETE' OR NEW.status = 'suspended' OR NEW.user_id IS DISTINCT FROM OLD.user_id) THEN
    -- Deleting the login itself clears user_id; that must stay possible.
    IF TG_OP = 'DELETE' OR NEW.status = 'suspended' OR EXISTS (SELECT 1 FROM auth.users WHERE id = OLD.user_id) THEN
      RAISE EXCEPTION '% is an administrator. Remove administrator access first.', OLD.name;
    END IF;
  END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  -- Without a login the person has to be invited again.
  IF OLD.user_id IS NOT NULL AND NEW.user_id IS NULL THEN NEW.status := 'invited'; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER team_guard_admin BEFORE UPDATE OR DELETE ON public.team_members FOR EACH ROW EXECUTE FUNCTION public.team_guard_admin();

-- Whoever becomes an administrator in another way also shows up on the Members list.
CREATE FUNCTION public.team_list_admin() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  IF NEW.role = 'admin' AND NOT EXISTS (SELECT 1 FROM public.team_members WHERE user_id = NEW.user_id) THEN
    INSERT INTO public.team_members (user_id, name, email, status, joined_at)
      SELECT u.id, split_part(u.email, '@', 1), lower(u.email), 'active', now() FROM auth.users u WHERE u.id = NEW.user_id AND u.email IS NOT NULL
      ON CONFLICT (email) DO UPDATE SET user_id = excluded.user_id, status = 'active', joined_at = now(), invite_hash = NULL, invite_expires_at = NULL;
  END IF;
  RETURN NULL;
END $$;
CREATE TRIGGER team_list_admin AFTER INSERT OR UPDATE ON public.user_roles FOR EACH ROW EXECUTE FUNCTION public.team_list_admin();

-- 4. Saving (administrators only: the table rules above still apply) ----------------

CREATE FUNCTION public.team_save_member(_id uuid, _name text, _email text, _job_title text, _phone text, _teams jsonb) RETURNS uuid
LANGUAGE plpgsql SECURITY INVOKER SET search_path = public, pg_temp AS $$
DECLARE
  saved uuid;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Only an administrator can do this.'; END IF;
  IF _id IS NULL THEN
    INSERT INTO public.team_members (name, email, job_title, phone)
      VALUES (btrim(_name), lower(btrim(_email)), btrim(coalesce(_job_title, '')), btrim(coalesce(_phone, ''))) RETURNING id INTO saved;
  ELSE
    -- Once someone has joined, the email belongs to their login and stays as it is.
    -- A changed address also cancels the old invitation link.
    UPDATE public.team_members SET
      name = btrim(_name), job_title = btrim(coalesce(_job_title, '')), phone = btrim(coalesce(_phone, '')),
      email = CASE WHEN user_id IS NULL THEN lower(btrim(_email)) ELSE email END,
      invite_hash = CASE WHEN user_id IS NULL AND email <> lower(btrim(_email)) THEN NULL ELSE invite_hash END,
      invite_expires_at = CASE WHEN user_id IS NULL AND email <> lower(btrim(_email)) THEN NULL ELSE invite_expires_at END
      WHERE id = _id RETURNING id INTO saved;
    IF saved IS NULL THEN RAISE EXCEPTION 'This person is no longer on the list.'; END IF;
  END IF;
  DELETE FROM public.team_memberships WHERE member_id = saved
    AND team_id NOT IN (SELECT (x ->> 'team_id')::uuid FROM jsonb_array_elements(_teams) x);
  INSERT INTO public.team_memberships (team_id, member_id, role_id)
    SELECT (x ->> 'team_id')::uuid, saved, (x ->> 'role_id')::uuid FROM jsonb_array_elements(_teams) x
    ON CONFLICT (team_id, member_id) DO UPDATE SET role_id = excluded.role_id
      WHERE team_memberships.role_id IS DISTINCT FROM excluded.role_id;
  RETURN saved;
END $$;

CREATE FUNCTION public.team_save_team(_id uuid, _name text, _description text, _color text, _role_id uuid, _members jsonb) RETURNS uuid
LANGUAGE plpgsql SECURITY INVOKER SET search_path = public, pg_temp AS $$
DECLARE
  saved uuid;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Only an administrator can do this.'; END IF;
  IF _id IS NULL THEN
    INSERT INTO public.teams (name, description, color, role_id)
      VALUES (btrim(_name), btrim(coalesce(_description, '')), _color, _role_id) RETURNING id INTO saved;
  ELSE
    UPDATE public.teams SET name = btrim(_name), description = btrim(coalesce(_description, '')), color = _color, role_id = _role_id
      WHERE id = _id RETURNING id INTO saved;
    IF saved IS NULL THEN RAISE EXCEPTION 'This team no longer exists.'; END IF;
  END IF;
  DELETE FROM public.team_memberships WHERE team_id = saved
    AND member_id NOT IN (SELECT (x ->> 'member_id')::uuid FROM jsonb_array_elements(_members) x);
  INSERT INTO public.team_memberships (team_id, member_id, role_id)
    SELECT saved, (x ->> 'member_id')::uuid, (x ->> 'role_id')::uuid FROM jsonb_array_elements(_members) x
    ON CONFLICT (team_id, member_id) DO UPDATE SET role_id = excluded.role_id
      WHERE team_memberships.role_id IS DISTINCT FROM excluded.role_id;
  RETURN saved;
END $$;

-- Full administrator access. Nobody can remove their own, so there is always one left.
CREATE FUNCTION public.team_set_admin(_member uuid, _admin boolean) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  m public.team_members;
BEGIN
  -- One at a time, or two administrators could remove each other in the same moment.
  PERFORM pg_advisory_xact_lock(hashtext('team_set_admin'));
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Only an administrator can do this.'; END IF;
  SELECT * INTO m FROM public.team_members WHERE id = _member;
  IF m.id IS NULL OR m.user_id IS NULL OR m.status <> 'active' THEN RAISE EXCEPTION 'This person has to accept the invitation first.'; END IF;
  IF _admin THEN
    INSERT INTO public.user_roles (user_id, role) VALUES (m.user_id, 'admin') ON CONFLICT DO NOTHING;
    IF FOUND THEN PERFORM public.team_log(format('Made %s an administrator', m.name)); END IF;
  ELSE
    IF m.user_id = auth.uid() THEN RAISE EXCEPTION 'You cannot remove your own administrator access. Ask another administrator.'; END IF;
    DELETE FROM public.user_roles WHERE user_id = m.user_id AND role = 'admin';
    IF FOUND THEN PERFORM public.team_log(format('Removed administrator access from %s', m.name)); END IF;
  END IF;
END $$;

-- 5. Invitations: a secret link that works once, for 7 days ---------------------------

CREATE FUNCTION public.team_hash(_token text) RETURNS text
LANGUAGE sql IMMUTABLE SET search_path = public, pg_temp AS $$ SELECT encode(sha256(convert_to(_token, 'UTF8')), 'hex') $$;

-- Makes a new link; any earlier link for this person stops working.
CREATE FUNCTION public.team_invite(_member uuid) RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  token text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
  who text;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'Only an administrator can do this.'; END IF;
  UPDATE public.team_members SET invite_hash = public.team_hash(token), invite_expires_at = now() + interval '7 days'
    WHERE id = _member AND status = 'invited' AND user_id IS NULL RETURNING name INTO who;
  IF who IS NULL THEN RAISE EXCEPTION 'This person has already joined.'; END IF;
  PERFORM public.team_log(format('Made an invitation link for %s', who));
  RETURN token;
END $$;

-- What the invitation page shows. Without the exact secret link it tells nothing.
CREATE FUNCTION public.team_invite_info(_token text) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT coalesce((
    SELECT CASE WHEN m.invite_expires_at < now() THEN jsonb_build_object('status', 'expired')
      ELSE jsonb_build_object('status', 'ok', 'name', m.name, 'email', m.email, 'teams', coalesce((
        SELECT jsonb_agg(jsonb_build_object('name', t.name, 'role', r.name) ORDER BY t.name)
        FROM public.team_memberships s JOIN public.teams t ON t.id = s.team_id
        JOIN public.team_roles r ON r.id = coalesce(s.role_id, t.role_id) WHERE s.member_id = m.id), '[]')) END
    FROM public.team_members m
    WHERE m.invite_hash = public.team_hash(_token) AND m.status = 'invited'
  ), jsonb_build_object('status', 'invalid'))
$$;

CREATE FUNCTION public.team_accept_invite(_token text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  m public.team_members;
  my_email text;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Please sign in first.'; END IF;
  SELECT * INTO m FROM public.team_members WHERE invite_hash = public.team_hash(_token) AND status = 'invited' FOR UPDATE;
  IF m.id IS NULL THEN RAISE EXCEPTION 'This invitation link does not work any more. Ask for a new one.'; END IF;
  IF m.invite_expires_at < now() THEN RAISE EXCEPTION 'This invitation has expired. Ask for a new one.'; END IF;
  SELECT lower(email) INTO my_email FROM auth.users WHERE id = auth.uid();
  IF my_email IS DISTINCT FROM m.email THEN RAISE EXCEPTION 'This invitation is for %. Please sign in with that email.', m.email; END IF;
  UPDATE public.team_members SET user_id = auth.uid(), status = 'active', joined_at = now(), last_seen_at = now(),
    invite_hash = NULL, invite_expires_at = NULL WHERE id = m.id;
END $$;

-- 6. Who may call what ------------------------------------------------------------------

REVOKE ALL ON FUNCTION public.team_permissions_valid(jsonb), public.team_level(text), public.team_can(text, text), public.team_access(),
  public.team_log(text), public.team_track(), public.team_guard_admin(), public.team_list_admin(), public.team_hash(text), public.team_set_admin(uuid, boolean),
  public.team_save_member(uuid, text, text, text, text, jsonb), public.team_save_team(uuid, text, text, text, uuid, jsonb),
  public.team_invite(uuid), public.team_invite_info(text), public.team_accept_invite(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.team_permissions_valid(jsonb), public.team_level(text), public.team_can(text, text), public.team_access(),
  public.team_set_admin(uuid, boolean), public.team_save_member(uuid, text, text, text, text, jsonb),
  public.team_save_team(uuid, text, text, text, uuid, jsonb), public.team_invite(uuid), public.team_accept_invite(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.team_invite_info(text) TO anon, authenticated;

-- 7. Open the admin pages to the right roles ----------------------------------------------
--    These rules are added next to the administrator rules that already exist.

DO $rules$
DECLARE
  r record;
BEGIN
  FOR r IN SELECT * FROM (VALUES
    -- table,                  area,          add?,  change?, level needed to delete ('' = never)
    ('reservations',           'bookings',    false, true,  'full'),
    ('space_reservations',     'bookings',    false, true,  'full'),
    ('menu_items',             'menu',        true,  true,  'full'),
    ('menu_categories',        'menu',        true,  true,  'full'),
    ('daily_specials',         'homepage',    true,  true,  'full'),
    ('weekly_pulse',           'homepage',    true,  true,  'full'),
    ('marquee_images',         'homepage',    true,  true,  'full'),
    ('site_media',             'homepage',    true,  true,  ''),
    ('party_spaces',           'events',      true,  true,  'full'),
    ('party_shows',            'events',      true,  true,  'full'),
    ('sports_schedule',        'sports',      true,  true,  'full'),
    ('ufc_fighter_overrides',  'sports',      true,  true,  'full'),
    ('ufc_streamed_events',    'sports',      true,  true,  'edit'),  -- un-ticking a fight or game deletes its row
    ('nfl_streamed_games',     'sports',      true,  true,  'edit'),
    ('contact_messages',       'messages',    false, true,  'full'),
    ('newsletter_subscribers', 'messages',    false, false, 'full'),
    ('wifi_guests',            'messages',    false, false, 'full'),
    ('contact_info',           'contactinfo', false, true,  ''),
    ('job_listings',           'careers',     true,  true,  'full'),
    ('job_applications',       'careers',     false, true,  'full'),
    ('page_views',             'traffic',     false, false, '')
  ) AS v(tbl, area, may_add, may_change, delete_level) LOOP
    EXECUTE format('CREATE POLICY "Team can view" ON public.%I FOR SELECT TO authenticated USING ((SELECT public.team_can(%L, ''view'')))', r.tbl, r.area);
    IF r.may_add THEN
      EXECUTE format('CREATE POLICY "Team can add" ON public.%I FOR INSERT TO authenticated WITH CHECK ((SELECT public.team_can(%L, ''edit'')))', r.tbl, r.area);
    END IF;
    IF r.may_change THEN
      EXECUTE format('CREATE POLICY "Team can change" ON public.%I FOR UPDATE TO authenticated USING ((SELECT public.team_can(%L, ''edit''))) WITH CHECK ((SELECT public.team_can(%L, ''edit'')))', r.tbl, r.area, r.area);
    END IF;
    IF r.delete_level <> '' THEN
      EXECUTE format('CREATE POLICY "Team can delete" ON public.%I FOR DELETE TO authenticated USING ((SELECT public.team_can(%L, %L)))', r.tbl, r.area, r.delete_level);
    END IF;
  END LOOP;
END $rules$;

-- 8. Pictures, videos and resumes -----------------------------------------------------------

-- Which area a file belongs to, from its folder. Anything else stays with administrators.
CREATE FUNCTION public.team_file_area(_bucket text, _name text) RETURNS text
LANGUAGE sql IMMUTABLE SET search_path = public, pg_temp AS $$
  SELECT CASE _bucket || '/' || split_part(_name, '/', 1)
    WHEN 'site_assets/menu' THEN 'menu'
    WHEN 'site_assets/specials' THEN 'homepage' WHEN 'site_assets/pulse' THEN 'homepage' WHEN 'site_assets/slider' THEN 'homepage'
    WHEN 'site-media/hero' THEN 'homepage'
    WHEN 'site_assets/events' THEN 'events' WHEN 'site-media/galleries' THEN 'events'
    WHEN 'site_assets/fighters' THEN 'sports'
  END
$$;
REVOKE ALL ON FUNCTION public.team_file_area(text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.team_file_area(text, text) TO authenticated;

CREATE POLICY "Team adds files" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (public.team_can(public.team_file_area(bucket_id, name), 'edit'));
CREATE POLICY "Team replaces files" ON storage.objects FOR UPDATE TO authenticated
  USING (public.team_can(public.team_file_area(bucket_id, name), 'edit')) WITH CHECK (public.team_can(public.team_file_area(bucket_id, name), 'edit'));
CREATE POLICY "Team deletes files" ON storage.objects FOR DELETE TO authenticated
  USING (public.team_can(public.team_file_area(bucket_id, name), 'full'));

-- Resumes: administrators, and now also people whose role includes Careers.
CREATE POLICY "Resumes open to the careers team only" ON storage.objects AS RESTRICTIVE FOR SELECT TO authenticated
  USING (bucket_id <> 'site_assets' OR (storage.foldername(name))[1] IS DISTINCT FROM 'resumes'
         OR public.team_can('careers', 'view'));
DROP POLICY IF EXISTS "Resumes open to admins only" ON storage.objects;

-- 9. Starting point ---------------------------------------------------------------------------

INSERT INTO public.team_roles (name, description, permissions) VALUES
  ('Manager', 'Runs the day to day: every page except Settings and Team & Roles.',
   '{"bookings":"full","menu":"full","homepage":"full","events":"full","sports":"full","messages":"full","contactinfo":"edit","careers":"full","traffic":"view"}'),
  ('Host', 'Answers table and party requests, and reads guest messages.', '{"bookings":"edit","messages":"edit"}'),
  ('Kitchen', 'Keeps the menu, prices and daily specials right.', '{"menu":"edit","homepage":"edit"}'),
  ('Events', 'Events, spaces, photo galleries and party requests.', '{"events":"full","bookings":"edit","messages":"view"}'),
  ('Marketing', 'Homepage, events, sports screens and visitor numbers.', '{"homepage":"full","events":"full","sports":"full","messages":"view","contactinfo":"edit","traffic":"view"}'),
  ('Hiring', 'Job listings, applications and resumes.', '{"careers":"full"}'),
  ('View only', 'Can look at bookings and content, but not change anything.', '{"bookings":"view","menu":"view","homepage":"view","events":"view","sports":"view","traffic":"view"}');

-- Today's administrators appear on the Members list from the start.
INSERT INTO public.team_members (user_id, name, email, status, joined_at)
  SELECT u.id, split_part(u.email, '@', 1), lower(u.email), 'active', u.created_at
  FROM public.user_roles r JOIN auth.users u ON u.id = r.user_id
  WHERE r.role = 'admin' AND u.email IS NOT NULL
  ON CONFLICT DO NOTHING;

-- History starts now, after the setup above.
CREATE TRIGGER team_track AFTER INSERT OR UPDATE OR DELETE ON public.teams FOR EACH ROW EXECUTE FUNCTION public.team_track();
CREATE TRIGGER team_track AFTER INSERT OR UPDATE OR DELETE ON public.team_roles FOR EACH ROW EXECUTE FUNCTION public.team_track();
CREATE TRIGGER team_track AFTER INSERT OR UPDATE OR DELETE ON public.team_members FOR EACH ROW EXECUTE FUNCTION public.team_track();
CREATE TRIGGER team_track AFTER INSERT OR UPDATE OR DELETE ON public.team_memberships FOR EACH ROW EXECUTE FUNCTION public.team_track();

NOTIFY pgrst, 'reload schema';
COMMIT;

-- Check: this should list the 7 starter roles and at least 1 administrator.
SELECT (SELECT count(*) FROM public.team_roles) AS roles,
       (SELECT count(*) FROM public.team_members WHERE status = 'active') AS administrators,
       (SELECT count(*) FROM pg_policies WHERE policyname LIKE 'Team %') AS access_rules;

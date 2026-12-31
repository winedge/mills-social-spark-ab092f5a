-- ============================================================================
-- Admin panel upgrade: booking statuses and notes, undo after deleting,
-- show and hide dates, "sold out today" and drag to reorder.
-- Run once in Lovable, after team-setup.sql: Cloud > SQL editor.
-- It is one transaction: if any line fails, nothing is changed.
-- It only adds to the database. The website keeps working before and after.
-- ============================================================================
BEGIN;

DO $$ BEGIN
  IF to_regclass('public.team_members') IS NULL THEN
    RAISE EXCEPTION 'Please run team-setup.sql first, and then this file.';
  END IF;
END $$;

-- 1. Bookings ------------------------------------------------------------------

DO $$ DECLARE t text; BEGIN
  FOREACH t IN ARRAY ARRAY['reservations','space_reservations'] LOOP
    EXECUTE format($q$ALTER TABLE public.%I
      ADD COLUMN staff_note text NOT NULL DEFAULT '' CHECK (length(staff_note) <= 2000), -- guests never see this
      ADD COLUMN source     text NOT NULL DEFAULT 'website' CHECK (source IN ('website','phone','walkin')),
      ADD COLUMN status_at  timestamptz,  -- when the status last changed, and who changed it
      ADD COLUMN status_by  text,
      ADD COLUMN emailed    text,         -- the last answer emailed to the guest, and when
      ADD COLUMN emailed_at timestamptz$q$, t);
    -- NOT VALID: rows from before this file are left alone.
    EXECUTE format($q$ALTER TABLE public.%I ADD CONSTRAINT %I CHECK
      (status IN ('new','confirmed','declined','seated','no_show','cancelled','handled')) NOT VALID$q$, t, t || '_status_known');
    -- Until now only the website's own form could add a booking.
    EXECUTE format($q$CREATE POLICY "Team can add" ON public.%I FOR INSERT TO authenticated
      WITH CHECK ((SELECT public.team_can('bookings', 'edit')))$q$, t);
  END LOOP;
END $$;

CREATE FUNCTION public.team_actor() RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT coalesce((SELECT name FROM public.team_members WHERE user_id = auth.uid()),
                  (SELECT email::text FROM auth.users WHERE id = auth.uid()), 'System')
$$;

-- Visitors can only fill in the form's own fields, whatever they send.
-- For staff it keeps track of who changed the status, and when.
CREATE FUNCTION public.booking_guard() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  IF TG_OP = 'UPDATE' THEN
    IF NEW.status IS DISTINCT FROM OLD.status THEN
      NEW.status_at := now(); NEW.status_by := public.team_actor();
    ELSE
      NEW.status_at := OLD.status_at; NEW.status_by := OLD.status_by;
    END IF;
  ELSIF NOT public.team_can('bookings', 'edit') THEN
    NEW.staff_note := ''; NEW.source := 'website';
    NEW.status_at := NULL; NEW.status_by := NULL; NEW.emailed := NULL; NEW.emailed_at := NULL;
  ELSIF NEW.source <> 'website' THEN
    NEW.status_at := coalesce(NEW.status_at, now()); NEW.status_by := coalesce(NEW.status_by, public.team_actor());
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER booking_guard BEFORE INSERT OR UPDATE ON public.reservations FOR EACH ROW EXECUTE FUNCTION public.booking_guard();
CREATE TRIGGER booking_guard BEFORE INSERT OR UPDATE ON public.space_reservations FOR EACH ROW EXECUTE FUNCTION public.booking_guard();

-- 2. Sold out today, and show and hide dates ----------------------------------------

ALTER TABLE public.menu_items ADD COLUMN sold_out_on date; -- counts for that day only, so it clears itself

DO $$ DECLARE t text; BEGIN
  FOREACH t IN ARRAY ARRAY['daily_specials','weekly_pulse','party_shows','sports_schedule'] LOOP
    EXECUTE format('ALTER TABLE public.%I ADD COLUMN show_from date, ADD COLUMN show_until date, ADD CONSTRAINT %I CHECK (show_until >= show_from)',
      t, t || '_show_dates');
  END LOOP;
END $$;

-- 3. Undo: deleted rows are kept for 30 days --------------------------------------------

CREATE TABLE public.deleted_items (
  id       bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  batch    uuid NOT NULL,               -- everything removed by one press of Delete
  at       timestamptz NOT NULL DEFAULT now(),
  actor    text NOT NULL,
  area     text NOT NULL,
  tbl      text NOT NULL,
  label    text NOT NULL,
  row_data jsonb NOT NULL,
  linked   uuid[] NOT NULL DEFAULT '{}' -- rows that pointed at this one
);
CREATE INDEX deleted_items_batch_idx ON public.deleted_items (batch);
ALTER TABLE public.deleted_items ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.deleted_items FROM PUBLIC, anon, authenticated;
-- The kept data itself cannot be read, only what it was called.
GRANT SELECT (id, batch, at, actor, area, tbl, label), DELETE ON public.deleted_items TO authenticated;
GRANT ALL ON public.deleted_items TO service_role;
-- Whoever may delete in an area may also bring things back, or remove them for good.
CREATE POLICY "Team can see deleted items" ON public.deleted_items FOR SELECT TO authenticated
  USING (at > now() - interval '30 days' AND public.team_can(area, 'full'));
CREATE POLICY "Team can delete for good" ON public.deleted_items FOR DELETE TO authenticated
  USING (public.team_can(area, 'full'));

CREATE FUNCTION public.trash_keep() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  points_here uuid[] := '{}';
BEGIN
  IF coalesce(current_setting('mills.batch', true), '') = '' THEN
    PERFORM set_config('mills.batch', gen_random_uuid()::text, true); -- lasts until this change is finished
  END IF;
  IF TG_TABLE_NAME = 'menu_categories' THEN
    SELECT coalesce(array_agg(id), '{}') INTO points_here FROM public.menu_items WHERE category_id = OLD.id;
  ELSIF TG_TABLE_NAME = 'job_listings' THEN
    SELECT coalesce(array_agg(id), '{}') INTO points_here FROM public.job_applications WHERE job_id = OLD.id;
  END IF;
  INSERT INTO public.deleted_items (batch, actor, area, tbl, label, row_data, linked)
    VALUES (current_setting('mills.batch')::uuid, public.team_actor(), TG_ARGV[0], TG_TABLE_NAME,
      coalesce(nullif(left(btrim(to_jsonb(OLD) ->> TG_ARGV[1]), 200), ''), 'No name'), to_jsonb(OLD), points_here);
  RETURN OLD;
END $$;

DO $$ DECLARE r record; BEGIN
  FOR r IN SELECT * FROM (VALUES
    ('reservations','bookings','name'), ('space_reservations','bookings','name'),
    ('menu_items','menu','name'), ('menu_categories','menu','name'),
    ('daily_specials','homepage','title'), ('weekly_pulse','homepage','title'), ('marquee_images','homepage','image_url'),
    ('party_spaces','events','name'), ('party_shows','events','act'),
    ('sports_schedule','sports','match_label'),
    ('contact_messages','messages','name'), ('newsletter_subscribers','messages','email'), ('wifi_guests','messages','email'),
    ('job_listings','careers','title'), ('job_applications','careers','full_name')
  ) AS v(tbl, area, label) LOOP
    EXECUTE format('CREATE TRIGGER trash_keep BEFORE DELETE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.trash_keep(%L, %L)', r.tbl, r.area, r.label);
  END LOOP;
END $$;

-- Deletes as the signed-in person, so the usual rules decide. Gives back what Undo needs.
CREATE FUNCTION public.admin_delete(_table text, _ids uuid[]) RETURNS jsonb
LANGUAGE plpgsql SECURITY INVOKER SET search_path = public, pg_temp AS $$
DECLARE
  n integer;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'trash_keep' AND tgrelid = to_regclass('public.' || quote_ident(_table))) THEN
    RAISE EXCEPTION 'This cannot be deleted here.';
  END IF;
  PERFORM set_config('mills.batch', gen_random_uuid()::text, true);
  EXECUTE format('DELETE FROM public.%I WHERE id = ANY($1)', _table) USING _ids;
  GET DIAGNOSTICS n = ROW_COUNT;
  IF n = 0 THEN RAISE EXCEPTION 'Nothing was deleted. It may be gone already, or your role does not allow it.'; END IF;
  RETURN jsonb_build_object('batch', current_setting('mills.batch'), 'count', n);
END $$;

CREATE FUNCTION public.trash_restore(_batch uuid) RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  t record;
  total integer := 0;
BEGIN
  PERFORM 1 FROM public.deleted_items WHERE batch = _batch FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'This was already brought back or deleted for good.'; END IF;
  IF EXISTS (SELECT 1 FROM public.deleted_items WHERE batch = _batch AND NOT public.team_can(area, 'full')) THEN
    RAISE EXCEPTION 'Your role does not allow this.';
  END IF;
  -- Categories and job listings first, because other rows point at them.
  FOR t IN SELECT d.tbl, count(*) AS n, jsonb_agg(
      CASE -- whatever it belonged to may be gone by now
        WHEN d.tbl = 'menu_items' AND NOT EXISTS (SELECT 1 FROM public.menu_categories c WHERE c.id::text = d.row_data ->> 'category_id') THEN d.row_data - 'category_id'
        WHEN d.tbl = 'job_applications' AND NOT EXISTS (SELECT 1 FROM public.job_listings j WHERE j.id::text = d.row_data ->> 'job_id') THEN d.row_data - 'job_id'
        WHEN d.tbl = 'menu_categories' AND NOT EXISTS (SELECT 1 FROM public.menu_categories c WHERE c.id::text = d.row_data ->> 'parent_id')
          AND NOT EXISTS (SELECT 1 FROM public.deleted_items p WHERE p.batch = _batch AND p.row_data ->> 'id' = d.row_data ->> 'parent_id') THEN d.row_data - 'parent_id'
        ELSE d.row_data END) AS list
    FROM public.deleted_items d WHERE d.batch = _batch
    GROUP BY d.tbl ORDER BY d.tbl IN ('menu_categories', 'job_listings') DESC
  LOOP
    EXECUTE format('INSERT INTO public.%I SELECT * FROM jsonb_populate_recordset(null::public.%I, $1)', t.tbl, t.tbl) USING t.list;
    total := total + t.n;
  END LOOP;
  UPDATE public.menu_items i SET category_id = (d.row_data ->> 'id')::uuid FROM public.deleted_items d
    WHERE d.batch = _batch AND d.tbl = 'menu_categories' AND i.id = ANY(d.linked) AND i.category_id IS NULL;
  UPDATE public.job_applications a SET job_id = (d.row_data ->> 'id')::uuid FROM public.deleted_items d
    WHERE d.batch = _batch AND d.tbl = 'job_listings' AND a.id = ANY(d.linked) AND a.job_id IS NULL;
  DELETE FROM public.deleted_items WHERE batch = _batch;
  RETURN total;
END $$;

-- Asked when the panel opens: really removes what was deleted more than 30 days ago.
CREATE FUNCTION public.trash_purge() RETURNS boolean
LANGUAGE sql SECURITY DEFINER SET search_path = public, pg_temp AS $$
  DELETE FROM public.deleted_items WHERE at < now() - interval '30 days';
  SELECT true;
$$;

-- 4. Drag to reorder ------------------------------------------------------------------------

-- Numbers the given rows 1, 2, 3… in that order, all at once and as the signed-in person.
CREATE FUNCTION public.admin_reorder(_table text, _ids uuid[]) RETURNS void
LANGUAGE plpgsql SECURITY INVOKER SET search_path = public, pg_temp AS $$
DECLARE
  col text := CASE WHEN _table = 'marquee_images' THEN 'display_order' ELSE 'sort_order' END;
  n integer;
BEGIN
  IF _table NOT IN ('menu_items','menu_categories','daily_specials','weekly_pulse','marquee_images','party_spaces','party_shows','sports_schedule') THEN
    RAISE EXCEPTION 'This list cannot be reordered.';
  END IF;
  EXECUTE format('UPDATE public.%I t SET %I = o.n FROM unnest($1) WITH ORDINALITY AS o(id, n) WHERE t.id = o.id', _table, col) USING _ids;
  GET DIAGNOSTICS n = ROW_COUNT;
  IF n = 0 THEN RAISE EXCEPTION 'The order was not saved. Your role may not allow it.'; END IF;
END $$;

-- 5. Who may call what ------------------------------------------------------------------------

REVOKE ALL ON FUNCTION public.team_actor(), public.booking_guard(), public.trash_keep(), public.admin_delete(text, uuid[]),
  public.trash_restore(uuid), public.trash_purge(), public.admin_reorder(text, uuid[]) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_delete(text, uuid[]), public.trash_restore(uuid), public.trash_purge(),
  public.admin_reorder(text, uuid[]) TO authenticated;

NOTIFY pgrst, 'reload schema';
COMMIT;

-- Check: this should show 2, 15 and 4.
SELECT (SELECT count(*) FROM pg_trigger WHERE tgname = 'booking_guard') AS booking_lists,
       (SELECT count(*) FROM pg_trigger WHERE tgname = 'trash_keep') AS lists_with_undo,
       (SELECT count(*) FROM information_schema.columns WHERE table_schema = 'public' AND column_name = 'show_until') AS lists_with_dates;

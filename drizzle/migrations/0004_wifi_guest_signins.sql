CREATE TABLE public.wifi_guests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  first_name text NOT NULL,
  last_name text NOT NULL,
  email text NOT NULL,
  marketing_consent boolean NOT NULL DEFAULT false,
  consent_text text,
  consent_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, DELETE ON public.wifi_guests TO authenticated;
GRANT ALL ON public.wifi_guests TO service_role;
ALTER TABLE public.wifi_guests ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins view wifi guests" ON public.wifi_guests FOR SELECT TO authenticated USING ((select public.has_role((select auth.uid()), 'admin')));
CREATE POLICY "Admins delete wifi guests" ON public.wifi_guests FOR DELETE TO authenticated USING ((select public.has_role((select auth.uid()), 'admin')));
CREATE INDEX wifi_guests_created_at_idx ON public.wifi_guests (created_at DESC);
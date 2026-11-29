ALTER TABLE public.wifi_guests
  ADD COLUMN phone text,
  ADD COLUMN birth_month smallint CHECK (birth_month BETWEEN 1 AND 12),
  ADD COLUMN birth_day smallint CHECK (birth_day BETWEEN 1 AND 31),
  ADD COLUMN sms_consent boolean NOT NULL DEFAULT false,
  ADD COLUMN sms_consent_text text,
  ADD COLUMN sms_consent_at timestamptz;
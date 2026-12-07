-- Required one-time account demographics. These values are private and immutable.
CREATE TABLE public.user_demographics (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  age integer NOT NULL CHECK (age BETWEEN 13 AND 120),
  country varchar(80) NOT NULL CHECK (length(btrim(country)) >= 2),
  gender varchar(10) NOT NULL CHECK (gender IN ('male', 'female')),
  ad_personalization_consent boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.user_demographics ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT ON public.user_demographics TO authenticated;
REVOKE UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER ON public.user_demographics FROM anon, authenticated;
GRANT ALL ON public.user_demographics TO service_role;

CREATE POLICY "Users read own demographics" ON public.user_demographics
  FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "Users submit demographics once" ON public.user_demographics
  FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());

-- Defense in depth: even privileged application paths cannot revise submitted values. Account deletion may still cascade normally.
CREATE OR REPLACE FUNCTION public.prevent_demographics_changes()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  RAISE EXCEPTION 'Account demographic information is immutable';
END $$;
CREATE TRIGGER user_demographics_immutable
  BEFORE UPDATE ON public.user_demographics
  FOR EACH ROW EXECUTE FUNCTION public.prevent_demographics_changes();

-- Preserve details already collected by the older signup flow where the user supplied all fields.
INSERT INTO public.user_demographics (user_id, age, country, gender, ad_personalization_consent)
SELECT
  u.id,
  (u.raw_user_meta_data->>'age')::integer,
  left(btrim(u.raw_user_meta_data->>'country'), 80),
  u.raw_user_meta_data->>'gender',
  coalesce((u.raw_user_meta_data->>'ad_personalization_consent')::boolean, false)
FROM auth.users u
WHERE coalesce(u.raw_user_meta_data->>'age', '') ~ '^[0-9]+$'
  AND (u.raw_user_meta_data->>'age')::integer BETWEEN 13 AND 120
  AND length(btrim(coalesce(u.raw_user_meta_data->>'country', ''))) >= 2
  AND u.raw_user_meta_data->>'gender' IN ('male', 'female')
ON CONFLICT (user_id) DO NOTHING;

-- New email/social accounts that provide the fields in auth metadata are recorded automatically.
CREATE OR REPLACE FUNCTION public.capture_signup_demographics()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  age_value integer;
  country_value text;
  gender_value text;
BEGIN
  IF coalesce(NEW.raw_user_meta_data->>'age', '') !~ '^[0-9]+$' THEN RETURN NEW; END IF;
  age_value := (NEW.raw_user_meta_data->>'age')::integer;
  country_value := left(btrim(coalesce(NEW.raw_user_meta_data->>'country', '')), 80);
  gender_value := NEW.raw_user_meta_data->>'gender';
  IF age_value NOT BETWEEN 13 AND 120 OR length(country_value) < 2 OR gender_value NOT IN ('male', 'female') THEN
    RETURN NEW;
  END IF;
  INSERT INTO public.user_demographics (user_id, age, country, gender, ad_personalization_consent)
  VALUES (NEW.id, age_value, country_value, gender_value,
    coalesce((NEW.raw_user_meta_data->>'ad_personalization_consent')::boolean, false))
  ON CONFLICT (user_id) DO NOTHING;
  RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION public.capture_signup_demographics() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER on_auth_user_created_capture_demographics
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.capture_signup_demographics();

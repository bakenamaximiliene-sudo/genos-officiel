ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS previous_username text,
  ADD COLUMN IF NOT EXISTS is_official boolean NOT NULL DEFAULT false;

CREATE TABLE IF NOT EXISTS public.user_demographics (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  age integer NOT NULL CHECK (age BETWEEN 13 AND 120),
  country varchar(80) NOT NULL CHECK (length(btrim(country)) >= 2),
  gender varchar(10) NOT NULL CHECK (gender IN ('male','female')),
  ad_personalization_consent boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.user_demographics ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT ON public.user_demographics TO authenticated;
REVOKE UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER ON public.user_demographics FROM anon, authenticated;
GRANT ALL ON public.user_demographics TO service_role;
DROP POLICY IF EXISTS "Users read own demographics" ON public.user_demographics;
CREATE POLICY "Users read own demographics" ON public.user_demographics
  FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()));
DROP POLICY IF EXISTS "Users submit demographics once" ON public.user_demographics;
CREATE POLICY "Users submit demographics once" ON public.user_demographics
  FOR INSERT TO authenticated WITH CHECK (user_id = (SELECT auth.uid()));

CREATE OR REPLACE FUNCTION public.prevent_demographics_changes()
RETURNS trigger LANGUAGE plpgsql SET search_path = ''
AS $$ BEGIN RAISE EXCEPTION 'Account demographic information is immutable'; END $$;
REVOKE ALL ON FUNCTION public.prevent_demographics_changes() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS user_demographics_immutable ON public.user_demographics;
CREATE TRIGGER user_demographics_immutable
  BEFORE UPDATE ON public.user_demographics
  FOR EACH ROW EXECUTE FUNCTION public.prevent_demographics_changes();

CREATE OR REPLACE FUNCTION public.handle_genos_new_auth_user()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  local_part text;
  safe_username text;
  display_label text;
  age_value integer;
  country_value text;
  gender_value text;
  consent_value boolean;
BEGIN
  local_part := split_part(coalesce(NEW.email, ''), '@', 1);
  safe_username := left(regexp_replace(lower(local_part), '[^a-z0-9_]', '_', 'g'), 14)
    || '_' || substr(replace(NEW.id::text, '-', ''), 1, 8);
  IF length(safe_username) < 3 THEN
    safe_username := 'user_' || substr(replace(NEW.id::text, '-', ''), 1, 8);
  END IF;
  display_label := left(coalesce(nullif(btrim(NEW.raw_user_meta_data->>'display_name'), ''),
    nullif(btrim(local_part), ''), 'Créateur GENOS'), 60);
  INSERT INTO public.profiles (user_id, username, display_name)
  VALUES (NEW.id, safe_username, display_label)
  ON CONFLICT (user_id) DO NOTHING;
  IF coalesce(NEW.raw_user_meta_data->>'age', '') ~ '^[0-9]+$' THEN
    age_value := (NEW.raw_user_meta_data->>'age')::integer;
    country_value := left(btrim(coalesce(NEW.raw_user_meta_data->>'country', '')), 80);
    gender_value := NEW.raw_user_meta_data->>'gender';
    consent_value := coalesce(NEW.raw_user_meta_data->>'ad_personalization_consent' = 'true', false);
    IF age_value BETWEEN 13 AND 120 AND length(country_value) >= 2
       AND gender_value IN ('male','female') THEN
      INSERT INTO public.user_demographics
        (user_id, age, country, gender, ad_personalization_consent)
      VALUES (NEW.id, age_value, country_value, gender_value, consent_value)
      ON CONFLICT (user_id) DO NOTHING;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.handle_genos_new_auth_user() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS on_auth_user_created_genos_profile ON auth.users;
CREATE TRIGGER on_auth_user_created_genos_profile
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_genos_new_auth_user();

INSERT INTO public.profiles (user_id, username, display_name)
SELECT u.id,
  left(regexp_replace(lower(split_part(coalesce(u.email, ''), '@', 1)), '[^a-z0-9_]', '_', 'g'), 14)
    || '_' || substr(replace(u.id::text, '-', ''), 1, 8),
  left(coalesce(nullif(btrim(u.raw_user_meta_data->>'display_name'), ''),
    nullif(btrim(split_part(coalesce(u.email, ''), '@', 1)), ''), 'Créateur GENOS'), 60)
FROM auth.users u
LEFT JOIN public.profiles p ON p.user_id = u.id
WHERE p.id IS NULL
ON CONFLICT (user_id) DO NOTHING;

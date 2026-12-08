-- PREPARED DATABASE SPECIFICATION — NOT APPLIED.
-- Apply through the GENOS Lovable-managed Supabase workflow after workspace credits are available.
-- Do not expose these tables or demographic fields through public profile queries.

-- GENOS: private audience data, advertiser campaigns and Movie Box boosts.
-- Demographic data is private and never added to the public profiles table.
CREATE TABLE public.profile_ad_demographics (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  age smallint NOT NULL CHECK (age BETWEEN 13 AND 120),
  country text NOT NULL CHECK (length(btrim(country)) BETWEEN 2 AND 80),
  gender text NOT NULL CHECK (gender IN ('male','female')),
  updated_at timestamptz NOT NULL DEFAULT now(),
  consented_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.profile_ad_demographics ENABLE ROW LEVEL SECURITY;
GRANT SELECT, DELETE ON public.profile_ad_demographics TO authenticated;
GRANT ALL ON public.profile_ad_demographics TO service_role;
CREATE POLICY "Users read own ad demographics" ON public.profile_ad_demographics
  FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "Users delete own ad demographics" ON public.profile_ad_demographics
  FOR DELETE TO authenticated USING (user_id = auth.uid());

-- Capture signup answers in a private table even when email confirmation is enabled.
CREATE OR REPLACE FUNCTION public.capture_signup_ad_demographics()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, auth AS $$
DECLARE
  signup_age integer;
  signup_country text;
  signup_gender text;
BEGIN
  signup_age := NULLIF(NEW.raw_user_meta_data->>'age', '')::integer;
  signup_country := NULLIF(btrim(NEW.raw_user_meta_data->>'country'), '');
  signup_gender := NULLIF(NEW.raw_user_meta_data->>'gender', '');
  IF NEW.raw_user_meta_data->>'ad_personalization_consent' = 'true'
     AND signup_age BETWEEN 13 AND 120
     AND signup_country IS NOT NULL
     AND signup_gender IN ('male','female') THEN
    INSERT INTO public.profile_ad_demographics(user_id, age, country, gender)
    VALUES (NEW.id, signup_age, signup_country, signup_gender)
    ON CONFLICT (user_id) DO UPDATE SET age = EXCLUDED.age,
      country = EXCLUDED.country, gender = EXCLUDED.gender, updated_at = now();
  END IF;
  RETURN NEW;
EXCEPTION WHEN invalid_text_representation OR numeric_value_out_of_range THEN
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS auth_user_capture_ad_demographics ON auth.users;
CREATE TRIGGER auth_user_capture_ad_demographics
  AFTER INSERT OR UPDATE OF raw_user_meta_data ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.capture_signup_ad_demographics();
REVOKE ALL ON FUNCTION public.capture_signup_ad_demographics() FROM PUBLIC, anon, authenticated;

CREATE TABLE public.ad_campaigns (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name varchar(100) NOT NULL,
  destination_url text NOT NULL,
  call_to_action varchar(32) NOT NULL DEFAULT 'En savoir plus',
  target_age_min smallint,
  target_age_max smallint,
  target_countries text[] NOT NULL DEFAULT '{}',
  target_gender text CHECK (target_gender IN ('all','male','female')),
  target_person_type varchar(100),
  currency varchar(8) NOT NULL CHECK (currency IN ('USD','XAF')),
  price_per_1000 numeric(12,2) NOT NULL CHECK (price_per_1000 > 0),
  budget numeric(12,2) NOT NULL CHECK (budget > 0),
  estimated_impressions integer NOT NULL CHECK (estimated_impressions > 0),
  status varchar(24) NOT NULL DEFAULT 'pending_payment'
    CHECK (status IN ('draft','pending_payment','active','paused','rejected','completed')),
  payment_provider varchar(40),
  payment_reference text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (target_age_min IS NULL OR target_age_min BETWEEN 13 AND 120),
  CHECK (target_age_max IS NULL OR target_age_max BETWEEN 13 AND 120),
  CHECK (target_age_min IS NULL OR target_age_max IS NULL OR target_age_min <= target_age_max)
);
CREATE INDEX ad_campaigns_owner_created_idx ON public.ad_campaigns(owner_user_id, created_at DESC);
GRANT ALL ON public.ad_campaigns TO service_role;
ALTER TABLE public.ad_campaigns ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE ON public.ad_campaigns TO authenticated;
CREATE POLICY "Advertisers read own campaigns" ON public.ad_campaigns
  FOR SELECT TO authenticated USING (owner_user_id = auth.uid());
CREATE POLICY "Advertisers create pending campaigns" ON public.ad_campaigns
  FOR INSERT TO authenticated WITH CHECK (
    owner_user_id = auth.uid() AND status IN ('draft','pending_payment')
    AND payment_provider IS NULL AND payment_reference IS NULL
  );
CREATE POLICY "Advertisers update own campaigns" ON public.ad_campaigns
  FOR UPDATE TO authenticated USING (owner_user_id = auth.uid())
  WITH CHECK (owner_user_id = auth.uid());

CREATE TABLE public.movie_box_boosts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  content_id integer NOT NULL REFERENCES public.published_contents(id) ON DELETE CASCADE,
  duration_days smallint NOT NULL CHECK (duration_days BETWEEN 2 AND 38),
  currency varchar(8) NOT NULL CHECK (currency IN ('USD','XAF')),
  amount numeric(12,2) NOT NULL CHECK (amount > 0 OR (amount = 0 AND payment_provider = 'genos_official_test' AND status = 'active')),
  status varchar(24) NOT NULL DEFAULT 'pending_payment'
    CHECK (status IN ('pending_payment','active','paused','expired','rejected')),
  payment_provider varchar(40),
  payment_reference text,
  starts_at timestamptz,
  ends_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX movie_box_boosts_content_status_idx ON public.movie_box_boosts(content_id, status, ends_at DESC);
CREATE INDEX movie_box_boosts_owner_idx ON public.movie_box_boosts(owner_user_id, created_at DESC);
GRANT ALL ON public.movie_box_boosts TO service_role;
ALTER TABLE public.movie_box_boosts ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE ON public.movie_box_boosts TO authenticated;
CREATE POLICY "Creators read own boosts" ON public.movie_box_boosts
  FOR SELECT TO authenticated USING (owner_user_id = auth.uid());
ALTER TABLE public.movie_box_boosts ADD COLUMN episode_id integer REFERENCES public.episodes(id) ON DELETE CASCADE;
CREATE POLICY "Creators create pending boosts" ON public.movie_box_boosts
  FOR INSERT TO authenticated WITH CHECK (
    owner_user_id = auth.uid() AND status = 'pending_payment'
    AND payment_provider IS NULL AND payment_reference IS NULL
    AND EXISTS (SELECT 1 FROM public.published_contents c
      WHERE c.id = content_id AND c.creator_profile_id = public.my_profile_id()
        AND c.status = 'published' AND c.rights_confirmed = true AND c.project_id IS NOT NULL)
    AND (episode_id IS NULL OR EXISTS (SELECT 1 FROM public.episodes e
      WHERE e.id = episode_id AND e.content_id = content_id))
  );
CREATE POLICY "Creators update own boosts" ON public.movie_box_boosts
  FOR UPDATE TO authenticated USING (owner_user_id = auth.uid())
  WITH CHECK (owner_user_id = auth.uid());

-- The browser cannot activate a campaign or boost by changing its status.
CREATE OR REPLACE FUNCTION public.protect_paid_promotion_status()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF TG_OP = 'UPDATE' AND COALESCE(auth.role(), 'anon') <> 'service_role' THEN
    IF NEW.status IS DISTINCT FROM OLD.status
       OR NEW.payment_provider IS DISTINCT FROM OLD.payment_provider
       OR NEW.payment_reference IS DISTINCT FROM OLD.payment_reference
       OR NEW.starts_at IS DISTINCT FROM OLD.starts_at
       OR NEW.ends_at IS DISTINCT FROM OLD.ends_at THEN
      RAISE EXCEPTION 'Promotion status and payment fields are server-managed';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER ad_campaigns_protect_payment BEFORE UPDATE ON public.ad_campaigns
  FOR EACH ROW EXECUTE FUNCTION public.protect_paid_promotion_status();
CREATE TRIGGER movie_box_boosts_protect_payment BEFORE UPDATE ON public.movie_box_boosts
  FOR EACH ROW EXECUTE FUNCTION public.protect_paid_promotion_status();
REVOKE ALL ON FUNCTION public.protect_paid_promotion_status() FROM PUBLIC, anon, authenticated;


-- Ad creative and delivery counters.
ALTER TABLE public.ad_campaigns
  ADD COLUMN creative_description text NOT NULL DEFAULT '',
  ADD COLUMN impressions_count bigint NOT NULL DEFAULT 0 CHECK (impressions_count >= 0),
  ADD COLUMN clicks_count bigint NOT NULL DEFAULT 0 CHECK (clicks_count >= 0);

CREATE TABLE public.ad_campaign_impressions (
  id bigserial PRIMARY KEY,
  campaign_id uuid NOT NULL REFERENCES public.ad_campaigns(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  impression_day date NOT NULL DEFAULT current_date,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (campaign_id, user_id, impression_day)
);
ALTER TABLE public.ad_campaign_impressions ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.ad_campaign_impressions TO authenticated;
GRANT ALL ON public.ad_campaign_impressions TO service_role;
GRANT USAGE, SELECT ON SEQUENCE public.ad_campaign_impressions_id_seq TO service_role;
CREATE POLICY "Users read own ad impressions" ON public.ad_campaign_impressions
  FOR SELECT TO authenticated USING (user_id = auth.uid());

CREATE OR REPLACE FUNCTION public.match_genos_ad_campaigns(p_limit integer DEFAULT 2)
RETURNS TABLE(id uuid, name text, creative_description text, destination_url text, call_to_action text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT c.id, c.name::text, c.creative_description, c.destination_url, c.call_to_action
  FROM public.ad_campaigns c
  LEFT JOIN public.profile_ad_demographics d ON d.user_id = auth.uid()
  WHERE c.status = 'active'
    AND c.impressions_count < c.estimated_impressions
    AND (c.target_age_min IS NULL OR d.age >= c.target_age_min)
    AND (c.target_age_max IS NULL OR d.age <= c.target_age_max)
    AND (cardinality(c.target_countries) = 0 OR EXISTS (SELECT 1 FROM unnest(c.target_countries) country_name WHERE lower(btrim(country_name)) = lower(btrim(d.country))))
    AND (c.target_gender IS NULL OR c.target_gender = 'all' OR d.gender = c.target_gender)
  ORDER BY c.created_at ASC
  LIMIT LEAST(GREATEST(COALESCE(p_limit, 2), 1), 10);
$$;
GRANT EXECUTE ON FUNCTION public.match_genos_ad_campaigns(integer) TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.record_genos_ad_impression(p_campaign_id uuid)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE inserted_count integer;
BEGIN
  IF auth.uid() IS NULL THEN RETURN false; END IF;
  INSERT INTO public.ad_campaign_impressions(campaign_id, user_id)
  SELECT c.id, auth.uid()
  FROM public.ad_campaigns c
  LEFT JOIN public.profile_ad_demographics d ON d.user_id = auth.uid()
  WHERE c.id = p_campaign_id AND c.status = 'active'
    AND c.impressions_count < c.estimated_impressions
    AND (c.target_age_min IS NULL OR d.age >= c.target_age_min)
    AND (c.target_age_max IS NULL OR d.age <= c.target_age_max)
    AND (cardinality(c.target_countries) = 0 OR d.country = ANY(c.target_countries))
    AND (c.target_gender IS NULL OR c.target_gender = 'all' OR d.gender = c.target_gender)
  ON CONFLICT (campaign_id, user_id, impression_day) DO NOTHING;
  GET DIAGNOSTICS inserted_count = ROW_COUNT;
  IF inserted_count > 0 THEN
    UPDATE public.ad_campaigns SET impressions_count = impressions_count + 1, updated_at = now()
    WHERE id = p_campaign_id;
  END IF;
  RETURN inserted_count > 0;
END;
$$;
GRANT EXECUTE ON FUNCTION public.record_genos_ad_impression(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.list_sponsored_moviebox(p_limit integer DEFAULT 6)
RETURNS TABLE(
  id integer, slug text, title text, synopsis text, content_type text, genre text,
  poster_url text, image_url text, playback_url text, published_at timestamptz,
  views_count bigint, creator_id integer, creator_username text, creator_name text,
  creator_avatar text, creator_verified boolean, boost_ends_at timestamptz
)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT c.id, c.slug::text, c.title::text, c.synopsis, c.content_type, c.genre,
    c.poster_path, c.image_url, c.playback_url, c.published_at,
    c.views_count::bigint, p.id, p.username::text, p.display_name::text,
    p.avatar_url, p.is_verified, b.ends_at
  FROM public.movie_box_boosts b
  JOIN public.published_contents c ON c.id = b.content_id
  JOIN public.profiles p ON p.id = c.creator_profile_id
  WHERE b.status = 'active' AND b.starts_at <= now() AND b.ends_at > now()
    AND c.status = 'published' AND c.rights_confirmed = true AND c.project_id IS NOT NULL
    AND p.status = 'active'
  ORDER BY b.created_at DESC
  LIMIT LEAST(GREATEST(COALESCE(p_limit, 6), 1), 20);
$$;
GRANT EXECUTE ON FUNCTION public.list_sponsored_moviebox(integer) TO anon, authenticated;


CREATE OR REPLACE FUNCTION public.record_genos_ad_click(p_campaign_id uuid)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE changed_count integer;
BEGIN
  UPDATE public.ad_campaigns c SET clicks_count = clicks_count + 1, updated_at = now()
  FROM (SELECT auth.uid() AS user_id) viewer LEFT JOIN public.profile_ad_demographics d ON d.user_id = viewer.user_id
  WHERE c.id = p_campaign_id AND c.status = 'active'
    AND c.impressions_count < c.estimated_impressions
    AND (c.target_age_min IS NULL OR d.age >= c.target_age_min)
    AND (c.target_age_max IS NULL OR d.age <= c.target_age_max)
    AND (cardinality(c.target_countries) = 0 OR d.country = ANY(c.target_countries))
    AND (c.target_gender IS NULL OR c.target_gender = 'all' OR d.gender = c.target_gender);
  GET DIAGNOSTICS changed_count = ROW_COUNT;
  RETURN changed_count > 0;
END;
$$;
GRANT EXECUTE ON FUNCTION public.record_genos_ad_click(uuid) TO authenticated;

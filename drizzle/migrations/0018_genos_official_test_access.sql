-- Free internal testing access for the protected GENOS Official account.
CREATE OR REPLACE FUNCTION public.reserve_ai_quota(p_user uuid)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE n integer;
BEGIN
  IF EXISTS (
    SELECT 1 FROM public.profiles
    WHERE user_id = p_user AND is_official = true AND status = 'active'
  ) THEN
    RETURN true;
  END IF;
  INSERT INTO public.ai_quotas(user_id, day, used)
  VALUES (p_user, (now() AT TIME ZONE 'UTC')::date, 1)
  ON CONFLICT (user_id, day)
  DO UPDATE SET used = ai_quotas.used + 1
  WHERE ai_quotas.used < ai_quotas.daily_limit
  RETURNING used INTO n;
  RETURN n IS NOT NULL;
END;
$$;
REVOKE ALL ON FUNCTION public.reserve_ai_quota(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.reserve_ai_quota(uuid) TO service_role;

-- Keep the published Boost duration selector (2–38 days) consistent with its database constraint.
ALTER TABLE public.movie_box_boosts DROP CONSTRAINT IF EXISTS movie_box_boosts_duration_days_check;
ALTER TABLE public.movie_box_boosts ADD CONSTRAINT movie_box_boosts_duration_days_check
  CHECK (duration_days BETWEEN 2 AND 38);

-- Zero-value boosts are accepted only for server-created official test records.
ALTER TABLE public.movie_box_boosts DROP CONSTRAINT IF EXISTS movie_box_boosts_amount_check;
ALTER TABLE public.movie_box_boosts ADD CONSTRAINT movie_box_boosts_amount_check
  CHECK (amount > 0 OR (amount = 0 AND payment_provider = 'genos_official_test' AND status = 'active'));

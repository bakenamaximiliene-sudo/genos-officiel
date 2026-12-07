CREATE TABLE public.anime_vote_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  month_key date NOT NULL UNIQUE,
  title text NOT NULL DEFAULT 'Vote Anime du Mois',
  left_name text NOT NULL,
  left_image_url text,
  left_tagline text,
  right_name text NOT NULL,
  right_image_url text,
  right_tagline text,
  starts_at timestamptz NOT NULL,
  ends_at timestamptz NOT NULL,
  results_at timestamptz NOT NULL,
  created_by uuid REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (month_key = date_trunc('month', month_key)::date),
  CHECK (ends_at > starts_at),
  CHECK (results_at >= ends_at)
);

CREATE TABLE public.anime_vote_ballots (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id uuid NOT NULL REFERENCES public.anime_vote_events(id) ON DELETE CASCADE,
  option_key text NOT NULL CHECK (option_key IN ('left','right')),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX anime_vote_ballots_event_option_idx ON public.anime_vote_ballots(event_id, option_key);
CREATE INDEX anime_vote_ballots_user_event_idx ON public.anime_vote_ballots(user_id, event_id);

ALTER TABLE public.anime_vote_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.anime_vote_ballots ENABLE ROW LEVEL SECURITY;

GRANT SELECT ON public.anime_vote_events TO anon, authenticated;
GRANT SELECT ON public.anime_vote_ballots TO authenticated;

CREATE POLICY "Published monthly anime votes are public"
ON public.anime_vote_events FOR SELECT TO anon, authenticated USING (true);

CREATE POLICY "Users can read only their own anime ballots"
ON public.anime_vote_ballots FOR SELECT TO authenticated USING (user_id = auth.uid());

CREATE OR REPLACE FUNCTION public.get_current_anime_vote()
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  e public.anime_vote_events%ROWTYPE;
  total_votes integer;
  left_votes integer;
  right_votes integer;
  my_votes integer := 0;
BEGIN
  SELECT * INTO e
  FROM public.anime_vote_events
  WHERE month_key = date_trunc('month', now())::date
  ORDER BY created_at DESC
  LIMIT 1;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('event', null);
  END IF;

  SELECT count(*) INTO total_votes FROM public.anime_vote_ballots WHERE event_id = e.id;
  SELECT count(*) INTO left_votes FROM public.anime_vote_ballots WHERE event_id = e.id AND option_key = 'left';
  SELECT count(*) INTO right_votes FROM public.anime_vote_ballots WHERE event_id = e.id AND option_key = 'right';

  IF auth.uid() IS NOT NULL THEN
    SELECT count(*) INTO my_votes FROM public.anime_vote_ballots WHERE event_id = e.id AND user_id = auth.uid();
  END IF;

  RETURN jsonb_build_object(
    'event', jsonb_build_object(
      'id', e.id, 'monthKey', e.month_key, 'title', e.title,
      'leftName', e.left_name, 'leftImageUrl', e.left_image_url, 'leftTagline', e.left_tagline,
      'rightName', e.right_name, 'rightImageUrl', e.right_image_url, 'rightTagline', e.right_tagline,
      'startsAt', e.starts_at, 'endsAt', e.ends_at, 'resultsAt', e.results_at
    ),
    'totalVotes', total_votes,
    'leftVotes', left_votes,
    'rightVotes', right_votes,
    'myVotes', my_votes,
    'remainingVotes', greatest(0, 11 - my_votes),
    'status', CASE WHEN now() < e.starts_at THEN 'upcoming' WHEN now() <= e.ends_at THEN 'open' ELSE 'closed' END
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.cast_monthly_anime_vote(p_option_key text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  e public.anime_vote_events%ROWTYPE;
  used_votes integer;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Connectez-vous pour voter.'; END IF;
  IF p_option_key NOT IN ('left','right') THEN RAISE EXCEPTION 'Choix invalide.'; END IF;

  PERFORM pg_advisory_xact_lock(hashtext(auth.uid()::text), 20261207);
  SELECT * INTO e FROM public.anime_vote_events
  WHERE month_key = date_trunc('month', now())::date LIMIT 1;
  IF NOT FOUND THEN RAISE EXCEPTION 'Le vote du mois n’est pas encore disponible.'; END IF;
  IF now() < e.starts_at OR now() > e.ends_at THEN RAISE EXCEPTION 'La période de vote est terminée ou n’a pas commencé.'; END IF;

  SELECT count(*) INTO used_votes FROM public.anime_vote_ballots WHERE event_id = e.id AND user_id = auth.uid();
  IF used_votes >= 11 THEN RAISE EXCEPTION 'Vous avez utilisé vos 11 votes pour ce mois.'; END IF;

  INSERT INTO public.anime_vote_ballots(event_id, option_key, user_id)
  VALUES (e.id, p_option_key, auth.uid());

  RETURN public.get_current_anime_vote();
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_set_monthly_anime_vote(
  p_month_key date,
  p_left_name text,
  p_left_image_url text,
  p_left_tagline text,
  p_right_name text,
  p_right_image_url text,
  p_right_tagline text,
  p_starts_at timestamptz,
  p_ends_at timestamptz,
  p_results_at timestamptz
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  event_id uuid;
BEGIN
  IF auth.uid() IS NULL OR (
    NOT public.has_role(auth.uid(), 'admin'::public.app_role)
    AND NOT EXISTS (
      SELECT 1 FROM public.profiles
      WHERE user_id = auth.uid() AND username = 'genos'
        AND is_official = true AND is_verified = true AND status = 'active'
    )
  ) THEN
    RAISE EXCEPTION 'Accès administrateur refusé.';
  END IF;

  IF p_month_key <> date_trunc('month', p_month_key)::date
    OR length(trim(p_left_name)) = 0 OR length(trim(p_right_name)) = 0
    OR p_ends_at <= p_starts_at OR p_results_at < p_ends_at THEN
    RAISE EXCEPTION 'Configuration du vote invalide.';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.anime_vote_ballots b
    JOIN public.anime_vote_events v ON v.id = b.event_id
    WHERE v.month_key = p_month_key
  ) THEN
    RAISE EXCEPTION 'Ce duel ne peut plus être modifié après le premier vote.';
  END IF;

  INSERT INTO public.anime_vote_events(
    month_key, left_name, left_image_url, left_tagline,
    right_name, right_image_url, right_tagline, starts_at, ends_at, results_at, created_by
  ) VALUES (
    p_month_key, trim(p_left_name), nullif(trim(p_left_image_url), ''), nullif(trim(p_left_tagline), ''),
    trim(p_right_name), nullif(trim(p_right_image_url), ''), nullif(trim(p_right_tagline), ''),
    p_starts_at, p_ends_at, p_results_at, auth.uid()
  )
  ON CONFLICT (month_key) DO UPDATE SET
    left_name = EXCLUDED.left_name, left_image_url = EXCLUDED.left_image_url, left_tagline = EXCLUDED.left_tagline,
    right_name = EXCLUDED.right_name, right_image_url = EXCLUDED.right_image_url, right_tagline = EXCLUDED.right_tagline,
    starts_at = EXCLUDED.starts_at, ends_at = EXCLUDED.ends_at, results_at = EXCLUDED.results_at
  RETURNING id INTO event_id;

  RETURN event_id;
END;
$$;

REVOKE ALL ON FUNCTION public.get_current_anime_vote() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.cast_monthly_anime_vote(text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.admin_set_monthly_anime_vote(date,text,text,text,text,text,text,timestamptz,timestamptz,timestamptz) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_current_anime_vote() TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.cast_monthly_anime_vote(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_set_monthly_anime_vote(date,text,text,text,text,text,text,timestamptz,timestamptz,timestamptz) TO authenticated;

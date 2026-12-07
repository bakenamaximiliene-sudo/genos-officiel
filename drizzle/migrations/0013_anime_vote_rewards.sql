-- Monthly anime vote: personal result, one-time celebration and 20 surprise rewards.
CREATE TABLE public.anime_vote_reward_draws (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id uuid NOT NULL UNIQUE REFERENCES public.anime_vote_events(id) ON DELETE CASCADE,
  drawn_at timestamptz NOT NULL DEFAULT now(),
  winners_count integer NOT NULL DEFAULT 0 CHECK (winners_count BETWEEN 0 AND 20)
);
CREATE TABLE public.anime_vote_reward_awards (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  draw_id uuid NOT NULL REFERENCES public.anime_vote_reward_draws(id) ON DELETE CASCADE,
  event_id uuid NOT NULL REFERENCES public.anime_vote_events(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  reward_type text NOT NULL CHECK (reward_type IN ('vote_blue_badge_7d','vote_black_badge_7d','premium_week_7d','boost_3_publications')),
  starts_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz,
  redeemed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(event_id,user_id)
);
CREATE INDEX anime_vote_reward_awards_user_idx ON public.anime_vote_reward_awards(user_id,created_at DESC);
ALTER TABLE public.anime_vote_reward_draws ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.anime_vote_reward_awards ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.anime_vote_reward_awards TO authenticated;
CREATE POLICY "Users can view their own anime vote rewards"
ON public.anime_vote_reward_awards FOR SELECT TO authenticated USING (user_id = auth.uid());

CREATE OR REPLACE FUNCTION public.get_my_anime_vote_outcome()
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE e public.anime_vote_events%ROWTYPE; my_choice text; winner text; winner_name text; my_votes integer:=0;
BEGIN
  IF auth.uid() IS NULL THEN RETURN jsonb_build_object('available',false); END IF;
  SELECT * INTO e FROM public.anime_vote_events
  WHERE month_key=date_trunc('month',now())::date ORDER BY created_at DESC LIMIT 1;
  IF NOT FOUND OR now() < e.results_at THEN RETURN jsonb_build_object('available',false); END IF;
  SELECT count(*), (array_agg(option_key ORDER BY created_at DESC))[1]
    INTO my_votes,my_choice FROM public.anime_vote_ballots WHERE event_id=e.id AND user_id=auth.uid();
  SELECT CASE WHEN count(*) FILTER(WHERE option_key='left') > count(*) FILTER(WHERE option_key='right') THEN 'left'
              WHEN count(*) FILTER(WHERE option_key='right') > count(*) FILTER(WHERE option_key='left') THEN 'right'
              ELSE 'tie' END
    INTO winner FROM public.anime_vote_ballots WHERE event_id=e.id;
  winner_name:=CASE winner WHEN 'left' THEN e.left_name WHEN 'right' THEN e.right_name ELSE NULL END;
  RETURN jsonb_build_object('available',true,'eventId',e.id,'myChoice',my_choice,'winner',winner,
    'winnerName',winner_name,'myVotes',my_votes,'myAnimeWon',(my_choice IS NOT NULL AND my_choice=winner));
END; $$;

CREATE OR REPLACE FUNCTION public.admin_draw_anime_vote_rewards(p_event_id uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE draw_id uuid; awarded integer:=0;
BEGIN
  IF auth.uid() IS NULL OR NOT (
    public.has_role(auth.uid(),'admin'::public.app_role)
    OR EXISTS(SELECT 1 FROM public.profiles WHERE user_id=auth.uid() AND username='genos'
      AND is_official=true AND is_verified=true AND status='active')
  ) THEN RAISE EXCEPTION 'Accès administrateur refusé.'; END IF;
  IF NOT EXISTS(SELECT 1 FROM public.anime_vote_events WHERE id=p_event_id AND results_at<=now()) THEN
    RAISE EXCEPTION 'Les résultats de ce duel ne sont pas encore publiés.';
  END IF;
  INSERT INTO public.anime_vote_reward_draws(event_id) VALUES(p_event_id)
  ON CONFLICT(event_id) DO NOTHING RETURNING id INTO draw_id;
  IF draw_id IS NULL THEN RAISE EXCEPTION 'Le tirage de ce duel a déjà été effectué.'; END IF;

  WITH eligible AS (
    SELECT user_id FROM public.anime_vote_ballots
    WHERE event_id=p_event_id GROUP BY user_id HAVING count(*)>11
    ORDER BY random() LIMIT 20
  ), randomized AS (
    SELECT user_id, (floor(random()*4)::int) AS prize FROM eligible
  ), inserted AS (
    INSERT INTO public.anime_vote_reward_awards(draw_id,event_id,user_id,reward_type,expires_at)
    SELECT draw_id,p_event_id,user_id,
      CASE prize WHEN 0 THEN 'vote_blue_badge_7d' WHEN 1 THEN 'vote_black_badge_7d'
        WHEN 2 THEN 'premium_week_7d' ELSE 'boost_3_publications' END,
      CASE WHEN prize IN (0,1,2) THEN now()+interval '7 days' ELSE NULL END
    FROM randomized RETURNING 1
  ) SELECT count(*) INTO awarded FROM inserted;
  UPDATE public.anime_vote_reward_draws SET winners_count=awarded WHERE id=draw_id;
  RETURN jsonb_build_object('drawId',draw_id,'winnersCount',awarded);
END; $$;

REVOKE ALL ON FUNCTION public.get_my_anime_vote_outcome() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.admin_draw_anime_vote_rewards(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_my_anime_vote_outcome() TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_draw_anime_vote_rewards(uuid) TO authenticated;

-- GENOS Studio schema restoration.
-- Keep this migration aligned with the live Supabase migration restore_genos_studio_schema.
ALTER TABLE public.projects
  ADD COLUMN IF NOT EXISTS style text,
  ADD COLUMN IF NOT EXISTS genres text[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS publication_title text,
  ADD COLUMN IF NOT EXISTS intro_lyrics text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS outro_lyrics text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS intro_audio_url text,
  ADD COLUMN IF NOT EXISTS outro_audio_url text,
  ADD COLUMN IF NOT EXISTS target_duration integer NOT NULL DEFAULT 60,
  ADD COLUMN IF NOT EXISTS episode_number integer NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS montage_order uuid[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS music_style text NOT NULL DEFAULT 'Cinématique',
  ADD COLUMN IF NOT EXISTS music_description text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS steps_saved boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS intro_video_url text,
  ADD COLUMN IF NOT EXISTS outro_video_url text,
  ADD COLUMN IF NOT EXISTS final_video_url text,
  ADD COLUMN IF NOT EXISTS pipeline_stage text NOT NULL DEFAULT 'idle';

ALTER TABLE public.published_contents ADD COLUMN IF NOT EXISTS season_number integer;

CREATE TABLE IF NOT EXISTS public.video_jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  project_id uuid REFERENCES public.projects(id) ON DELETE CASCADE,
  scene_id uuid REFERENCES public.scenes(id) ON DELETE SET NULL,
  gateway_id text, run_id text, prompt text NOT NULL,
  duration integer NOT NULL DEFAULT 8, aspect_ratio text NOT NULL DEFAULT '16:9',
  status text NOT NULL DEFAULT 'queued', progress integer NOT NULL DEFAULT 0,
  output_url text, error text,
  model text NOT NULL DEFAULT 'google/gemini-omni-1.1-flash',
  purpose text NOT NULL DEFAULT 'scene', episode_number integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT video_jobs_status_check CHECK (status IN ('queued','creating','in_progress','completed','failed','paused')),
  CONSTRAINT video_jobs_purpose_check CHECK (purpose IN ('scene','intro','outro')),
  CONSTRAINT video_jobs_progress_check CHECK (progress BETWEEN 0 AND 100),
  CONSTRAINT video_jobs_duration_check CHECK (duration > 0)
);
CREATE INDEX IF NOT EXISTS video_jobs_project_created_idx ON public.video_jobs(project_id, created_at DESC);
CREATE UNIQUE INDEX IF NOT EXISTS video_jobs_one_active_user ON public.video_jobs(user_id)
  WHERE status IN ('creating','queued','in_progress');
ALTER TABLE public.video_jobs ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.video_jobs TO authenticated;
GRANT ALL ON public.video_jobs TO service_role;
DROP POLICY IF EXISTS "Owners read video jobs" ON public.video_jobs;
CREATE POLICY "Owners read video jobs" ON public.video_jobs FOR SELECT TO authenticated USING (user_id = auth.uid());

CREATE OR REPLACE FUNCTION public.claim_video_job(p_id uuid) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  PERFORM pg_advisory_xact_lock(901824);
  IF EXISTS (SELECT 1 FROM public.video_jobs WHERE status IN ('creating','in_progress')) THEN RETURN false; END IF;
  UPDATE public.video_jobs SET status='creating', updated_at=now() WHERE id=p_id AND status='queued';
  RETURN FOUND;
END; $$;
REVOKE ALL ON FUNCTION public.claim_video_job(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_video_job(uuid) TO service_role;

CREATE OR REPLACE FUNCTION public.reserve_ai_quota(p_user uuid) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE n integer;
BEGIN
  INSERT INTO public.ai_quotas(user_id, day, used)
  VALUES (p_user, (now() AT TIME ZONE 'UTC')::date, 1)
  ON CONFLICT (user_id, day)
  DO UPDATE SET used = public.ai_quotas.used + 1
    WHERE public.ai_quotas.used < public.ai_quotas.daily_limit
  RETURNING used INTO n;
  RETURN n IS NOT NULL;
END; $$;
REVOKE ALL ON FUNCTION public.reserve_ai_quota(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.reserve_ai_quota(uuid) TO service_role;

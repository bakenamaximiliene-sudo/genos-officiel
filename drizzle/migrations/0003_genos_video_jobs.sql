CREATE TABLE public.video_jobs (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL, project_id uuid REFERENCES public.projects(id) ON DELETE CASCADE, scene_id uuid REFERENCES public.scenes(id) ON DELETE SET NULL, gateway_id text, run_id text, prompt text NOT NULL, duration integer NOT NULL DEFAULT 8, aspect_ratio text NOT NULL DEFAULT '16:9', status text NOT NULL DEFAULT 'creating', progress integer NOT NULL DEFAULT 0, output_url text, error text, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT ON public.video_jobs TO authenticated;
GRANT ALL ON public.video_jobs TO service_role;
ALTER TABLE public.video_jobs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owners read video jobs" ON public.video_jobs FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE UNIQUE INDEX video_jobs_one_active_user ON public.video_jobs(user_id) WHERE status IN ('creating','queued','in_progress');
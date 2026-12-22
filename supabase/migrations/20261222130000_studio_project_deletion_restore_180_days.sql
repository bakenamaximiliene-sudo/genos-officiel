-- Soft-delete GENOS Studio projects and retain their Movie Box publication for 180 days.
ALTER TABLE public.projects ADD COLUMN IF NOT EXISTS deleted_at timestamptz;
ALTER TABLE public.published_contents
  ADD COLUMN IF NOT EXISTS creator_deleted_at timestamptz,
  ADD COLUMN IF NOT EXISTS expires_at timestamptz;

CREATE INDEX IF NOT EXISTS projects_owner_deleted_idx ON public.projects(user_id, deleted_at);
CREATE INDEX IF NOT EXISTS published_contents_expiry_idx ON public.published_contents(expires_at)
  WHERE expires_at IS NOT NULL;

CREATE TABLE IF NOT EXISTS public.studio_project_restore_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  reason text NOT NULL CHECK (char_length(trim(reason)) BETWEEN 10 AND 2000),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected')),
  admin_user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  admin_note text,
  created_at timestamptz NOT NULL DEFAULT now(),
  reviewed_at timestamptz
);
CREATE INDEX IF NOT EXISTS studio_restore_requests_status_idx
  ON public.studio_project_restore_requests(status, created_at DESC);
CREATE INDEX IF NOT EXISTS studio_restore_requests_owner_idx
  ON public.studio_project_restore_requests(user_id, created_at DESC);
ALTER TABLE public.studio_project_restore_requests ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT ON public.studio_project_restore_requests TO authenticated;
GRANT ALL ON public.studio_project_restore_requests TO service_role;
DROP POLICY IF EXISTS "Owners read their restore requests" ON public.studio_project_restore_requests;
CREATE POLICY "Owners read their restore requests" ON public.studio_project_restore_requests
  FOR SELECT TO authenticated USING (user_id = auth.uid());
DROP POLICY IF EXISTS "Owners request restore for deleted projects" ON public.studio_project_restore_requests;
CREATE POLICY "Owners request restore for deleted projects" ON public.studio_project_restore_requests
  FOR INSERT TO authenticated WITH CHECK (
    user_id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.projects p
      WHERE p.id = project_id AND p.user_id = auth.uid()
        AND p.deleted_at IS NOT NULL
        AND p.deleted_at > now() - interval '180 days'
    )
  );

-- Expire published items at the end of their 180-day retention window.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron') THEN
    PERFORM cron.schedule(
      'genos-expire-deleted-studio-publications',
      '*/10 * * * *',
      $job$UPDATE public.published_contents
        SET status = 'expired'
        WHERE expires_at IS NOT NULL AND expires_at <= now() AND status = 'published';$job$
    );
  END IF;
EXCEPTION WHEN OTHERS THEN
  RAISE NOTICE 'GENOS expiry cron was not scheduled; expiry is still enforced by the publication expiry timestamp and application filters.';
END $$;

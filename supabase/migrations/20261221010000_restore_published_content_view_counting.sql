ALTER TABLE public.published_contents
  ADD COLUMN IF NOT EXISTS views_count bigint NOT NULL DEFAULT 0;

CREATE OR REPLACE FUNCTION public.record_content_view(_content_id bigint)
RETURNS bigint
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $function$
DECLARE
  v_count bigint;
BEGIN
  UPDATE public.published_contents
     SET views_count = views_count + 1
   WHERE id = _content_id
     AND status = 'published'
     AND rights_confirmed = true
  RETURNING views_count INTO v_count;

  RETURN v_count;
END;
$function$;

REVOKE ALL ON FUNCTION public.record_content_view(bigint) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.record_content_view(bigint) TO anon, authenticated, service_role;

DO $publication$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime')
     AND NOT EXISTS (
       SELECT 1
       FROM pg_publication_tables
       WHERE pubname = 'supabase_realtime'
         AND schemaname = 'public'
         AND tablename = 'published_contents'
     )
  THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.published_contents;
  END IF;
END;
$publication$;

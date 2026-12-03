ALTER TABLE public.published_contents ADD COLUMN IF NOT EXISTS views_count bigint NOT NULL DEFAULT 0;
ALTER TABLE public.published_contents ADD COLUMN IF NOT EXISTS season_number integer;

CREATE OR REPLACE FUNCTION public.record_content_view(_content_id bigint)
RETURNS bigint
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  UPDATE public.published_contents
     SET views_count = views_count + 1
   WHERE id = _content_id AND status = 'published'
  RETURNING views_count;
$$;
REVOKE EXECUTE ON FUNCTION public.record_content_view(bigint) FROM public;
GRANT EXECUTE ON FUNCTION public.record_content_view(bigint) TO anon, authenticated, service_role;

ALTER PUBLICATION supabase_realtime ADD TABLE public.published_contents;
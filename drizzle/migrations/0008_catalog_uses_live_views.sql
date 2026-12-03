CREATE OR REPLACE FUNCTION public.list_contents(p_type text DEFAULT NULL, p_sort text DEFAULT 'new', p_limit integer DEFAULT 20, p_offset integer DEFAULT 0, p_creator integer DEFAULT NULL, p_query text DEFAULT NULL)
RETURNS jsonb LANGUAGE sql STABLE SET search_path = public AS $$
  SELECT coalesce(jsonb_agg(r), '[]'::jsonb) FROM (
    SELECT c.id, c.slug, c.title, c.synopsis, c.content_type AS "contentType", c.genre, c.poster_path AS "posterUrl",
           c.image_url AS "imageUrl", c.playback_url AS "playbackUrl", c.body, c.published_at AS "publishedAt",
           p.id AS "creatorId", p.username AS "creatorUsername", p.display_name AS "creatorName", p.avatar_url AS "creatorAvatar", p.is_verified AS "creatorVerified",
           (SELECT count(*) FROM likes l WHERE l.content_id = c.id) AS "likesCount",
           (SELECT count(*) FROM comments m WHERE m.content_id = c.id) AS "commentsCount",
           c.views_count AS "viewsCount",
           (SELECT count(*) FROM episodes e WHERE e.content_id = c.id) AS "episodesCount",
           EXISTS (SELECT 1 FROM likes l WHERE l.content_id = c.id AND l.profile_id = public.my_profile_id()) AS "likedByMe"
    FROM published_contents c JOIN profiles p ON p.id = c.creator_profile_id AND p.status = 'active'
    WHERE c.status = 'published' AND c.rights_confirmed
      AND (p_type IS NULL OR c.content_type = p_type)
      AND (p_creator IS NULL OR c.creator_profile_id = p_creator)
      AND (p_query IS NULL OR c.title ILIKE '%' || p_query || '%' OR c.synopsis ILIKE '%' || p_query || '%')
      AND (public.my_profile_id() IS NULL OR NOT public.is_blocked_between(public.my_profile_id(), p.id))
    ORDER BY
      CASE WHEN p_sort = 'trending' THEN (SELECT count(*) FROM likes l WHERE l.content_id = c.id AND l.created_at > now() - interval '14 days') + (SELECT count(*) FROM watch_history w WHERE w.content_id = c.id AND w.updated_at > now() - interval '14 days') END DESC NULLS LAST,
      CASE WHEN p_sort = 'popular' THEN c.views_count END DESC NULLS LAST,
      coalesce(c.published_at, c.created_at) DESC
    LIMIT least(greatest(p_limit,1),50) OFFSET greatest(p_offset,0)
  ) r;
$$;
INSERT INTO public.ai_providers (id, name, capabilities, status, priority) VALUES ('openrouter', 'OpenRouter (clé personnelle)', ARRAY['text','image'], 'unknown', 5) ON CONFLICT (id) DO NOTHING;
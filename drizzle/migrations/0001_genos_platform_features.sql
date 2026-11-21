-- Profiles: allow owners to set avatar/banner
GRANT INSERT (avatar_url, banner_url), UPDATE (avatar_url, banner_url) ON public.profiles TO authenticated;

CREATE OR REPLACE FUNCTION public.my_profile_id()
RETURNS integer LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT id FROM profiles WHERE user_id = auth.uid() AND status = 'active' LIMIT 1
$$;
GRANT EXECUTE ON FUNCTION public.my_profile_id() TO authenticated;

-- Published contents: creators manage their own
ALTER TABLE public.published_contents ADD COLUMN genre varchar(40), ADD COLUMN body text, ADD COLUMN image_url text,
  ADD COLUMN duration_seconds integer, ADD COLUMN project_id uuid;
GRANT INSERT (creator_profile_id, slug, title, synopsis, content_type, status, rights_confirmed, poster_path, playback_url, published_at, genre, body, image_url, duration_seconds, project_id),
      UPDATE (title, synopsis, status, rights_confirmed, poster_path, playback_url, published_at, genre, body, image_url, duration_seconds),
      DELETE ON public.published_contents TO authenticated;
GRANT USAGE ON SEQUENCE public.published_contents_id_seq TO authenticated;
CREATE POLICY "Creators read own content" ON public.published_contents FOR SELECT TO authenticated USING (creator_profile_id = public.my_profile_id());
CREATE POLICY "Creators add own content" ON public.published_contents FOR INSERT TO authenticated
  WITH CHECK (creator_profile_id = public.my_profile_id() AND (status <> 'published' OR rights_confirmed));
CREATE POLICY "Creators update own content" ON public.published_contents FOR UPDATE TO authenticated
  USING (creator_profile_id = public.my_profile_id()) WITH CHECK (creator_profile_id = public.my_profile_id() AND (status <> 'published' OR rights_confirmed));
CREATE POLICY "Creators delete own content" ON public.published_contents FOR DELETE TO authenticated USING (creator_profile_id = public.my_profile_id());

-- Episodes (no seasons)
CREATE TABLE public.episodes (
  id serial PRIMARY KEY,
  content_id integer NOT NULL REFERENCES public.published_contents(id) ON DELETE CASCADE,
  number integer NOT NULL CHECK (number > 0),
  title varchar(120) NOT NULL,
  playback_url text NOT NULL,
  duration_seconds integer,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (content_id, number)
);
GRANT SELECT ON public.episodes TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.episodes TO authenticated;
GRANT USAGE ON SEQUENCE public.episodes_id_seq TO authenticated;
GRANT ALL ON public.episodes TO service_role;
ALTER TABLE public.episodes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Episodes of visible content" ON public.episodes FOR SELECT TO anon, authenticated
  USING (EXISTS (SELECT 1 FROM published_contents c WHERE c.id = content_id AND ((c.status='published' AND c.rights_confirmed) OR c.creator_profile_id = public.my_profile_id())));
CREATE POLICY "Creators manage episodes" ON public.episodes FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM published_contents c WHERE c.id = content_id AND c.creator_profile_id = public.my_profile_id()))
  WITH CHECK (EXISTS (SELECT 1 FROM published_contents c WHERE c.id = content_id AND c.creator_profile_id = public.my_profile_id()));

-- Likes
CREATE TABLE public.likes (
  id serial PRIMARY KEY,
  profile_id integer NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  content_id integer NOT NULL REFERENCES public.published_contents(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (profile_id, content_id)
);
GRANT SELECT ON public.likes TO anon, authenticated;
GRANT INSERT, DELETE ON public.likes TO authenticated;
GRANT USAGE ON SEQUENCE public.likes_id_seq TO authenticated;
GRANT ALL ON public.likes TO service_role;
ALTER TABLE public.likes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Likes are public" ON public.likes FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Like as self" ON public.likes FOR INSERT TO authenticated WITH CHECK (profile_id = public.my_profile_id());
CREATE POLICY "Unlike as self" ON public.likes FOR DELETE TO authenticated USING (profile_id = public.my_profile_id());

-- Comments
CREATE TABLE public.comments (
  id serial PRIMARY KEY,
  profile_id integer NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  content_id integer NOT NULL REFERENCES public.published_contents(id) ON DELETE CASCADE,
  body varchar(1000) NOT NULL CHECK (length(btrim(body)) > 0),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX comments_content_idx ON public.comments(content_id, created_at DESC);
GRANT SELECT ON public.comments TO anon, authenticated;
GRANT INSERT (profile_id, content_id, body), DELETE ON public.comments TO authenticated;
GRANT USAGE ON SEQUENCE public.comments_id_seq TO authenticated;
GRANT ALL ON public.comments TO service_role;
ALTER TABLE public.comments ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Comments are public" ON public.comments FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Comment as self" ON public.comments FOR INSERT TO authenticated WITH CHECK (profile_id = public.my_profile_id());
CREATE POLICY "Delete own comment" ON public.comments FOR DELETE TO authenticated USING (profile_id = public.my_profile_id());

-- Favorites & watch history (private per user)
CREATE TABLE public.favorites (
  id serial PRIMARY KEY,
  user_id uuid NOT NULL,
  content_id integer NOT NULL REFERENCES public.published_contents(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, content_id)
);
GRANT SELECT, INSERT, DELETE ON public.favorites TO authenticated;
GRANT USAGE ON SEQUENCE public.favorites_id_seq TO authenticated;
GRANT ALL ON public.favorites TO service_role;
ALTER TABLE public.favorites ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own favorites" ON public.favorites FOR ALL TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

CREATE TABLE public.watch_history (
  id serial PRIMARY KEY,
  user_id uuid NOT NULL,
  content_id integer NOT NULL REFERENCES public.published_contents(id) ON DELETE CASCADE,
  episode_id integer REFERENCES public.episodes(id) ON DELETE SET NULL,
  position_seconds real NOT NULL DEFAULT 0,
  duration_seconds real,
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, content_id)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.watch_history TO authenticated;
GRANT USAGE ON SEQUENCE public.watch_history_id_seq TO authenticated;
GRANT ALL ON public.watch_history TO service_role;
ALTER TABLE public.watch_history ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own history" ON public.watch_history FOR ALL TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

-- Blocks & reports
CREATE TABLE public.user_blocks (
  id serial PRIMARY KEY,
  blocker_profile_id integer NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  blocked_profile_id integer NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (blocker_profile_id, blocked_profile_id),
  CHECK (blocker_profile_id <> blocked_profile_id)
);
GRANT SELECT, INSERT, DELETE ON public.user_blocks TO authenticated;
GRANT USAGE ON SEQUENCE public.user_blocks_id_seq TO authenticated;
GRANT ALL ON public.user_blocks TO service_role;
ALTER TABLE public.user_blocks ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own blocks" ON public.user_blocks FOR ALL TO authenticated
  USING (blocker_profile_id = public.my_profile_id()) WITH CHECK (blocker_profile_id = public.my_profile_id());

CREATE OR REPLACE FUNCTION public.on_block_remove_follows()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  DELETE FROM follows WHERE (follower_profile_id = NEW.blocker_profile_id AND followed_profile_id = NEW.blocked_profile_id)
                        OR (follower_profile_id = NEW.blocked_profile_id AND followed_profile_id = NEW.blocker_profile_id);
  RETURN NEW;
END $$;
CREATE TRIGGER user_blocks_remove_follows AFTER INSERT ON public.user_blocks FOR EACH ROW EXECUTE FUNCTION public.on_block_remove_follows();

CREATE OR REPLACE FUNCTION public.is_blocked_between(a integer, b integer)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM user_blocks WHERE (blocker_profile_id = a AND blocked_profile_id = b) OR (blocker_profile_id = b AND blocked_profile_id = a))
$$;
GRANT EXECUTE ON FUNCTION public.is_blocked_between(integer, integer) TO anon, authenticated;
DROP POLICY "Users follow as themselves" ON public.follows;
CREATE POLICY "Users follow as themselves" ON public.follows FOR INSERT TO authenticated
  WITH CHECK (
    follower_profile_id = public.my_profile_id()
    AND EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = followed_profile_id AND p.status = 'active')
    AND NOT public.is_blocked_between(follower_profile_id, followed_profile_id)
  );

CREATE TABLE public.reports (
  id serial PRIMARY KEY,
  reporter_user_id uuid NOT NULL,
  target_profile_id integer REFERENCES public.profiles(id) ON DELETE CASCADE,
  target_content_id integer REFERENCES public.published_contents(id) ON DELETE CASCADE,
  reason varchar(500) NOT NULL CHECK (length(btrim(reason)) > 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (target_profile_id IS NOT NULL OR target_content_id IS NOT NULL)
);
GRANT INSERT ON public.reports TO authenticated;
GRANT USAGE ON SEQUENCE public.reports_id_seq TO authenticated;
GRANT ALL ON public.reports TO service_role;
ALTER TABLE public.reports ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Report as self" ON public.reports FOR INSERT TO authenticated WITH CHECK (reporter_user_id = auth.uid());

-- Notifications
CREATE TABLE public.notifications (
  id serial PRIMARY KEY,
  recipient_profile_id integer NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  actor_profile_id integer REFERENCES public.profiles(id) ON DELETE CASCADE,
  type varchar(24) NOT NULL,
  content_id integer REFERENCES public.published_contents(id) ON DELETE CASCADE,
  read_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX notifications_recipient_idx ON public.notifications(recipient_profile_id, created_at DESC);
GRANT SELECT, UPDATE (read_at), DELETE ON public.notifications TO authenticated;
GRANT ALL ON public.notifications TO service_role;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own notifications" ON public.notifications FOR SELECT TO authenticated USING (recipient_profile_id = public.my_profile_id());
CREATE POLICY "Mark own notifications" ON public.notifications FOR UPDATE TO authenticated USING (recipient_profile_id = public.my_profile_id());
CREATE POLICY "Delete own notifications" ON public.notifications FOR DELETE TO authenticated USING (recipient_profile_id = public.my_profile_id());

CREATE OR REPLACE FUNCTION public.notify_new_follower()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO notifications (recipient_profile_id, actor_profile_id, type) VALUES (NEW.followed_profile_id, NEW.follower_profile_id, 'follow');
  RETURN NEW;
END $$;
CREATE TRIGGER follows_notify AFTER INSERT ON public.follows FOR EACH ROW EXECUTE FUNCTION public.notify_new_follower();

CREATE OR REPLACE FUNCTION public.notify_new_publication()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.status = 'published' AND NEW.rights_confirmed AND (TG_OP = 'INSERT' OR OLD.status IS DISTINCT FROM 'published') THEN
    INSERT INTO notifications (recipient_profile_id, actor_profile_id, type, content_id)
      SELECT f.follower_profile_id, NEW.creator_profile_id, 'publication', NEW.id FROM follows f WHERE f.followed_profile_id = NEW.creator_profile_id;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER contents_notify AFTER INSERT OR UPDATE OF status ON public.published_contents FOR EACH ROW EXECUTE FUNCTION public.notify_new_publication();

CREATE OR REPLACE FUNCTION public.notify_interaction()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE owner integer;
BEGIN
  SELECT creator_profile_id INTO owner FROM published_contents WHERE id = NEW.content_id;
  IF owner IS NOT NULL AND owner <> NEW.profile_id THEN
    INSERT INTO notifications (recipient_profile_id, actor_profile_id, type, content_id) VALUES (owner, NEW.profile_id, TG_ARGV[0], NEW.content_id);
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER likes_notify AFTER INSERT ON public.likes FOR EACH ROW EXECUTE FUNCTION public.notify_interaction('like');
CREATE TRIGGER comments_notify AFTER INSERT ON public.comments FOR EACH ROW EXECUTE FUNCTION public.notify_interaction('comment');
REVOKE EXECUTE ON FUNCTION public.notify_new_follower(), public.notify_new_publication(), public.notify_interaction(), public.on_block_remove_follows() FROM PUBLIC, anon, authenticated;

-- AI Studio
CREATE TABLE public.projects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  title varchar(120) NOT NULL,
  kind varchar(16) NOT NULL CHECK (kind IN ('drama','anime','cartoon','manga','video')),
  subgenre varchar(60),
  brief text NOT NULL DEFAULT '',
  synopsis text NOT NULL DEFAULT '',
  episodes_count integer NOT NULL DEFAULT 1 CHECK (episodes_count BETWEEN 1 AND 100),
  status varchar(16) NOT NULL DEFAULT 'draft',
  cover_url text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.characters (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  name varchar(80) NOT NULL,
  description text NOT NULL DEFAULT '',
  visual_prompt text NOT NULL DEFAULT '',
  voice varchar(120),
  image_url text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.scenes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  episode integer NOT NULL DEFAULT 1,
  position integer NOT NULL DEFAULT 0,
  title varchar(160) NOT NULL DEFAULT '',
  description text NOT NULL DEFAULT '',
  dialogue text NOT NULL DEFAULT '',
  visual_prompt text NOT NULL DEFAULT '',
  image_url text,
  video_url text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX scenes_project_idx ON public.scenes(project_id, episode, position);
CREATE TABLE public.ai_providers (
  id varchar(40) PRIMARY KEY,
  name varchar(80) NOT NULL,
  capabilities text[] NOT NULL DEFAULT '{}',
  status varchar(16) NOT NULL DEFAULT 'unknown',
  last_error text,
  last_checked_at timestamptz,
  priority integer NOT NULL DEFAULT 100
);
CREATE TABLE public.generations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  project_id uuid REFERENCES public.projects(id) ON DELETE CASCADE,
  scene_id uuid REFERENCES public.scenes(id) ON DELETE SET NULL,
  character_id uuid REFERENCES public.characters(id) ON DELETE SET NULL,
  kind varchar(16) NOT NULL CHECK (kind IN ('text','image','video','audio')),
  provider varchar(40),
  model varchar(80),
  prompt text NOT NULL,
  status varchar(16) NOT NULL DEFAULT 'queued' CHECK (status IN ('queued','running','succeeded','failed','waiting')),
  error text,
  output_url text,
  created_at timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz
);
CREATE INDEX generations_user_idx ON public.generations(user_id, created_at DESC);
CREATE TABLE public.ai_quotas (
  user_id uuid NOT NULL,
  day date NOT NULL DEFAULT current_date,
  used integer NOT NULL DEFAULT 0,
  daily_limit integer NOT NULL DEFAULT 30,
  PRIMARY KEY (user_id, day)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.projects, public.characters, public.scenes TO authenticated;
GRANT SELECT ON public.generations, public.ai_quotas TO authenticated;
GRANT SELECT ON public.ai_providers TO anon, authenticated;
GRANT ALL ON public.projects, public.characters, public.scenes, public.generations, public.ai_providers, public.ai_quotas TO service_role;
ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.characters ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.scenes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.generations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_providers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_quotas ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own projects" ON public.projects FOR ALL TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY "Own characters" ON public.characters FOR ALL TO authenticated USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid() AND EXISTS (SELECT 1 FROM projects p WHERE p.id = project_id AND p.user_id = auth.uid()));
CREATE POLICY "Own scenes" ON public.scenes FOR ALL TO authenticated USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid() AND EXISTS (SELECT 1 FROM projects p WHERE p.id = project_id AND p.user_id = auth.uid()));
CREATE POLICY "Own generations" ON public.generations FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "Own quota" ON public.ai_quotas FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "Providers are public" ON public.ai_providers FOR SELECT TO anon, authenticated USING (true);

-- Catalog listing with creator info and counts
CREATE OR REPLACE FUNCTION public.list_contents(p_type text DEFAULT NULL, p_sort text DEFAULT 'new', p_limit integer DEFAULT 20, p_offset integer DEFAULT 0, p_creator integer DEFAULT NULL, p_query text DEFAULT NULL)
RETURNS jsonb LANGUAGE sql STABLE SET search_path = public AS $$
  SELECT coalesce(jsonb_agg(r), '[]'::jsonb) FROM (
    SELECT c.id, c.slug, c.title, c.synopsis, c.content_type AS "contentType", c.genre, c.poster_path AS "posterUrl",
           c.image_url AS "imageUrl", c.playback_url AS "playbackUrl", c.body, c.published_at AS "publishedAt",
           p.id AS "creatorId", p.username AS "creatorUsername", p.display_name AS "creatorName", p.avatar_url AS "creatorAvatar", p.is_verified AS "creatorVerified",
           (SELECT count(*) FROM likes l WHERE l.content_id = c.id) AS "likesCount",
           (SELECT count(*) FROM comments m WHERE m.content_id = c.id) AS "commentsCount",
           (SELECT count(*) FROM watch_history w WHERE w.content_id = c.id) AS "viewsCount",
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
      CASE WHEN p_sort = 'popular' THEN (SELECT count(*) FROM watch_history w WHERE w.content_id = c.id) END DESC NULLS LAST,
      coalesce(c.published_at, c.created_at) DESC
    LIMIT least(greatest(p_limit,1),50) OFFSET greatest(p_offset,0)
  ) r;
$$;
GRANT EXECUTE ON FUNCTION public.list_contents(text, text, integer, integer, integer, text) TO anon, authenticated;

INSERT INTO public.ai_providers (id, name, capabilities, status, priority) VALUES
  ('lovable-openai', 'OpenAI (via Lovable AI)', ARRAY['text','image'], 'unknown', 10),
  ('lovable-google', 'Google Gemini (via Lovable AI)', ARRAY['text','image','video'], 'unknown', 20),
  ('lovable-anthropic', 'Anthropic Claude (via Lovable AI)', ARRAY['text'], 'unknown', 30);
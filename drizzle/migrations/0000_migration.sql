CREATE TYPE public.profile_status AS ENUM ('active','suspended','deleted');
CREATE TYPE public.content_status AS ENUM ('draft','processing','published','rejected');

CREATE TABLE public.profiles (
  id serial PRIMARY KEY,
  user_id uuid UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  legacy_user_id text UNIQUE,
  legacy_email text,
  username varchar(24) NOT NULL UNIQUE CHECK (username ~ '^[a-z0-9_]{3,24}$'),
  display_name varchar(60) NOT NULL CHECK (length(btrim(display_name)) > 0),
  bio varchar(240),
  avatar_url text,
  banner_url text,
  is_verified boolean NOT NULL DEFAULT false,
  status public.profile_status NOT NULL DEFAULT 'active',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.follows (
  id serial PRIMARY KEY,
  follower_profile_id integer NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  followed_profile_id integer NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT follows_pair_unique UNIQUE (follower_profile_id, followed_profile_id),
  CONSTRAINT follows_not_self CHECK (follower_profile_id <> followed_profile_id)
);
CREATE INDEX follows_followed_profile_idx ON public.follows(followed_profile_id);

CREATE TABLE public.published_contents (
  id serial PRIMARY KEY,
  creator_profile_id integer NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  slug varchar(160) NOT NULL UNIQUE,
  title varchar(120) NOT NULL,
  synopsis text NOT NULL DEFAULT '',
  content_type varchar(24) NOT NULL,
  status public.content_status NOT NULL DEFAULT 'draft',
  rights_confirmed boolean NOT NULL DEFAULT false,
  poster_path text,
  playback_url text,
  published_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT ON public.profiles, public.follows, public.published_contents TO anon;
GRANT SELECT ON public.profiles, public.follows, public.published_contents TO authenticated;
GRANT INSERT, DELETE ON public.follows TO authenticated;
GRANT INSERT (user_id, username, display_name, bio), UPDATE (username, display_name, bio, updated_at) ON public.profiles TO authenticated;
GRANT USAGE ON SEQUENCE public.profiles_id_seq, public.follows_id_seq TO authenticated;
GRANT ALL ON public.profiles, public.follows, public.published_contents TO service_role;

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.follows ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.published_contents ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Active profiles are public" ON public.profiles FOR SELECT TO anon, authenticated
  USING (status = 'active' OR user_id = auth.uid());
CREATE POLICY "Users create own profile" ON public.profiles FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid());
CREATE POLICY "Users update own profile" ON public.profiles FOR UPDATE TO authenticated
  USING (user_id = auth.uid() AND status = 'active') WITH CHECK (user_id = auth.uid());

CREATE POLICY "Follows are public" ON public.follows FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Users follow as themselves" ON public.follows FOR INSERT TO authenticated
  WITH CHECK (
    EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = follower_profile_id AND p.user_id = auth.uid() AND p.status = 'active')
    AND EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = followed_profile_id AND p.status = 'active')
  );
CREATE POLICY "Users unfollow as themselves" ON public.follows FOR DELETE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = follower_profile_id AND p.user_id = auth.uid()));

CREATE POLICY "Published content is public" ON public.published_contents FOR SELECT TO anon, authenticated
  USING (status = 'published' AND rights_confirmed);

CREATE OR REPLACE FUNCTION public.profiles_normalize()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  NEW.username := lower(btrim(NEW.username));
  NEW.display_name := btrim(NEW.display_name);
  NEW.bio := nullif(btrim(coalesce(NEW.bio, '')), '');
  NEW.updated_at := now();
  RETURN NEW;
END $$;
CREATE TRIGGER profiles_normalize BEFORE INSERT OR UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.profiles_normalize();

-- Link an imported (legacy) profile to a Lovable account once the account's email is verified.
CREATE OR REPLACE FUNCTION public.link_legacy_profile()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE matches integer;
BEGIN
  IF NEW.email_confirmed_at IS NULL OR NEW.email IS NULL THEN RETURN NEW; END IF;
  IF EXISTS (SELECT 1 FROM public.profiles WHERE user_id = NEW.id) THEN RETURN NEW; END IF;
  SELECT count(*) INTO matches FROM public.profiles
    WHERE user_id IS NULL AND legacy_email IS NOT NULL AND lower(legacy_email) = lower(NEW.email);
  IF matches = 1 THEN
    UPDATE public.profiles SET user_id = NEW.id
      WHERE user_id IS NULL AND lower(legacy_email) = lower(NEW.email);
  END IF;
  RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION public.link_legacy_profile() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER on_auth_user_verified_link_profile
  AFTER INSERT OR UPDATE OF email_confirmed_at ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.link_legacy_profile();

CREATE OR REPLACE FUNCTION public.home_overview()
RETURNS jsonb LANGUAGE sql STABLE SET search_path = public AS $$
  SELECT jsonb_build_object(
    'creatorCount', (SELECT count(*) FROM profiles WHERE status = 'active'),
    'publishedContentCount', (SELECT count(*) FROM published_contents WHERE status = 'published' AND rights_confirmed),
    'recentlyJoined', coalesce((SELECT jsonb_agg(r) FROM (
      SELECT p.id, p.username, p.display_name AS "displayName", p.bio, p.avatar_url AS "avatarUrl",
             p.is_verified AS "isVerified",
             (SELECT count(*) FROM follows f WHERE f.followed_profile_id = p.id) AS "followersCount"
      FROM profiles p WHERE p.status = 'active' ORDER BY p.created_at DESC LIMIT 8) r), '[]'::jsonb)
  );
$$;

CREATE OR REPLACE FUNCTION public.search_profiles(q text, page integer DEFAULT 1, page_size integer DEFAULT 20)
RETURNS jsonb LANGUAGE sql STABLE SET search_path = public AS $$
  WITH pat AS (SELECT '%' || regexp_replace(btrim(q), '([\\%_])', '\\\1', 'g') || '%' AS v),
  m AS (SELECT p.* FROM profiles p, pat WHERE p.status = 'active' AND (p.username ILIKE pat.v OR p.display_name ILIKE pat.v)),
  t AS (SELECT count(*) AS total FROM m)
  SELECT jsonb_build_object(
    'total', t.total, 'page', greatest(page,1),
    'nextPage', CASE WHEN greatest(page,1) * least(greatest(page_size,1),50) < t.total THEN greatest(page,1) + 1 END,
    'results', coalesce((SELECT jsonb_agg(r) FROM (
      SELECT m.id, m.username, m.display_name AS "displayName", m.bio, m.avatar_url AS "avatarUrl",
             m.is_verified AS "isVerified",
             (SELECT count(*) FROM follows f WHERE f.followed_profile_id = m.id) AS "followersCount"
      FROM m ORDER BY m.is_verified DESC, m.username ASC
      LIMIT least(greatest(page_size,1),50) OFFSET (greatest(page,1) - 1) * least(greatest(page_size,1),50)) r), '[]'::jsonb))
  FROM t;
$$;

CREATE OR REPLACE FUNCTION public.public_profile(p_username text)
RETURNS jsonb LANGUAGE sql STABLE SET search_path = public AS $$
  SELECT jsonb_build_object(
    'id', p.id, 'username', p.username, 'displayName', p.display_name, 'bio', p.bio,
    'avatarUrl', p.avatar_url, 'bannerUrl', p.banner_url, 'isVerified', p.is_verified,
    'followersCount', (SELECT count(*) FROM follows f WHERE f.followed_profile_id = p.id),
    'followingCount', (SELECT count(*) FROM follows f WHERE f.follower_profile_id = p.id),
    'publicationCount', (SELECT count(*) FROM published_contents c WHERE c.creator_profile_id = p.id AND c.status = 'published' AND c.rights_confirmed),
    'isFollowing', EXISTS (SELECT 1 FROM follows f JOIN profiles v ON v.id = f.follower_profile_id
                           WHERE f.followed_profile_id = p.id AND v.user_id = auth.uid() AND auth.uid() IS NOT NULL),
    'isMine', (p.user_id IS NOT NULL AND p.user_id = auth.uid())
  ) FROM profiles p WHERE p.username = lower(p_username) AND p.status = 'active';
$$;

GRANT EXECUTE ON FUNCTION public.home_overview(), public.search_profiles(text, integer, integer), public.public_profile(text) TO anon, authenticated;
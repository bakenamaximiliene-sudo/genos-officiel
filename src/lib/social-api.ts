import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export const CONTENT_TYPES = [
  { id: "film", label: "Films" },
  { id: "drama", label: "Dramas" },
  { id: "anime", label: "Animés" },
  { id: "cartoon", label: "Dessins animés" },
  { id: "manga", label: "Mangas" },
  { id: "short", label: "Shorts" },
  { id: "video", label: "Vidéos" },
  { id: "post", label: "Publications" },
] as const;
export type ContentType = (typeof CONTENT_TYPES)[number]["id"];
export const typeLabel = (t: string) => CONTENT_TYPES.find((c) => c.id === t)?.label ?? t;

export type ContentItem = {
  id: number; slug: string; title: string; synopsis: string; contentType: string; genre: string | null;
  posterUrl: string | null; imageUrl: string | null; playbackUrl: string | null; body: string | null; publishedAt: string | null;
  creatorId: number; creatorUsername: string; creatorName: string; creatorAvatar: string | null; creatorVerified: boolean;
  likesCount: number; commentsCount: number; viewsCount: number; episodesCount: number; likedByMe: boolean;
};

export type ListArgs = {
  type?: string | null;
  sort?: "new" | "trending" | "popular";
  limit?: number;
  offset?: number;
  creator?: number | null;
  query?: string | null;
  genre?: string | null;
  types?: string[];
};

export async function fetchShortsContents(a: ListArgs = {}): Promise<ContentItem[]> {
  const offset = Math.max(0, a.offset ?? 0);
  const limit = Math.min(50, Math.max(1, a.limit ?? 20));
  const select = "id, slug, title, synopsis, content_type, genre, poster_path, image_url, playback_url, duration_seconds, body, published_at, views_count, creator_profile_id, creator:profiles!published_contents_creator_profile_id_fkey(id, username, display_name, avatar_url, is_verified), likes:likes!likes_content_id_fkey(id), comments:comments!comments_content_id_fkey(id)";
  const { data, error } = await supabase.from("published_contents").select(select)
    .eq("status", "published").eq("rights_confirmed", true)
    .or("content_type.eq.short,and(playback_url.not.is.null,duration_seconds.lt.420)")
    .order("published_at", { ascending: false, nullsFirst: false })
    .order("created_at", { ascending: false })
    .range(0, offset + limit - 1);
  if (error) throw error;
  return (data ?? []).slice(offset, offset + limit).flatMap((row: any) => row.creator ? [{
    id: row.id, slug: row.slug ?? String(row.id), title: row.title, synopsis: row.synopsis ?? "",
    contentType: row.content_type === "short" ? "short" : "short", genre: row.genre, posterUrl: row.poster_path, imageUrl: row.image_url,
    playbackUrl: row.playback_url, body: row.body, publishedAt: row.published_at,
    creatorId: row.creator_profile_id, creatorUsername: row.creator.username,
    creatorName: row.creator.display_name || row.creator.username, creatorAvatar: row.creator.avatar_url,
    creatorVerified: row.creator.is_verified, likesCount: row.likes?.length ?? 0,
    commentsCount: row.comments?.length ?? 0, viewsCount: row.views_count ?? 0,
    episodesCount: 0, likedByMe: false,
  }] : []);
}

async function getOfficialProfileIds(): Promise<number[]> {
  const { data, error } = await supabase.from("profiles").select("id").eq("is_official", true).eq("status", "active");
  if (error) throw error;
  return (data ?? []).map((profile) => profile.id);
}

async function excludeOfficialFeedItems(items: ContentItem[]): Promise<ContentItem[]> {
  if (!items.length) return items;
  const officialIds = await getOfficialProfileIds();
  const { data, error } = await supabase.from("published_contents")
    .select("id, creator_profile_id, content_type, playback_url, duration_seconds")
    .in("id", items.map((item) => item.id));
  if (error) throw error;
  const excludedIds = new Set((data ?? []).filter((row) => {
    const isVideo = Boolean(row.playback_url) && row.content_type !== "post";
    const isShortByDuration = row.content_type === "short" || (isVideo && row.duration_seconds != null && row.duration_seconds < 420);
    const isLongOfficialVideo = isVideo && officialIds.includes(row.creator_profile_id) && (row.duration_seconds ?? 0) >= 420;
    return isShortByDuration || isLongOfficialVideo;
  }).map((row) => row.id));
  return items.filter((item) => !excludedIds.has(item.id));
}

export async function fetchContents(a: ListArgs): Promise<ContentItem[]> {
  const args: {
    p_type?: string;
    p_sort?: string;
    p_limit?: number;
    p_offset?: number;
    p_creator?: number;
    p_query?: string;
  } = {
    p_sort: a.sort ?? "new",
    p_limit: a.limit ?? 20,
    p_offset: a.offset ?? 0,
  };
  if (a.type) args.p_type = a.type;
  if (a.creator != null) args.p_creator = a.creator;
  if (a.query) args.p_query = a.query;
  const { data, error } = await supabase.rpc("list_contents", args);
  if (error) throw error;
  return data as unknown as ContentItem[];
}

export const contentsQuery = (a: ListArgs, viewer: string | null = null) =>
  queryOptions({
    queryKey: ["contents", a, viewer],
    queryFn: () => fetchContents(a),
  });

export type RecommendationSurface = "home" | "shorts" | "moviebox" | "moviebox_drama";

// One fresh ranking seed per application runtime. It stays fixed while the user
// scrolls and paginates, then changes when GENOS is opened in a new app session.
export const RECOMMENDATION_SESSION_ID = globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`;

export async function fetchPersonalizedContents(args: {
  surface: RecommendationSurface;
  type?: string | null;
  types?: string[];
  limit?: number;
  offset?: number;
}): Promise<ContentItem[]> {
  const limit = args.limit ?? 20;
  const offset = args.offset ?? 0;
  const requestedTypes = args.types?.length ? [...new Set(args.types)] : null;
  if (requestedTypes && !args.type) {
    const groups = await Promise.all(requestedTypes.map(async (type) => {
      const { data, error } = await (supabase as import("@supabase/supabase-js").SupabaseClient).rpc("get_personalized_contents", {
        p_surface: args.surface, p_type: type, p_limit: limit, p_offset: offset,
      });
      if (error?.code === "PGRST202") return fetchContents({ type, limit, offset });
      if (error) throw error;
      return (data as unknown as ContentItem[] | null) ?? [];
    }));
    const merged: ContentItem[] = [];
    const seen = new Set<number>();
    for (let index = 0; index < Math.max(0, ...groups.map((group) => group.length)); index += 1) {
      for (const group of groups) {
        const item = group[index];
        if (item && !seen.has(item.id)) {
          seen.add(item.id);
          merged.push(item);
        }
      }
    }
    const result = merged.slice(0, limit);
    return args.surface === "shorts"
      ? includeDurationShorts(result, { limit, offset })
      : args.surface === "home" ? excludeOfficialFeedItems(result) : result;
  }
  const { data, error } = await (supabase as import("@supabase/supabase-js").SupabaseClient).rpc("get_personalized_contents", {
    p_surface: args.surface,
    p_type: args.type ?? undefined,
    p_session_seed: RECOMMENDATION_SESSION_ID,
    p_limit: limit,
    p_offset: offset,
  });
  if (error && error.code !== "PGRST202") throw error;
  const result = error
    ? await fetchContents({ type: args.type ?? null, limit, offset })
    : (data as unknown as ContentItem[] | null) ?? [];
  return args.surface === "shorts"
    ? includeDurationShorts(result, { limit, offset })
    : args.surface === "home" ? excludeOfficialFeedItems(result) : result;
}

async function includeDurationShorts(items: ContentItem[], args: { limit: number; offset: number }): Promise<ContentItem[]> {
  const durationShorts = await fetchShortsContents({ limit: Math.min(50, args.limit + args.offset), offset: 0 });
  const merged = new Map<number, ContentItem>();
  for (const item of [...items, ...durationShorts]) merged.set(item.id, item);
  return [...merged.values()].slice(args.offset, args.offset + args.limit);
}

export async function recordRecommendationEvent(
  contentId: number,
  surface: RecommendationSurface,
  eventType: "impression" | "watch_start" | "watch_progress" | "watch_complete" | "replay" | "skip" | "like" | "comment" | "share" | "favorite" | "follow_creator" | "hide" | "not_interested",
  watchSeconds = 0,
  completionRatio = 0,
): Promise<void> {
  const { error } = await (supabase as import("@supabase/supabase-js").SupabaseClient).rpc("record_recommendation_event", {
    p_content_id: contentId,
    p_surface: surface,
    p_event_type: eventType,
    p_watch_seconds: watchSeconds,
    p_completion_ratio: completionRatio,
  });
  if (error) throw error;
}

type StudioContentRecord = {
  id: number;
  slug: string | null;
  title: string;
  synopsis: string | null;
  content_type: string;
  genre: string | null;
  poster_path: string | null;
  image_url: string | null;
  playback_url: string | null;
  body: string | null;
  published_at: string | null;
  views_count: number;
  likes?: { id: number }[];
  comments?: { id: number }[];
  creator_profile_id: number | null;
  creator: {
    username: string;
    display_name: string;
    avatar_url: string | null;
    is_verified: boolean;
  } | null;
};

export async function fetchHomeFeedSearchContents(args: ListArgs): Promise<ContentItem[]> {
  return excludeOfficialFeedItems(await fetchContents(args));
}

export async function fetchHomeFeedContents(args: { type?: string | null; limit?: number; offset?: number }): Promise<ContentItem[]> {
  // Movie Box organic creations belong exclusively to Movie Box.
  // The home feed only loads social-feed content; paid/boosted placements
  // continue through their dedicated sponsored/boost insertion paths.
  return fetchPersonalizedContents({
    surface: "home",
    type: args.type ?? null,
    limit: Math.min(50, Math.max(1, args.limit ?? 12)),
    offset: Math.max(0, args.offset ?? 0),
  });
}

export async function fetchStudioContents(a: ListArgs): Promise<ContentItem[]> {
  const officialIds = await getOfficialProfileIds();
  const offset = Math.max(0, a.offset ?? 0);
  const limit = Math.min(100, Math.max(1, a.limit ?? 24));
  const select = "id, slug, title, synopsis, content_type, genre, poster_path, image_url, playback_url, body, published_at, views_count, likes:likes!likes_content_id_fkey(id), comments:comments!comments_content_id_fkey(id), creator_profile_id, creator:profiles!published_contents_creator_profile_id_fkey(username, display_name, avatar_url, is_verified)";
  const buildQuery = (officialOnly: boolean) => {
    let request = supabase.from("published_contents").select(select)
      .eq("status", "published").eq("rights_confirmed", true)
      .order("published_at", { ascending: false, nullsFirst: false })
      .order("created_at", { ascending: false });
    if (officialOnly) {
      if (!officialIds.length) return null;
      request = request.in("creator_profile_id", officialIds).not("playback_url", "is", null).neq("content_type", "post").gt("duration_seconds", 420);
    } else {
      request = request.not("project_id", "is", null);
    }
    if (a.type) request = request.eq("content_type", a.type);
    else if (a.types?.length) request = request.in("content_type", a.types);
    if (a.genre) request = request.ilike("genre", `%${a.genre.trim()}%`);
    const search = a.query?.trim().replace(/[%_,]/g, " ");
    if (search) request = request.ilike("title", `%${search}%`);
    return request.range(0, offset + limit - 1);
  };
  const studioQuery = buildQuery(false);
  const officialQuery = buildQuery(true);
  const [studioResult, officialResult] = await Promise.all([
    studioQuery ?? Promise.resolve({ data: [], error: null }),
    officialQuery ?? Promise.resolve({ data: [], error: null }),
  ]);
  if (studioResult.error) throw studioResult.error;
  if (officialResult.error) throw officialResult.error;
  const rows = new Map<number, StudioContentRecord>();
  for (const row of [...(studioResult.data ?? []), ...(officialResult.data ?? [])] as unknown as StudioContentRecord[]) rows.set(row.id, row);
  const ordered = [...rows.values()].sort((left, right) =>
    new Date(right.published_at ?? 0).getTime() - new Date(left.published_at ?? 0).getTime(),
  ).slice(offset, offset + limit);
  return ordered.map((row) => ({
    id: row.id,
    slug: row.slug ?? String(row.id),
    title: row.title,
    synopsis: row.synopsis ?? "",
    contentType: row.content_type,
    genre: row.genre,
    posterUrl: row.poster_path,
    imageUrl: row.image_url,
    playbackUrl: row.playback_url,
    body: row.body,
    publishedAt: row.published_at,
    creatorId: row.creator_profile_id ?? 0,
    creatorUsername: row.creator?.username ?? "genos",
    creatorName: row.creator?.display_name || row.creator?.username || "GENOS",
    creatorAvatar: row.creator?.avatar_url ?? null,
    creatorVerified: row.creator?.is_verified ?? false,
    likesCount: row.likes?.length ?? 0,
    commentsCount: row.comments?.length ?? 0,
    viewsCount: row.views_count ?? 0,
    episodesCount: 0,
    likedByMe: false,
  }));
}

export type MovieBoxHighlight = { item: ContentItem; source: "trending" | "popular" };

export async function fetchMovieBoxHighlights(a: ListArgs): Promise<MovieBoxHighlight[]> {
  const queryTypes = a.type ? [a.type] : a.types?.length ? a.types : [null];
  const loadSorted = async (sort: "trending" | "popular") => {
    const groups = await Promise.all(queryTypes.map((type) =>
      fetchContents({ type, query: a.query ?? null, sort, limit: 50 }),
    ));
    return groups.flat().filter((item) => {
      if (a.types?.length && !a.types.includes(item.contentType)) return false;
      if (a.genre && !item.genre?.toLocaleLowerCase().includes(a.genre.trim().toLocaleLowerCase())) return false;
      return true;
    });
  };

  const [trending, popular] = await Promise.all([loadSorted("trending"), loadSorted("popular")]);
  const candidateIds = [...new Set([...trending, ...popular].map((item) => item.id))];
  if (!candidateIds.length) return [];

  const officialIds = await getOfficialProfileIds();
  const { data, error } = await supabase
    .from("published_contents")
    .select("id, creator_profile_id, project_id, playback_url, content_type, duration_seconds")
    .in("id", candidateIds)
    .eq("status", "published")
    .eq("rights_confirmed", true);
  if (error) throw error;
  const official = new Set(officialIds);
  const movieBoxIds = new Set((data ?? []).filter((row) =>
    row.project_id !== null || (official.has(row.creator_profile_id) && row.playback_url && row.content_type !== "post" && (row.duration_seconds ?? 0) > 420),
  ).map((row) => row.id));
  const seen = new Set<number>();
  const highlights: MovieBoxHighlight[] = [];
  const filteredTrending = trending.filter((item) => movieBoxIds.has(item.id));
  const filteredPopular = popular.filter((item) => movieBoxIds.has(item.id));

  for (let index = 0; index < Math.max(filteredTrending.length, filteredPopular.length); index += 1) {
    for (const [items, source] of [[filteredTrending, "trending"], [filteredPopular, "popular"]] as const) {
      const item = items[index];
      if (item && !seen.has(item.id)) {
        seen.add(item.id);
        highlights.push({ item, source });
      }
    }
  }

  return highlights;
}

export type HomeFeedItem = {
  id: number;
  title: string;
  contentType: string;
  posterUrl: string | null;
  imageUrl: string | null;
  playbackUrl: string | null;
  creatorId: number;
  creatorUsername: string;
  creatorName: string;
  creatorAvatar: string | null;
  creatorVerified: boolean;
};
export type HomeFeed = { items: HomeFeedItem[]; followedCreatorCount: number };

export const homeFeedQuery = (profileId: number | null, viewer: string | null) =>
  queryOptions({
    queryKey: ["home-feed", profileId, viewer],
    queryFn: async (): Promise<HomeFeed> => {
      let followedIds: number[] = [];
      if (profileId != null) {
        const { data, error } = await supabase
          .from("follows")
          .select("followed_profile_id")
          .eq("follower_profile_id", profileId)
          .order("created_at", { ascending: false })
          .limit(500);
        if (error) throw error;
        followedIds = [...new Set((data ?? []).map((row) => row.followed_profile_id))];
      }

      if (!followedIds.length) {
        const { data, error } = await supabase.rpc("list_contents", {
          p_sort: "new",
          p_limit: 9,
          p_offset: 0,
        });
        if (error) throw error;
        const feedItems = await excludeOfficialFeedItems((data as unknown as ContentItem[] | null) ?? []);
        const items = feedItems.map((item) => ({
          id: item.id,
          title: item.title,
          contentType: item.contentType,
          posterUrl: item.posterUrl,
          imageUrl: item.imageUrl,
          playbackUrl: item.playbackUrl,
          creatorId: item.creatorId,
          creatorUsername: item.creatorUsername,
          creatorName: item.creatorName,
          creatorAvatar: item.creatorAvatar,
          creatorVerified: item.creatorVerified,
        }));
        return { items, followedCreatorCount: 0 };
      }

      const { data: activeProfiles, error: profilesError } = await supabase
        .from("profiles")
        .select("id")
        .in("id", followedIds)
        .eq("status", "active");
      if (profilesError) throw profilesError;
      const activeIds = (activeProfiles ?? []).map((profile) => profile.id);
      if (!activeIds.length) return { items: [], followedCreatorCount: 0 };

      const { data, error } = await supabase
        .from("published_contents")
        .select(
          "id, title, content_type, poster_path, image_url, playback_url, creator_profile_id, creator:profiles!published_contents_creator_profile_id_fkey(id, username, display_name, avatar_url, is_verified)",
        )
        .in("creator_profile_id", activeIds)
        .eq("status", "published")
        .eq("rights_confirmed", true)
        .order("published_at", { ascending: false, nullsFirst: false })
        .order("created_at", { ascending: false })
        .limit(9);
      if (error) throw error;

      const officialIds = new Set(await getOfficialProfileIds());
      const items = (data ?? []).flatMap((item) =>
        item.creator && !officialIds.has(item.creator_profile_id)
          ? [{
              id: item.id,
              title: item.title,
              contentType: item.content_type,
              posterUrl: item.poster_path,
              imageUrl: item.image_url,
              playbackUrl: item.playback_url,
              creatorId: item.creator_profile_id,
              creatorUsername: item.creator.username,
              creatorName: item.creator.display_name,
              creatorAvatar: item.creator.avatar_url,
              creatorVerified: item.creator.is_verified,
            }]
          : [],
      );
      return { items, followedCreatorCount: activeIds.length };
    },
  });

export const followedProfileIdsQuery = (profileId: number | null, viewer: string | null) =>
  queryOptions({
    queryKey: ["followed-profile-ids", profileId, viewer],
    enabled: profileId !== null,
    queryFn: async () => {
      if (profileId === null) return [];
      const { data, error } = await supabase
        .from("follows")
        .select("followed_profile_id")
        .eq("follower_profile_id", profileId)
        .limit(1000);
      if (error) throw error;
      return [...new Set((data ?? []).map((row) => row.followed_profile_id))];
    },
  });

export const contentDetailQuery = (id: number, viewer: string | null) =>
  queryOptions({
    queryKey: ["content", id, viewer],
    queryFn: async () => {
      const { data: c, error } = await supabase.from("published_contents")
        .select("*, creator:profiles!published_contents_creator_profile_id_fkey(id, username, display_name, avatar_url, is_verified)")
        .eq("id", id).maybeSingle();
      if (error) throw error;
      if (!c) return null;
      const [{ data: episodes }, { count: likes }, { count: comments }] = await Promise.all([
        supabase.from("episodes").select("*").eq("content_id", id).order("number"),
        supabase.from("likes").select("id", { count: "exact", head: true }).eq("content_id", id),
        supabase.from("comments").select("id", { count: "exact", head: true }).eq("content_id", id),
      ]);
      let liked = false, favorite = false, history: { position_seconds: number; episode_id: number | null } | null = null;
      if (viewer) {
        const { data: me } = await supabase.rpc("my_profile_id");
        const [l, f, h] = await Promise.all([
          me ? supabase.from("likes").select("id").eq("content_id", id).eq("profile_id", me).maybeSingle() : Promise.resolve({ data: null }),
          supabase.from("favorites").select("id").eq("content_id", id).eq("user_id", viewer).maybeSingle(),
          supabase.from("watch_history").select("position_seconds, episode_id").eq("content_id", id).eq("user_id", viewer).maybeSingle(),
        ]);
        liked = Boolean(l.data); favorite = Boolean(f.data); history = h.data;
      }
      return { content: c, episodes: episodes ?? [], likes: likes ?? 0, comments: comments ?? 0, liked, favorite, history };
    },
  });

type ContentComment = {
  id: number;
  body: string;
  created_at: string;
  profile_id: number;
  author: {
    username: string;
    display_name: string;
    avatar_url: string | null;
    is_verified?: boolean;
  } | null;
};

export const commentsQuery = (contentId: number, enabled = true) =>
  queryOptions({
    queryKey: ["comments", contentId],
    enabled: enabled && contentId > 0,
    queryFn: async () => {
      const pageSize = 100;
      const allComments: ContentComment[] = [];

      for (let from = 0; ; from += pageSize) {
        const { data, error } = await supabase
          .from("comments")
          .select(
            "id, body, created_at, profile_id, author:profiles!comments_profile_id_fkey(username, display_name, avatar_url, is_verified)",
          )
          .eq("content_id", contentId)
          .order("created_at", { ascending: false })
          .range(from, from + pageSize - 1);
        if (error) throw error;

        const page = data ?? [];
        allComments.push(...page);
        if (page.length < pageSize) break;
      }

      return allComments;
    },
  });

async function requireProfileId(): Promise<number> {
  const { data } = await supabase.rpc("my_profile_id");
  if (!data) throw new Error("Créez d’abord votre profil de créateur.");
  return data;
}

export async function toggleLike(contentId: number, liked: boolean) {
  const me = await requireProfileId();
  const { error } = liked
    ? await supabase.from("likes").delete().eq("profile_id", me).eq("content_id", contentId)
    : await supabase.from("likes").insert({ profile_id: me, content_id: contentId });
  if (error && error.code !== "23505") throw error;
}
export async function addComment(contentId: number, body: string) {
  const me = await requireProfileId();
  const { error } = await supabase.from("comments").insert({ profile_id: me, content_id: contentId, body: body.trim() });
  if (error) throw error;
  const { data: content } = await supabase
    .from("published_contents")
    .select("content_type, project_id")
    .eq("id", contentId)
    .maybeSingle();
  const surface: RecommendationSurface = content?.content_type === "short"
    ? "shorts"
    : content?.project_id
      ? "moviebox"
      : "home";
  await recordRecommendationEvent(contentId, surface, "comment").catch(() => undefined);
}
export async function deleteComment(id: number) {
  const { error } = await supabase.from("comments").delete().eq("id", id);
  if (error) throw error;
}
export async function toggleFavorite(userId: string, contentId: number, fav: boolean) {
  const { error } = fav
    ? await supabase.from("favorites").delete().eq("user_id", userId).eq("content_id", contentId)
    : await supabase.from("favorites").insert({ user_id: userId, content_id: contentId });
  if (error && error.code !== "23505") throw error;
}
export async function saveProgress(userId: string, contentId: number, position: number, duration: number | null, episodeId: number | null) {
  await supabase.from("watch_history").upsert(
    { user_id: userId, content_id: contentId, position_seconds: position, duration_seconds: duration, episode_id: episodeId, updated_at: new Date().toISOString() },
    { onConflict: "user_id,content_id" },
  );
}
export async function report(userId: string, target: { profileId?: number; contentId?: number }, reason: string) {
  const { error } = await supabase.from("reports").insert({ reporter_user_id: userId, target_profile_id: target.profileId ?? null, target_content_id: target.contentId ?? null, reason });
  if (error) throw error;
}
export async function setBlock(targetProfileId: number, block: boolean) {
  const me = await requireProfileId();
  const { error } = block
    ? await supabase.from("user_blocks").insert({ blocker_profile_id: me, blocked_profile_id: targetProfileId })
    : await supabase.from("user_blocks").delete().eq("blocker_profile_id", me).eq("blocked_profile_id", targetProfileId);
  if (error && error.code !== "23505") throw error;
}
export const isBlockedQuery = (targetProfileId: number, viewer: string | null) =>
  queryOptions({
    queryKey: ["blocked", targetProfileId, viewer],
    enabled: Boolean(viewer),
    queryFn: async () => {
      const { data } = await supabase.from("user_blocks").select("id").eq("blocked_profile_id", targetProfileId).maybeSingle();
      return Boolean(data);
    },
  });

export const likedContentIdsQuery = (profileId: number | null, contentIds: number[], viewer: string | null) =>
  queryOptions({
    queryKey: ["liked-content-ids", profileId, contentIds, viewer],
    enabled: profileId !== null && contentIds.length > 0,
    queryFn: async () => {
      if (profileId === null || !contentIds.length) return [];
      const { data, error } = await supabase.from("likes").select("content_id").eq("profile_id", profileId).in("content_id", contentIds);
      if (error) throw error;
      return [...new Set((data ?? []).map((row) => row.content_id))];
    },
  });
export const favoritesQuery = (userId: string | null) =>
  queryOptions({
    queryKey: ["favorites", userId],
    enabled: Boolean(userId),
    queryFn: async () => {
      if (!userId) return [];
      const { data, error } = await supabase.from("favorites").select("content_id").eq("user_id", userId).order("created_at", { ascending: false });
      if (error) throw error;
      return data.map((d) => d.content_id);
    },
  });
export const historyQuery = (userId: string | null) =>
  queryOptions({
    queryKey: ["history", userId],
    enabled: Boolean(userId),
    queryFn: async () => {
      if (!userId) return [];
      const { data, error } = await supabase.from("watch_history")
        .select("content_id, position_seconds, duration_seconds, updated_at, content:published_contents(id, title, poster_path, image_url, content_type)")
        .eq("user_id", userId).order("updated_at", { ascending: false }).limit(20);
      if (error) throw error;
      return data;
    },
  });

export const followListQuery = (profileId: number, mode: "followers" | "following") =>
  queryOptions({
    queryKey: ["follow-list", profileId, mode],
    queryFn: async () => {
      const q = mode === "followers"
        ? supabase.from("follows").select("p:profiles!follows_follower_profile_id_fkey(id, username, display_name, avatar_url, is_verified)").eq("followed_profile_id", profileId)
        : supabase.from("follows").select("p:profiles!follows_followed_profile_id_fkey(id, username, display_name, avatar_url, is_verified)").eq("follower_profile_id", profileId);
      const { data, error } = await q.limit(200);
      if (error) throw error;
      return (data ?? []).map((r) => r.p).filter(Boolean) as { id: number; username: string; display_name: string; avatar_url: string | null; is_verified: boolean }[];
    },
  });

export const notificationsQuery = (userId: string | null) =>
  queryOptions({
    queryKey: ["notifications", userId],
    enabled: Boolean(userId),
    queryFn: async () => {
      const { data, error } = await supabase.from("notifications")
        .select("id, type, read_at, created_at, content_id, actor:profiles!notifications_actor_profile_id_fkey(username, display_name, avatar_url)")
        .order("created_at", { ascending: false }).limit(60);
      if (error) throw error;
      return data;
    },
    refetchInterval: 60_000,
  });

export async function markNotificationsRead() {
  await supabase.from("notifications").update({ read_at: new Date().toISOString() }).is("read_at", null);
}

export async function shareUrl(path: string, title: string) {
  const url = `${window.location.origin}${path}`;
  if (navigator.share) { try { await navigator.share({ title, url }); return "shared"; } catch { /* cancelled */ } }
  await navigator.clipboard.writeText(url);
  return "copied";
}

// Uploads a file into the user's private folder and returns a long-lived signed link.
export async function uploadMedia(userId: string, file: File, folder: string): Promise<string> {
  const ext = file.name.split(".").pop()?.toLowerCase().replace(/[^a-z0-9]/g, "") || "bin";
  const path = `${userId}/${folder}/${crypto.randomUUID()}.${ext}`;
  const { error } = await supabase.storage.from("media").upload(path, file, { contentType: file.type, upsert: false });
  if (error) throw new Error("Envoi du fichier impossible.");
  const { data, error: e2 } = await supabase.storage.from("media").createSignedUrl(path, 60 * 60 * 24 * 365 * 10);
  if (e2 || !data) throw new Error("Lien du fichier indisponible.");
  return data.signedUrl;
}

export const MAX_PROFILE_IMAGE_BYTES = 5 * 1024 * 1024;
const PROFILE_IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

export function validateProfileImage(file: File): string | null {
  if (!PROFILE_IMAGE_TYPES.has(file.type)) return "Choisissez une image JPG, PNG ou WebP.";
  if (file.size <= 0) return "Le fichier est vide.";
  if (file.size > MAX_PROFILE_IMAGE_BYTES) return "L’image ne peut pas dépasser 5 Mo.";
  return null;
}

export async function uploadProfileImage(userId: string, file: File, folder: "avatars" | "banners"): Promise<string> {
  const validationError = validateProfileImage(file);
  if (validationError) throw new Error(validationError);
  return uploadMedia(userId, file, folder);
}

function ownedMediaPath(userId: string, url: string): string | null {
  try {
    const pathname = new URL(url).pathname;
    const prefix = ["/storage/v1/object/sign/media/", "/storage/v1/object/public/media/"]
      .find((candidate) => pathname.startsWith(candidate));
    if (!prefix) return null;
    const path = decodeURIComponent(pathname.slice(prefix.length));
    return path.startsWith(`${userId}/`) ? path : null;
  } catch {
    return null;
  }
}

export async function removeProfileImage(userId: string, url: string): Promise<void> {
  const path = ownedMediaPath(userId, url);
  if (!path) return;
  const { error } = await supabase.storage.from("media").remove([path]);
  if (error) throw new Error("La suppression de l’ancienne image a échoué.");
}

import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export type CreatorSummary = {
  id: number;
  username: string;
  displayName: string;
  bio: string | null;
  avatarUrl: string | null;
  isVerified: boolean;
  followersCount: number;
};
export type HomeOverview = {
  creatorCount: number;
  publishedContentCount: number;
  recentlyJoined: CreatorSummary[];
};
export type SearchResult = {
  results: CreatorSummary[];
  total: number;
  page: number;
  nextPage: number | null;
};
export type PublicProfile = CreatorSummary & {
  bannerUrl: string | null;
  followingCount: number;
  publicationCount: number;
  isFollowing: boolean;
  isMine: boolean;
};
export type MyProfile = CreatorSummary & { bannerUrl: string | null };

export const USERNAME_PATTERN = /^[A-Za-z0-9_]{3,24}$/;

export const homeOverviewQuery = () =>
  queryOptions({
    queryKey: ["home-overview"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("home_overview");
      if (error) throw error;
      return data as unknown as HomeOverview;
    },
  });

export const searchProfilesQuery = (q: string, page = 1) =>
  queryOptions({
    queryKey: ["search-profiles", q, page],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("search_profiles", { q, page, page_size: 20 });
      if (error) throw error;
      return data as unknown as SearchResult;
    },
    enabled: q.length > 0,
  });

export const publicProfileQuery = (username: string, viewerId: string | null) =>
  queryOptions({
    queryKey: ["public-profile", username.toLowerCase(), viewerId],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("public_profile", { p_username: username });
      if (error) throw error;
      return (data as unknown as PublicProfile | null) ?? null;
    },
  });

export const myProfileQuery = (userId: string | null) =>
  queryOptions({
    queryKey: ["my-profile", userId],
    enabled: Boolean(userId),
    queryFn: async (): Promise<MyProfile | null> => {
      if (!userId) return null;
      const { data, error } = await supabase
        .from("profiles")
        .select("id, username, display_name, bio, avatar_url, banner_url, is_verified, status")
        .eq("user_id", userId)
        .eq("status", "active")
        .maybeSingle();
      if (error) throw error;
      if (!data) return null;
      const { count } = await supabase
        .from("follows")
        .select("id", { count: "exact", head: true })
        .eq("followed_profile_id", data.id);
      return {
        id: data.id,
        username: data.username,
        displayName: data.display_name,
        bio: data.bio,
        avatarUrl: data.avatar_url,
        bannerUrl: data.banner_url,
        isVerified: data.is_verified,
        followersCount: count ?? 0,
      };
    },
  });

export async function saveMyProfile(
  userId: string,
  input: { username: string; displayName: string; bio: string | null },
): Promise<{ username: string }> {
  const username = input.username.trim().toLowerCase();
  const displayName = input.displayName.trim();
  const bio = input.bio?.trim() || null;
  if (!USERNAME_PATTERN.test(username))
    throw new Error("Identifiant invalide (3–24 lettres, chiffres ou _).");
  if (!displayName) throw new Error("Le nom affiché est requis.");

  const { data: existing } = await supabase
    .from("profiles")
    .select("id")
    .eq("user_id", userId)
    .maybeSingle();
  const result = existing
    ? await supabase
        .from("profiles")
        .update({ username, display_name: displayName, bio })
        .eq("id", existing.id)
        .select("username")
        .single()
    : await supabase
        .from("profiles")
        .insert({ user_id: userId, username, display_name: displayName, bio })
        .select("username")
        .single();
  if (result.error) {
    if (result.error.code === "23505") throw new Error("Cet identifiant est déjà utilisé.");
    throw new Error("Le profil n’a pas pu être enregistré. Vérifiez les champs et réessayez.");
  }
  return result.data;
}

export async function saveMyProfileMedia(
  userId: string,
  media: { avatarUrl?: string; bannerUrl?: string },
): Promise<void> {
  const updates: { avatar_url?: string; banner_url?: string } = {};
  if (media.avatarUrl !== undefined) updates.avatar_url = media.avatarUrl;
  if (media.bannerUrl !== undefined) updates.banner_url = media.bannerUrl;
  if (!Object.keys(updates).length) return;

  const { error } = await supabase.from("profiles").update(updates).eq("user_id", userId);
  if (error) throw new Error("La photo du profil n’a pas pu être enregistrée.");
}

export async function setFollow(
  viewerProfileId: number,
  creatorProfileId: number,
  follow: boolean,
) {
  if (viewerProfileId === creatorProfileId)
    throw new Error("Vous ne pouvez pas suivre votre propre profil.");
  const { error } = follow
    ? await supabase
        .from("follows")
        .upsert(
          { follower_profile_id: viewerProfileId, followed_profile_id: creatorProfileId },
          { onConflict: "follower_profile_id,followed_profile_id", ignoreDuplicates: true },
        )
    : await supabase
        .from("follows")
        .delete()
        .eq("follower_profile_id", viewerProfileId)
        .eq("followed_profile_id", creatorProfileId);
  if (error) throw error;
}

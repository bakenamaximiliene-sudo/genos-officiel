import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export const AD_UNIT = "2464265";
export const adSocialQuery = (userId: string | null) => queryOptions({
  queryKey: ["ad-social", AD_UNIT, userId],
  queryFn: async () => {
    const { data, error } = await supabase.rpc("ad_social_counts", { _unit_id: AD_UNIT });
    if (error) throw error;
    const counts = data as { likes: number; comments: number } | null;
    const reaction = userId ? await supabase.from("ad_reactions").select("liked,saved").eq("unit_id", AD_UNIT).eq("user_id", userId).maybeSingle() : null;
    if (reaction?.error) throw reaction.error;
    return { likes: counts?.likes ?? 0, comments: counts?.comments ?? 0, liked: reaction?.data?.liked ?? false, saved: reaction?.data?.saved ?? false };
  },
});
export const adCommentsQuery = (enabled: boolean) => queryOptions({
  queryKey: ["ad-comments", AD_UNIT], enabled,
  queryFn: async () => {
    const { data, error } = await supabase.from("ad_comments").select("id,body,created_at,profile_id,creator:profiles(display_name,username,avatar_url)").eq("unit_id", AD_UNIT).order("created_at", { ascending: false }).limit(100);
    if (error) throw error;
    return data ?? [];
  },
});
export async function setAdReaction(userId: string, liked: boolean, saved: boolean) {
  const { error } = await supabase.from("ad_reactions").upsert({ unit_id: AD_UNIT, user_id: userId, liked, saved });
  if (error) throw error;
}
export async function addAdComment(profileId: number, body: string) {
  const { error } = await supabase.from("ad_comments").insert({ unit_id: AD_UNIT, profile_id: profileId, body: body.trim() });
  if (error) throw error;
}
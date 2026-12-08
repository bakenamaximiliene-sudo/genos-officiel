import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const createOfficialTestBoost = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({
    contentId: z.number().int().positive(),
    durationDays: z.number().int().min(2).max(38),
    episodeId: z.number().int().positive().nullable().optional(),
  }).parse(input))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const db = supabaseAdmin as any;
    const { data: official } = await db.from("profiles")
      .select("id")
      .eq("user_id", context.userId)
      .eq("is_official", true)
      .eq("status", "active")
      .maybeSingle();
    if (!official) throw new Error("Accès de test réservé au compte GENOS Official.");
    const { data: content } = await db.from("published_contents")
      .select("id")
      .eq("id", data.contentId)
      .eq("creator_profile_id", official.id)
      .eq("status", "published")
      .eq("rights_confirmed", true)
      .not("playback_url", "is", null)
      .neq("content_type", "post")
      .not("project_id", "is", null)
      .maybeSingle();
    if (!content) throw new Error("Cette vidéo GENOS Official n'est pas éligible au Boost.");
    const startsAt = new Date();
    const endsAt = new Date(startsAt.getTime() + data.durationDays * 24 * 60 * 60 * 1000);
    const { data: boost, error } = await db.from("movie_box_boosts").insert({
      owner_user_id: context.userId,
      content_id: content.id,
      episode_id: data.episodeId ?? null,
      duration_days: data.durationDays,
      currency: "USD",
      amount: 0,
      status: "active",
      payment_provider: "genos_official_test",
      starts_at: startsAt.toISOString(),
      ends_at: endsAt.toISOString(),
    }).select("id").single();
    if (error || !boost) throw new Error("Boost de test impossible à activer.");
    return { id: boost.id };
  });

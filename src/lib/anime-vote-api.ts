import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export type MonthlyAnimeVote = {
  event: null | {
    id: string;
    monthKey: string;
    title: string;
    leftName: string;
    leftImageUrl: string | null;
    leftTagline: string | null;
    rightName: string;
    rightImageUrl: string | null;
    rightTagline: string | null;
    startsAt: string;
    endsAt: string;
    resultsAt: string;
  };
  totalVotes: number;
  leftVotes: number;
  rightVotes: number;
  myVotes: number;
  remainingVotes: number;
  freeVotesRemaining: number;
  paidVotesBalance: number;
  status: "upcoming" | "open" | "closed";
};

export const monthlyAnimeVoteQuery = () =>
  queryOptions({
    queryKey: ["monthly-anime-vote"],
    queryFn: async (): Promise<MonthlyAnimeVote> => {
      const { data, error } = await (supabase as any).rpc("get_current_anime_vote");
      if (error) throw error;
      return data as MonthlyAnimeVote;
    },
    staleTime: 30_000,
    refetchInterval: 30_000,
  });

export async function castMonthlyAnimeVote(option: "left" | "right", count = 1) {
  const { data, error } = await (supabase as any).rpc("cast_monthly_anime_votes", { p_option_key: option, p_vote_count: count });
  if (error) throw new Error(error.message || "Votre vote n’a pas pu être enregistré.");
  return data as MonthlyAnimeVote;
}


export type AnimeVotePack = {
  votes: number;
  amount: number;
  currency: "XAF" | "USD";
  displayAmount: string;
};

export const animeVotePacksQuery = (userId?: string) =>
  queryOptions({
    queryKey: ["anime-vote-packs", userId],
    queryFn: async (): Promise<{ countryCode: string; currency: "XAF" | "USD"; packs: AnimeVotePack[] }> => {
      const { data, error } = await (supabase as any).functions.invoke("anime-vote-checkout", {
        body: { action: "catalog" },
      });
      if (error) throw new Error(error.message || "Impossible de charger les tarifs des votes.");
      if (data?.error) throw new Error("Les tarifs des votes sont temporairement indisponibles.");
      return data;
    },
    staleTime: 5 * 60_000,
    enabled: Boolean(userId),
  });

export async function createAnimeVoteCheckout(packVotes: number): Promise<{ checkoutUrl: string }> {
  const { data, error } = await (supabase as any).functions.invoke("anime-vote-checkout", {
    body: { packVotes },
  });
  if (error) throw new Error(error.message || "Impossible de démarrer le paiement.");
  if (data?.error) throw new Error("Le paiement n’a pas pu démarrer. Réessayez.");
  if (typeof data?.checkoutUrl !== "string") throw new Error("Le lien de paiement n’a pas été retourné.");
  return { checkoutUrl: data.checkoutUrl };
}

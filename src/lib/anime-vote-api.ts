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

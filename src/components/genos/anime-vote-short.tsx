import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { CalendarDays, Trophy, Vote } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/hooks/use-auth";
import { castMonthlyAnimeVote, monthlyAnimeVoteQuery } from "@/lib/anime-vote-api";
import { jikanAnimeQuery, jikanPoster } from "@/lib/jikan-api";

export function AnimeVoteShort() {
  const { user } = useAuth();
  const client = useQueryClient();
  const vote = useQuery(monthlyAnimeVoteQuery());
  const [sending, setSending] = useState<"left" | "right" | null>(null);
  const event = vote.data?.event;
  const left = useQuery({ ...jikanAnimeQuery(event?.leftName ?? ""), enabled: Boolean(event?.leftName) });
  const right = useQuery({ ...jikanAnimeQuery(event?.rightName ?? ""), enabled: Boolean(event?.rightName) });
  const leftImage = event?.leftImageUrl || jikanPoster(left.data);
  const rightImage = event?.rightImageUrl || jikanPoster(right.data);
  const data = vote.data;
  const canVote = Boolean(user && event && data?.status === "open" && (data.remainingVotes ?? 0) > 0);

  async function cast(option: "left" | "right") {
    if (!user) { toast.error("Connectez-vous pour voter."); return; }
    setSending(option);
    try {
      const updated = await castMonthlyAnimeVote(option);
      client.setQueryData(["monthly-anime-vote"], updated);
      await client.invalidateQueries({ queryKey: ["monthly-anime-vote"] });
      toast.success("Vote enregistré !");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Vote impossible.");
    } finally { setSending(null); }
  }

  return (
    <article className="shorts-reel anime-vote-short" data-anime-vote>
      <div className="anime-vote-short__backdrop" />
      <div className="anime-vote-short__content">
        <span className="anime-vote-short__eyebrow"><CalendarDays size={13} /> DUEL ANIME DU MOIS · GENOS</span>
        <div className="anime-vote-short__heading"><Trophy size={24} /><h2>{event?.title ?? "Le duel anime du mois"}</h2></div>
        {event ? (
          <>
            <p className="anime-vote-short__subtitle">Deux animés. Un seul gagnant. À vous de décider !</p>
            <div className="anime-vote-short__versus">
              <div className="anime-vote-short__choice">
                {leftImage ? <img src={leftImage} alt={event.leftName} /> : <div className="anime-vote-short__placeholder">?</div>}
                <strong>{event.leftName}</strong>
                <button disabled={!canVote || sending !== null} onClick={() => void cast("left")}>{sending === "left" ? "Vote…" : "VOTER"}</button>
                {user && data?.freeVotesRemaining === 0 && <a className="mt-2 block rounded-lg border border-violet-300/50 px-2 py-2 text-center text-[11px] font-bold tracking-wide text-violet-200 hover:bg-violet-500/15" href="/vote#vote-packs">AJOUTER DES VOTES</a>}
              </div>
              <span className="anime-vote-short__vs">VS</span>
              <div className="anime-vote-short__choice">
                {rightImage ? <img src={rightImage} alt={event.rightName} /> : <div className="anime-vote-short__placeholder">?</div>}
                <strong>{event.rightName}</strong>
                <button disabled={!canVote || sending !== null} onClick={() => void cast("right")}>{sending === "right" ? "Vote…" : "VOTER"}</button>
                {user && data?.freeVotesRemaining === 0 && <a className="mt-2 block rounded-lg border border-violet-300/50 px-2 py-2 text-center text-[11px] font-bold tracking-wide text-violet-200 hover:bg-violet-500/15" href="/vote#vote-packs">AJOUTER DES VOTES</a>}
              </div>
            </div>
            <div className="anime-vote-short__footer">
              <span><Vote size={14} /> {data?.totalVotes?.toLocaleString("fr-FR") ?? 0} votes</span>
              <span>{user ? `${data?.remainingVotes ?? 0} votes restants` : "Connectez-vous pour voter"}</span>
            </div>
          </>
        ) : (
          <p className="anime-vote-short__subtitle">{vote.isLoading ? "Chargement du duel…" : "GENOS prépare les deux animés du mois."}</p>
        )}
      </div>
    </article>
  );
}

import { Link } from "@tanstack/react-router";
import { ArrowRight, CalendarDays, Trophy } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { monthlyAnimeVoteQuery } from "@/lib/anime-vote-api";

export function AnimeVoteBanner({ placement = "home" }: { placement?: "home" | "movie" | "shorts" }) {
  const vote = useQuery(monthlyAnimeVoteQuery());
  const event = vote.data?.event;
  if (vote.isLoading || vote.isError || !event) return null;

  return (
    <Link
      to="/vote"
      className={`anime-vote-banner anime-vote-banner--${placement}`}
      aria-label={`Vote Anime du Mois : ${event.leftName} contre ${event.rightName}. Voter maintenant.`}
    >
      <div className="anime-vote-banner__trophy"><Trophy size={placement === "home" ? 25 : 20} /></div>
      <div className="anime-vote-banner__copy">
        <span><CalendarDays size={12} /> Vote Anime du Mois</span>
        <strong>{event.leftName} <i>VS</i> {event.rightName}</strong>
        <small>Qui mérite d’être le meilleur ?</small>
      </div>
      <div className="anime-vote-banner__faces">
        {event.leftImageUrl && <img src={event.leftImageUrl} alt="" loading="lazy" />}
        {event.rightImageUrl && <img src={event.rightImageUrl} alt="" loading="lazy" />}
      </div>
      <span className="anime-vote-banner__cta">Voter <ArrowRight size={14} /></span>
    </Link>
  );
}

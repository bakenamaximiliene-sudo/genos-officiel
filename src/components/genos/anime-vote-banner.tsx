import { Link } from "@tanstack/react-router";
import { ArrowRight, CalendarDays, Trophy } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { jikanAnimeQuery, jikanPoster, ONE_PIECE_POSTER_FALLBACK } from "@/lib/jikan-api";
import { monthlyAnimeVoteQuery } from "@/lib/anime-vote-api";

export function AnimeVoteBanner({ placement = "home" }: { placement?: "home" | "movie" | "shorts" }) {
  const vote = useQuery(monthlyAnimeVoteQuery());
  const event = vote.data?.event;
  const leftAnime = useQuery({ ...jikanAnimeQuery(event?.leftName ?? ""), enabled: Boolean(event?.leftName) });
  const rightAnime = useQuery({ ...jikanAnimeQuery(event?.rightName ?? ""), enabled: Boolean(event?.rightName) });
  const leftPoster = event?.leftImageUrl || jikanPoster(leftAnime.data);
  const rightPoster = event?.rightImageUrl || jikanPoster(rightAnime.data) || (event?.rightName.trim().toLowerCase() === "one piece" ? ONE_PIECE_POSTER_FALLBACK : null);
  const isUnavailable = vote.isError;
  const isPreparing = vote.isLoading || !event;

  const title = event
    ? `${event.leftName} VS ${event.rightName}`
    : isUnavailable
      ? "Le vote mensuel est momentanément indisponible"
      : "Le prochain duel arrive bientôt";

  return (
    <Link
      to="/vote"
      className={`anime-vote-banner anime-vote-banner--${placement}`}
      aria-label={event
        ? `Vote Anime du Mois : ${event.leftName} contre ${event.rightName}. Ouvrir le vote.`
        : "Ouvrir la page du Vote Anime du Mois"}
    >
      <div className="anime-vote-banner__trophy"><Trophy size={placement === "home" ? 25 : 20} /></div>
      <div className="anime-vote-banner__copy">
        <span><CalendarDays size={12} /> Vote Anime du Mois</span>
        <strong>{title}</strong>
        <small>{event
          ? "Choisissez votre anime préféré · Jusqu’à 11 votes par compte"
          : isUnavailable
            ? "Touchez pour réessayer et consulter les informations"
            : isPreparing
              ? "GENOS prépare les deux animés du mois"
              : "Découvrez le concours mensuel GENOS"}</small>
      </div>
      {event && (leftPoster || rightPoster) && (
        <div className="anime-vote-banner__faces">
          {leftPoster && <img src={leftPoster} alt="" loading="lazy" />}
          {rightPoster && <img src={rightPoster} alt="" loading="lazy" />}
        </div>
      )}
      <span className="anime-vote-banner__cta">{event ? "Voter" : "Voir"} <ArrowRight size={14} /></span>
    </Link>
  );
}

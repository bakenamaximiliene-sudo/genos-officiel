import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, CalendarDays, CheckCircle2, Clock3, Crown, LockKeyhole, Trophy } from "lucide-react";
import { toast } from "sonner";
import { Shell, seo } from "@/components/genos/ui";
import { useAuth } from "@/hooks/use-auth";
import { castMonthlyAnimeVote, monthlyAnimeVoteQuery } from "@/lib/anime-vote-api";
import { jikanAnimeQuery, jikanPoster, jikanSummary } from "@/lib/jikan-api";

export const Route = createFileRoute("/vote")({
  head: () => seo("Vote Anime du Mois — GENOS", "Choisissez votre anime préféré sur GENOS."),
  component: AnimeVotePage,
});

function AnimeVotePage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const vote = useQuery(monthlyAnimeVoteQuery());
  const [sending, setSending] = useState<"left" | "right" | null>(null);
  const data = vote.data;
  const event = data?.event;
  const leftAnime = useQuery({ ...jikanAnimeQuery(event?.leftName ?? ""), enabled: Boolean(event?.leftName) });
  const rightAnime = useQuery({ ...jikanAnimeQuery(event?.rightName ?? ""), enabled: Boolean(event?.rightName) });

  async function cast(option: "left" | "right") {
    if (!user) {
      toast.error("Connectez-vous pour participer au vote.");
      return;
    }
    setSending(option);
    try {
      const result = await castMonthlyAnimeVote(option);
      queryClient.setQueryData(["monthly-anime-vote"], result);
      await queryClient.invalidateQueries({ queryKey: ["monthly-anime-vote"] });
      toast.success("Votre vote a bien été enregistré !");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Vote impossible.");
    } finally {
      setSending(null);
    }
  }

  if (vote.isLoading) return <Shell reference><main className="shell py-16 text-center text-sm text-muted-foreground">Chargement du vote mensuel…</main></Shell>;
  if (vote.isError) return <Shell reference><main className="shell py-16 text-center"><p>Le vote est momentanément indisponible.</p><button className="mt-3 text-violet-300 underline" onClick={() => void vote.refetch()}>Réessayer</button></main></Shell>;
  if (!data || !event) return <Shell reference><main className="shell max-w-2xl py-16 text-center"><Trophy className="mx-auto mb-4 text-violet-400" size={42} /><h1 className="text-2xl font-extrabold">Vote Anime du Mois</h1><p className="mt-3 text-sm text-muted-foreground">GENOS prépare le prochain duel. Les deux animés sélectionnés seront annoncés ici.</p><Link to="/" className="mt-6 inline-flex items-center gap-2 text-sm text-violet-300"><ArrowLeft size={16} /> Retour à l’accueil</Link></main></Shell>;

  const total = data.totalVotes;
  const leftPercent = total ? Math.round((data.leftVotes / total) * 100) : 0;
  const rightPercent = total ? 100 - leftPercent : 0;
  const canVote = data.status === "open" && data.remainingVotes > 0;
  const end = new Date(event.endsAt);
  const results = new Date(event.resultsAt);

  return (
    <Shell reference>
      <main className="shell anime-vote-page">
        <Link to="/" className="anime-vote-back"><ArrowLeft size={17} /> Retour</Link>
        <section className="anime-vote-hero">
          <div className="anime-vote-hero__cup"><Trophy size={42} /></div>
          <div><span><CalendarDays size={13} /> ÉVÉNEMENT MENSUEL</span><h1>{event.title}</h1><p>Choisissez votre anime préféré parmi les deux sélectionnés par GENOS.</p></div>
          <strong>11 <small>votes / compte</small></strong>
        </section>

        <section className="anime-vote-duel">
          <AnimeOption name={event.leftName} tagline={event.leftTagline} image={event.leftImageUrl || jikanPoster(leftAnime.data)} details={jikanSummary(leftAnime.data)} synopsis={leftAnime.data?.synopsis ?? null} votes={data.leftVotes} percent={leftPercent} onVote={() => void cast("left")} disabled={!canVote || sending !== null} loading={sending === "left"} />
          <div className="anime-vote-vs">VS</div>
          <AnimeOption name={event.rightName} tagline={event.rightTagline} image={event.rightImageUrl || jikanPoster(rightAnime.data)} details={jikanSummary(rightAnime.data)} synopsis={rightAnime.data?.synopsis ?? null} votes={data.rightVotes} percent={rightPercent} onVote={() => void cast("right")} disabled={!canVote || sending !== null} loading={sending === "right"} />
        </section>

        <section className="anime-vote-quota">
          <div><strong>{data.remainingVotes}</strong><span>votes restants</span></div>
          <div className="anime-vote-quota__track"><span style={{ width: `${(data.myVotes / 11) * 100}%` }} /></div>
          <small>{data.myVotes} / 11 votes utilisés sur ce compte</small>
        </section>

        <section className="anime-vote-results">
          <div className="anime-vote-results__heading"><h2>Résultats du duel</h2><span><i /> Actualisés automatiquement</span></div>
          <VoteResult name={event.leftName} count={data.leftVotes} percent={leftPercent} />
          <VoteResult name={event.rightName} count={data.rightVotes} percent={rightPercent} />
          <p>{total.toLocaleString("fr-FR")} votes enregistrés</p>
        </section>

        <section className="anime-vote-notice">
          {data.status === "open" ? <><CheckCircle2 size={18} /><span>Le vote est ouvert jusqu’au {end.toLocaleDateString("fr-FR")}.</span></> : data.status === "upcoming" ? <><Clock3 size={18} /><span>Le vote ouvre le {new Date(event.startsAt).toLocaleDateString("fr-FR")}.</span></> : <><Crown size={18} /><span>Le vote est terminé. Résultats officiels le {results.toLocaleDateString("fr-FR")}.</span></>}
        </section>
        {data.myVotes > 0 && <section className="anime-vote-reward-notice"><div className="anime-vote-reward-notice__icon">🎁</div><div><strong>Récompense surprise GENOS : 20 gagnants !</strong><p>Après la clôture, 20 participants ayant utilisé plus de 11 votes seront tirés au sort. Récompenses possibles : badge bleu événement ou badge noir pendant 7 jours, Premium hebdomadaire offert ou mise en avant de 3 publications. Le tirage est aléatoire et chaque compte ne peut gagner qu’une fois.</p></div></section>}
        {!user && <p className="anime-vote-login"><LockKeyhole size={15} /> <Link to="/sign-in">Connectez-vous</Link> pour utiliser vos 11 votes mensuels.</p>}
      </main>
    </Shell>
  );
}

function AnimeOption({ name, tagline, image, details, synopsis, votes, percent, onVote, disabled, loading }: { name: string; tagline: string | null; image: string | null; details: string | null; synopsis: string | null; votes: number; percent: number; onVote: () => void; disabled: boolean; loading: boolean }) {
  return (
    <article className="anime-vote-option">
      <div className="anime-vote-option__poster">{image ? <img src={image} alt={name} /> : <div className="anime-vote-option__placeholder"><Trophy size={30} /></div>}<span>{percent}%</span></div>
      <div className="anime-vote-option__body"><h2>{name}</h2>{details && <p className="mb-2 text-xs text-violet-300">{details}</p>}{tagline && <p>{tagline}</p>}{synopsis && <p className="mt-2 line-clamp-4 text-xs leading-5 text-zinc-400">{synopsis}</p>}<small>{votes.toLocaleString("fr-FR")} votes</small><button type="button" onClick={onVote} disabled={disabled}>{loading ? "Enregistrement…" : "Voter pour " + name}</button></div>
    </article>
  );
}

function VoteResult({ name, count, percent }: { name: string; count: number; percent: number }) {
  return <div className="anime-vote-result"><div><strong>{name}</strong><b>{percent}% <small>({count.toLocaleString("fr-FR")})</small></b></div><span><i style={{ width: `${percent}%` }} /></span></div>;
}

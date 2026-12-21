import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, CalendarDays, CheckCircle2, Clock3, Crown, LockKeyhole, Trophy } from "lucide-react";
import { toast } from "sonner";
import { Shell, seo } from "@/components/genos/ui";
import { useAuth } from "@/hooks/use-auth";
import { animeVotePacksQuery, castMonthlyAnimeVote, createAnimeVoteCheckout, monthlyAnimeVoteQuery } from "@/lib/anime-vote-api";
import { jikanAnimeQuery, jikanPoster, jikanSummary, ONE_PIECE_POSTER_FALLBACK } from "@/lib/jikan-api";

export const Route = createFileRoute("/vote")({
  head: () => seo("Vote Anime du Mois — GENOS", "Choisissez votre anime préféré sur GENOS."),
  component: AnimeVotePage,
});

function AnimeVotePage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const vote = useQuery(monthlyAnimeVoteQuery());
  const packs = useQuery(animeVotePacksQuery(user?.id));
  const [buyingPack, setBuyingPack] = useState<number | null>(null);
  const [sending, setSending] = useState<"left" | "right" | null>(null);
  const [selectedOption, setSelectedOption] = useState<"left" | "right" | null>(null);
  const [voteCount, setVoteCount] = useState(1);
  const data = vote.data;
  const event = data?.event;
  const leftAnime = useQuery({ ...jikanAnimeQuery(event?.leftName ?? ""), enabled: Boolean(event?.leftName) });
  const rightAnime = useQuery({ ...jikanAnimeQuery(event?.rightName ?? ""), enabled: Boolean(event?.rightName) });

  function openVote(option: "left" | "right") {
    if (!user) { toast.error("Connectez-vous pour participer au vote."); return; }
    setSelectedOption(option);
    setVoteCount(1);
  }

  async function cast(option: "left" | "right", count: number) {
    if (!user) {
      toast.error("Connectez-vous pour participer au vote.");
      return;
    }
    setSending(option);
    try {
      const result = await castMonthlyAnimeVote(option, count);
      queryClient.setQueryData(["monthly-anime-vote"], result);
      await queryClient.invalidateQueries({ queryKey: ["monthly-anime-vote"] });
      setSelectedOption(null);
      toast.success(count === 1 ? "Votre vote a bien été enregistré !" : `${count} votes ont bien été enregistrés !`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Vote impossible.");
    } finally {
      setSending(null);
    }
  }

  async function buyPack(votes: number) {
    if (!user) { toast.error("Connectez-vous pour acheter des votes."); return; }
    setBuyingPack(votes);
    try {
      const { checkoutUrl } = await createAnimeVoteCheckout(votes);
      window.location.assign(checkoutUrl);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Le paiement n'a pas pu démarrer.");
      setBuyingPack(null);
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
          <strong>11 <small>votes gratuits / mois</small></strong>
        </section>

        <section className="anime-vote-duel">
          <AnimeOption name={event.leftName} tagline={event.leftTagline} image={event.leftImageUrl || jikanPoster(leftAnime.data)} details={jikanSummary(leftAnime.data)} synopsis={leftAnime.data?.synopsis ?? null} votes={data.leftVotes} percent={leftPercent} onVote={() => openVote("left")} disabled={!canVote || sending !== null} loading={sending === "left"} showAddVotes={data.freeVotesRemaining === 0} onAddVotes={() => document.getElementById("vote-packs")?.scrollIntoView({ behavior: "smooth", block: "center" })} />
          <div className="anime-vote-vs">VS</div>
          <AnimeOption name={event.rightName} tagline={event.rightTagline} image={event.rightImageUrl || jikanPoster(rightAnime.data) || (event.rightName.trim().toLowerCase() === "one piece" ? ONE_PIECE_POSTER_FALLBACK : null)} details={jikanSummary(rightAnime.data)} synopsis={rightAnime.data?.synopsis ?? null} votes={data.rightVotes} percent={rightPercent} onVote={() => openVote("right")} disabled={!canVote || sending !== null} loading={sending === "right"} showAddVotes={data.freeVotesRemaining === 0} onAddVotes={() => document.getElementById("vote-packs")?.scrollIntoView({ behavior: "smooth", block: "center" })} />
        </section>

        <section className="anime-vote-quota">
          <div><strong>{data.remainingVotes}</strong><span>votes disponibles au total</span></div>
          <div className="anime-vote-quota__track"><span style={{ width: `${((11 - data.freeVotesRemaining) / 11) * 100}%` }} /></div>
          <small>{data.freeVotesRemaining} vote(s) gratuit(s) restant(s) ce mois-ci · {data.paidVotesBalance} crédit(s) acheté(s)</small>
        </section>

        <section id="vote-packs" className="mt-6 rounded-2xl border border-violet-500/25 bg-[#151321] p-4 sm:p-5">
          <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-white">Acheter des votes supplémentaires</h2>
              <p className="mt-1 text-xs text-zinc-400">Vos 11 votes gratuits restent disponibles chaque mois. Les crédits achetés sont conservés sans expiration.</p>
            </div>
          </div>
          {!user ? (
            <p className="text-sm text-zinc-300"><Link to="/sign-in" className="text-violet-300 underline">Connectez-vous</Link> pour voir les packs et acheter des votes.</p>
          ) : packs.isLoading ? (
            <p className="text-sm text-zinc-400">Chargement des tarifs selon le pays de votre compte…</p>
          ) : packs.isError ? (
            <p className="text-sm text-amber-300">{packs.error instanceof Error ? packs.error.message : "Les tarifs sont indisponibles."}</p>
          ) : (
            <>
              <div className="mb-3 text-xs text-zinc-400">Tarif appliqué : {packs.data?.currency === "XAF" ? "Afrique" : "Hors Afrique"} · {packs.data?.currency}</div>
              <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                {packs.data?.packs.map((pack) => (
                  <article key={pack.votes} className="rounded-xl border border-white/10 bg-black/20 p-3">
                    <div className="text-xl font-extrabold text-white">{pack.votes.toLocaleString("fr-FR")}</div>
                    <div className="mb-3 text-xs text-zinc-400">votes supplémentaires</div>
                    <div className="mb-3 text-lg font-bold text-violet-300">{pack.displayAmount}</div>
                    <button
                      type="button"
                      disabled={buyingPack !== null}
                      onClick={() => void buyPack(pack.votes)}
                      className="w-full rounded-lg bg-violet-600 px-3 py-2.5 text-sm font-bold text-white disabled:opacity-50"
                    >
                      {buyingPack === pack.votes ? "Préparation…" : "Acheter"}
                    </button>
                  </article>
                ))}
              </div>
              <p className="mt-3 text-xs text-zinc-500">Après avoir appuyé sur Acheter, vous pourrez choisir votre moyen de paiement sur la page suivante.</p>
            </>
          )}
        </section>

        <section className="mt-6 rounded-2xl border border-violet-500/20 bg-[#151321] p-4 text-center text-sm text-violet-200">À cette occasion, de nombreux cadeaux vous attendent !</section>

        <section className="anime-vote-results">
          <div className="anime-vote-results__heading"><h2>Résultats du duel</h2><span><i /> Actualisés automatiquement</span></div>
          <VoteResult name={event.leftName} count={data.leftVotes} percent={leftPercent} />
          <VoteResult name={event.rightName} count={data.rightVotes} percent={rightPercent} />
          <p>{total.toLocaleString("fr-FR")} votes enregistrés</p>
        </section>

        <section className="anime-vote-notice">
          {data.status === "open" ? <><CheckCircle2 size={18} /><span>Le vote est ouvert jusqu’au {end.toLocaleDateString("fr-FR")}.</span></> : data.status === "upcoming" ? <><Clock3 size={18} /><span>Le vote ouvre le {new Date(event.startsAt).toLocaleDateString("fr-FR")}.</span></> : <><Crown size={18} /><span>Le vote est terminé. Résultats officiels le {results.toLocaleDateString("fr-FR")}.</span></>}
        </section>

        {selectedOption && <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/75 p-4" role="dialog" aria-modal="true" aria-labelledby="vote-count-title"><div className="w-full max-w-sm rounded-2xl border border-violet-500/30 bg-[#151321] p-5 shadow-2xl"><div className="mb-4 flex items-start justify-between gap-3"><div><h2 id="vote-count-title" className="text-lg font-bold text-white">Combien de votes ?</h2><p className="mt-1 text-xs text-zinc-400">Pour {selectedOption === "left" ? event.leftName : event.rightName}</p></div><button type="button" onClick={() => setSelectedOption(null)} className="rounded-lg px-2 py-1 text-zinc-400 hover:bg-white/10" aria-label="Fermer">✕</button></div><div className="mb-2 flex items-center justify-between"><span className="text-sm text-zinc-300">Nombre de votes</span><strong className="text-2xl text-violet-300">{voteCount}</strong></div><input aria-label="Nombre de votes à utiliser" type="range" min={1} max={Math.max(1,data.remainingVotes)} step={1} value={voteCount} onChange={(e)=>setVoteCount(Number(e.target.value))} className="w-full accent-violet-500" /><div className="mt-1 flex justify-between text-xs text-zinc-500"><span>1 vote</span><span>{data.remainingVotes} disponibles</span></div><p className="mt-3 text-xs text-zinc-400">Solde gratuit : {data.freeVotesRemaining} · Crédits achetés : {data.paidVotesBalance}. Les votes gratuits sont utilisés en premier.</p><div className="mt-5 grid grid-cols-2 gap-2"><button type="button" onClick={()=>setSelectedOption(null)} className="rounded-xl border border-white/15 px-3 py-3 text-sm text-zinc-200">Annuler</button><button type="button" disabled={sending!==null} onClick={()=>void cast(selectedOption,voteCount)} className="rounded-xl bg-violet-600 px-3 py-3 text-sm font-bold text-white disabled:opacity-50">{sending ? "Enregistrement…" : "Confirmer mon vote"}</button></div></div></div>}
        {!user && <p className="anime-vote-login"><LockKeyhole size={15} /> <Link to="/sign-in">Connectez-vous</Link> pour utiliser vos 11 votes mensuels.</p>}
      </main>
    </Shell>
  );
}

function AnimeOption({ name, tagline, image, details, synopsis, votes, percent, onVote, disabled, loading, showAddVotes, onAddVotes }: { name: string; tagline: string | null; image: string | null; details: string | null; synopsis: string | null; votes: number; percent: number; onVote: () => void; disabled: boolean; loading: boolean; showAddVotes: boolean; onAddVotes: () => void }) {
  return (
    <article className="anime-vote-option">
      <div className="anime-vote-option__poster">{image ? <img src={image} alt={name} /> : <div className="anime-vote-option__placeholder"><Trophy size={30} /></div>}<span>{percent}%</span></div>
      <div className="anime-vote-option__body"><h2>{name}</h2>{details && <p className="mb-2 text-xs text-violet-300">{details}</p>}{tagline && <p>{tagline}</p>}{synopsis && <p className="mt-2 line-clamp-4 text-xs leading-5 text-zinc-400">{synopsis}</p>}<small>{votes.toLocaleString("fr-FR")} votes</small><button type="button" onClick={onVote} disabled={disabled}>{loading ? "Enregistrement…" : "Voter pour " + name}</button>{showAddVotes && <button type="button" onClick={onAddVotes} className="mt-2 w-full rounded-lg border border-violet-400/50 px-3 py-2.5 text-sm font-bold text-violet-200 hover:bg-violet-500/15">Ajouter des votes</button>}</div>
    </article>
  );
}

function VoteResult({ name, count, percent }: { name: string; count: number; percent: number }) {
  return <div className="anime-vote-result"><div><strong>{name}</strong><b>{percent}% <small>({count.toLocaleString("fr-FR")})</small></b></div><span><i style={{ width: `${percent}%` }} /></span></div>;
}

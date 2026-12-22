import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { CalendarDays, ExternalLink, Tv } from "lucide-react";
import { tvmazeSearchQuery, tvmazeShowQuery, tvmazePlainText, type TvmazeShow } from "@/lib/tvmaze-api";

function TvmazeDetails({ show, onClose, language }: { show: TvmazeShow; onClose: () => void; language: "fr" | "en" }) {
  const details = useQuery(tvmazeShowQuery(show.id));
  const data = details.data ?? show;
  const episodes = data._embedded?.episodes ?? [];
  const seasons = data._embedded?.seasons ?? [];
  const summary = tvmazePlainText(data.summary);
  return (
    <div className="fixed inset-0 z-[100] flex items-end justify-center bg-black/80 p-0 backdrop-blur-sm sm:items-center sm:p-4" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section role="dialog" aria-modal="true" aria-label={data.name} className="max-h-[88dvh] w-full max-w-2xl overflow-y-auto rounded-t-3xl border border-white/10 bg-[#111018] p-5 text-white shadow-2xl sm:rounded-3xl">
        <div className="flex items-start gap-4">
          <div className="h-36 w-24 shrink-0 overflow-hidden rounded-xl bg-white/5">{data.image?.original || data.image?.medium ? <img src={data.image.original || data.image.medium || ""} alt="" className="h-full w-full object-cover" /> : <div className="flex h-full items-center justify-center text-zinc-600"><Tv size={24}/></div>}</div>
          <div className="min-w-0 flex-1"><p className="text-xs font-semibold uppercase tracking-[.16em] text-violet-300">{data.type || (language === "fr" ? "Programme" : "Show")}</p><h3 className="mt-1 text-2xl font-bold">{data.name}</h3><p className="mt-2 text-xs text-zinc-400">{[data.premiered?.slice(0,4), data.network?.name ?? data.webChannel?.name, data.runtime ? `${data.runtime} min` : null].filter(Boolean).join(" · ")}</p></div>
        </div>
        {details.isLoading ? <p className="py-8 text-sm text-zinc-400">{language === "fr" ? "Chargement des informations…" : "Loading details…"}</p> : details.isError ? <p className="py-5 text-sm text-amber-300">{language === "fr" ? "Détails indisponibles pour le moment." : "Details are temporarily unavailable."}</p> : <>
          {summary && <p className="mt-5 text-sm leading-6 text-zinc-300">{summary}</p>}
          <div className="mt-4 flex flex-wrap gap-2">{(data.genres ?? []).map((genre) => <span key={genre} className="rounded-full bg-violet-500/15 px-3 py-1 text-xs text-violet-200">{genre}</span>)}</div>
          <div className="mt-5 grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">{[[language === "fr" ? "Statut" : "Status", data.status], [language === "fr" ? "Première diffusion" : "Premier aired", data.premiered], [language === "fr" ? "Note" : "Rating", data.rating?.average]].map(([label, value]) => <div key={String(label)} className="rounded-xl bg-white/5 p-3"><span className="block text-xs text-zinc-500">{label}</span>{value ?? "—"}</div>)}</div>
          <h4 className="mt-6 font-semibold">{language === "fr" ? "Saisons" : "Seasons"} ({seasons.length})</h4>
          <div className="mt-2 flex flex-wrap gap-2">{seasons.map((season) => <span key={season.id} className="rounded-lg border border-white/10 px-3 py-2 text-xs">{language === "fr" ? "Saison" : "Season"} {season.number} · {season.episodeOrder ?? "?"} {language === "fr" ? "épisodes" : "episodes"}</span>)}</div>
          <h4 className="mt-6 font-semibold">{language === "fr" ? "Épisodes référencés" : "Listed episodes"} ({episodes.length})</h4>
          <div className="mt-2 max-h-64 space-y-2 overflow-y-auto">{episodes.slice(0, 100).map((episode) => <div key={episode.id} className="flex items-center justify-between gap-3 rounded-xl bg-white/5 p-3"><div className="min-w-0"><p className="truncate text-sm font-medium">{episode.name}</p><p className="text-xs text-zinc-500">{language === "fr" ? "Saison" : "Season"} {episode.season} · {language === "fr" ? "Épisode" : "Episode"} {episode.number ?? "—"} · {episode.airdate ?? "—"}</p></div><a href={episode.url} target="_blank" rel="noreferrer" className="shrink-0 text-violet-300" aria-label={language === "fr" ? "Voir la fiche de l’épisode" : "Open episode details"}><ExternalLink size={16}/></a></div>)}</div>
        </>}
        <div className="mt-6 border-t border-white/10 pt-3 text-right text-[10px] text-zinc-500">{language === "fr" ? "Source : " : "Source: "}<a href="https://www.tvmaze.com/" target="_blank" rel="noreferrer" className="underline underline-offset-2">TVmaze</a></div>
      </section>
    </div>
  );
}

export function TvmazeSearchResults({ query, language = "fr" }: { query: string; language?: "fr" | "en" }) {
  const [selected, setSelected] = useState<TvmazeShow | null>(null);
  const results = useQuery(tvmazeSearchQuery(query));
  const isFrench = language === "fr";
  if (query.trim().length < 2) return null;
  return (
    <section className="reference-section" aria-label={isFrench ? "Résultats du catalogue" : "Catalog results"}>
      <div className="reference-section-heading"><h2><Tv />{isFrench ? "Autres résultats du catalogue" : "More catalogue results"}</h2></div>
      {results.isFetching ? <p className="py-5 text-sm text-zinc-400">{isFrench ? "Recherche dans le catalogue…" : "Searching the catalogue…"}</p> : results.isError ? <p className="py-4 text-sm text-amber-300">{isFrench ? "Le catalogue externe est momentanément indisponible." : "External catalogue is temporarily unavailable."}</p> : results.data?.length ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {results.data.slice(0, 12).map((show) => (
            <button key={show.id} type="button" onClick={() => setSelected(show)} className="group min-w-0 overflow-hidden rounded-xl border border-white/10 bg-[#111018] text-left transition hover:border-violet-400/50">
              <div className="aspect-[2/3] overflow-hidden bg-white/5">{show.image?.medium ? <img src={show.image.medium} alt="" loading="lazy" className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]" /> : <div className="flex h-full items-center justify-center text-zinc-600"><Tv size={28}/></div>}</div>
              <div className="p-3"><h3 className="line-clamp-2 text-sm font-semibold text-white">{show.name}</h3><p className="mt-1 text-xs text-zinc-400">{[show.premiered?.slice(0,4), show.type, show.network?.name ?? show.webChannel?.name].filter(Boolean).join(" · ") || (isFrench ? "Catalogue" : "Catalogue")}</p><p className="mt-2 line-clamp-2 text-xs leading-5 text-zinc-400">{tvmazePlainText(show.summary) || (isFrench ? "Description non renseignée." : "No description available.")}</p></div>
            </button>
          ))}
        </div>
      ) : <p className="py-4 text-sm text-zinc-400">{isFrench ? "Aucun résultat externe trouvé." : "No external results found."}</p>}
      <p className="mt-3 text-[10px] text-zinc-500"><CalendarDays size={12} className="mr-1 inline"/>{isFrench ? "Fiches informatives uniquement ; les vidéos ne sont pas hébergées par cette source." : "Metadata only; videos are not hosted by this source."}</p>
      {selected && <TvmazeDetails show={selected} onClose={() => setSelected(null)} language={language}/>}
    </section>
  );
}

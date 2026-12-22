import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { CalendarDays, ExternalLink, Search, Tv, X } from "lucide-react";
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
        <div className="flex items-start justify-between gap-3"><div><p className="text-xs font-semibold uppercase tracking-[.18em] text-violet-300">TVmaze · {language === "fr" ? "Fiche émission" : "Show details"}</p><h3 className="mt-1 text-2xl font-bold">{data.name}</h3></div><button type="button" onClick={onClose} aria-label={language === "fr" ? "Fermer" : "Close"} className="rounded-full bg-white/10 p-2"><X size={18}/></button></div>
        {details.isLoading ? <p className="py-8 text-sm text-zinc-400">{language === "fr" ? "Chargement des saisons et épisodes…" : "Loading seasons and episodes…"}</p> : details.isError ? <p className="py-5 text-sm text-amber-300">{language === "fr" ? "Détails indisponibles pour le moment." : "Details are temporarily unavailable."}</p> : <>
          {summary && <p className="mt-4 text-sm leading-6 text-zinc-300">{summary}</p>}
          <div className="mt-4 flex flex-wrap gap-2">{(data.genres ?? []).map((genre) => <span key={genre} className="rounded-full bg-violet-500/15 px-3 py-1 text-xs text-violet-200">{genre}</span>)}</div>
          <div className="mt-5 grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">{[[language === "fr" ? "Statut" : "Status", data.status], [language === "fr" ? "Première diffusion" : "Premiered", data.premiered], [language === "fr" ? "Note TVmaze" : "TVmaze rating", data.rating?.average]].map(([label, value]) => <div key={String(label)} className="rounded-xl bg-white/5 p-3"><span className="block text-xs text-zinc-500">{label}</span>{value ?? "—"}</div>)}</div>
          <h4 className="mt-6 font-semibold">{language === "fr" ? "Saisons" : "Seasons"} ({seasons.length})</h4>
          <div className="mt-2 flex flex-wrap gap-2">{seasons.map((season) => <span key={season.id} className="rounded-lg border border-white/10 px-3 py-2 text-xs">{language === "fr" ? "Saison" : "Season"} {season.number} · {season.episodeOrder ?? "?"} {language === "fr" ? "épisodes" : "episodes"}</span>)}</div>
          <h4 className="mt-6 font-semibold">{language === "fr" ? "Épisodes référencés" : "Listed episodes"} ({episodes.length})</h4>
          <div className="mt-2 max-h-64 space-y-2 overflow-y-auto">{episodes.slice(0, 100).map((episode) => <div key={episode.id} className="flex items-center justify-between gap-3 rounded-xl bg-white/5 p-3"><div className="min-w-0"><p className="truncate text-sm font-medium">{episode.name}</p><p className="text-xs text-zinc-500">{language === "fr" ? "Saison" : "Season"} {episode.season} · {language === "fr" ? "Épisode" : "Episode"} {episode.number ?? "—"} · {episode.airdate ?? "—"}</p></div><a href={episode.url} target="_blank" rel="noreferrer" className="shrink-0 text-violet-300" aria-label={language === "fr" ? "Voir la fiche TVmaze" : "Open TVmaze episode"}><ExternalLink size={16}/></a></div>)}</div>
        </>}
        <p className="mt-5 text-xs text-zinc-500">Metadata provided by <a href="https://www.tvmaze.com/" target="_blank" rel="noreferrer" className="underline">TVmaze</a>. {language === "fr" ? "Les fiches ne donnent pas accès aux vidéos." : "Metadata does not provide video playback."}</p>
      </section>
    </div>
  );
}

export function TvmazeCatalog({ language = "fr" }: { language?: "fr" | "en" }) {
  const [input, setInput] = useState("");
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<TvmazeShow | null>(null);
  useEffect(() => { const timer = window.setTimeout(() => setQuery(input.trim()), 350); return () => window.clearTimeout(timer); }, [input]);
  const results = useQuery(tvmazeSearchQuery(query));
  const isFrench = language === "fr";
  return (
    <section className="my-7 rounded-2xl border border-violet-300/20 bg-gradient-to-br from-[#171126] to-[#0c0b12] p-4 sm:p-5">
      <div className="flex items-start gap-3"><span className="rounded-xl bg-violet-500/15 p-3 text-violet-300"><Tv size={22}/></span><div className="min-w-0 flex-1"><p className="text-[10px] font-semibold uppercase tracking-[.2em] text-violet-300">TVMAZE API</p><h2 className="mt-1 text-lg font-bold text-white">{isFrench ? "Émissions et séries du monde" : "TV shows from around the world"}</h2><p className="mt-1 text-xs leading-5 text-zinc-400">{isFrench ? "Rechercher des fiches, descriptions, affiches, saisons et épisodes." : "Search show details, descriptions, posters, seasons and episodes."}</p></div></div>
      <label className="mt-4 flex items-center gap-2 rounded-xl border border-white/10 bg-black/30 px-3 py-2.5"><Search size={17} className="text-zinc-500"/><input value={input} onChange={(event) => setInput(event.target.value)} placeholder={isFrench ? "Ex. Secret Story, novelas, séries africaines…" : "E.g. Secret Story, telenovelas, African series…"} className="min-w-0 flex-1 bg-transparent text-sm text-white outline-none placeholder:text-zinc-600"/></label>
      {query.length >= 2 && <div className="mt-4">{results.isFetching ? <p className="py-4 text-sm text-zinc-400">{isFrench ? "Recherche…" : "Searching…"}</p> : results.isError ? <p className="py-4 text-sm text-amber-300">{results.error instanceof Error ? results.error.message : (isFrench ? "Recherche indisponible." : "Search unavailable.")}</p> : results.data?.length ? <div className="grid gap-3 sm:grid-cols-2">{results.data.slice(0, 12).map((show) => <button key={show.id} type="button" onClick={() => setSelected(show)} className="flex min-w-0 gap-3 rounded-xl border border-white/10 bg-black/25 p-3 text-left transition hover:border-violet-400/50 hover:bg-white/5"><div className="h-24 w-16 shrink-0 overflow-hidden rounded-lg bg-white/5">{show.image?.medium ? <img src={show.image.medium} alt="" loading="lazy" className="h-full w-full object-cover"/> : <div className="flex h-full items-center justify-center text-zinc-600"><Tv size={22}/></div>}</div><div className="min-w-0 flex-1"><p className="line-clamp-2 font-semibold text-white">{show.name}</p><p className="mt-1 text-xs text-zinc-400">{[show.premiered?.slice(0,4), show.type, show.network?.name ?? show.webChannel?.name].filter(Boolean).join(" · ")}</p><p className="mt-2 line-clamp-3 text-xs leading-5 text-zinc-400">{tvmazePlainText(show.summary) || (isFrench ? "Description non renseignée." : "No description available.")}</p><p className="mt-2 text-[10px] text-violet-300">{isFrench ? "Voir les détails →" : "View details →"}</p></div></button>)}</div> : <p className="py-4 text-sm text-zinc-400">{isFrench ? "Aucune émission trouvée." : "No shows found."}</p>}</div>}
      <div className="mt-4 flex items-center justify-between gap-2 text-[10px] text-zinc-500"><span><CalendarDays size={12} className="mr-1 inline"/>{isFrench ? "Catalogue informatif · sans lecture vidéo" : "Metadata catalogue · no video playback"}</span><a href="https://www.tvmaze.com/" target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 underline">TVmaze <ExternalLink size={11}/></a></div>
      {selected && <TvmazeDetails show={selected} onClose={() => setSelected(null)} language={language}/>}
    </section>
  );
}

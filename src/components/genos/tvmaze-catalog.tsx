import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { CalendarDays, ExternalLink, Flame, Play, Search, Star, Tv } from "lucide-react";
import { ContentLink, Player } from "@/components/genos/content-tools";
import { supabase } from "@/integrations/supabase/client";
import type { ContentItem } from "@/lib/social-api";
import { searchAllVideoProviders, type ProviderVideo } from "@/lib/video-provider-search";
import { tvmazeSearchQuery, tvmazeShowQuery, tvmazeDiscoveryQuery, tvmazePlainText, type TvmazeShow } from "@/lib/tvmaze-api";

type ListedEpisode = {
  id: number;
  name: string;
  season: number;
  number: number | null;
  airdate: string | null;
  runtime: number | null;
  summary: string | null;
  url: string;
};

function EpisodeProviderSearch({ showName, episode, language, onPlay }: {
  showName: string;
  episode: ListedEpisode;
  language: "fr" | "en";
  onPlay: (video: ProviderVideo) => void;
}) {
  const [requested, setRequested] = useState(false);
  const query = [showName, `S${String(episode.season).padStart(2, "0")}E${String(episode.number ?? "").padStart(2, "0")}`, episode.name].filter(Boolean).join(" ");
  const search = useQuery({
    queryKey: ["tvmaze-multi-provider-search", episode.id, query],
    queryFn: ({ signal }) => searchAllVideoProviders(query, signal),
    enabled: requested,
    staleTime: 30 * 60 * 1000,
    retry: 1,
  });
  return <div className="mt-2">
    {!requested ? <button type="button" onClick={() => setRequested(true)} className="inline-flex items-center gap-1 rounded-lg border border-violet-400/30 px-2.5 py-1.5 text-[10px] font-semibold text-violet-200 hover:bg-violet-500/10"><Search size={12}/>{language === "fr" ? "Chercher chez tous les fournisseurs" : "Search all providers"}</button>
    : search.isLoading ? <p className="text-[10px] text-zinc-400">{language === "fr" ? "Recherche multi-catalogues en cours…" : "Searching video providers…"}</p>
    : search.isError ? <button type="button" onClick={() => void search.refetch()} className="text-[10px] text-amber-300 underline">{language === "fr" ? "Recherche impossible · Réessayer" : "Search failed · Retry"}</button>
    : search.data?.videos.length ? <div className="space-y-2 rounded-lg border border-white/10 bg-black/20 p-2">
      <p className="text-[10px] text-zinc-400">{language === "fr" ? `${search.data.videos.length} résultat(s) · vérifiez le titre et les droits avant lecture` : `${search.data.videos.length} results · verify title and rights before playback`}</p>
      {search.data.videos.slice(0, 8).map((video) => <div key={video.provider + video.id} className="flex items-center gap-2">
        {video.thumbnailUrl ? <img src={video.thumbnailUrl} alt="" className="h-10 w-7 rounded object-cover"/> : <div className="grid h-10 w-7 place-items-center rounded bg-white/5"><Tv size={13}/></div>}
        <div className="min-w-0 flex-1"><p className="truncate text-[10px] font-medium text-zinc-200">{video.title}</p><p className="truncate text-[9px] text-zinc-500">{video.provider} · {video.license}</p></div>
        <button type="button" onClick={() => onPlay(video)} className="inline-flex shrink-0 items-center gap-1 rounded-md bg-violet-600 px-2 py-1.5 text-[10px] font-semibold text-white"><Play size={11} fill="currentColor"/>{language === "fr" ? "Lire" : "Play"}</button>
        <a href={video.sourceUrl} target="_blank" rel="noreferrer" className="text-zinc-400" aria-label="Source"><ExternalLink size={13}/></a>
      </div>)}
      {search.data.errors.length > 0 && <p className="text-[9px] text-amber-300">{language === "fr" ? "Fournisseurs momentanément indisponibles : " : "Temporarily unavailable providers: "}{search.data.errors.join(", ")}</p>}
    </div>
    : <p className="text-[10px] text-zinc-500">{language === "fr" ? "Aucune vidéo trouvée dans les fournisseurs publics interrogés." : "No video found in the public providers queried."}</p>}
  </div>;
}

function TvmazeDetails({ show, onClose, language }: { show: TvmazeShow; onClose: () => void; language: "fr" | "en" }) {
  const details = useQuery(tvmazeShowQuery(show.id));
  const playableQuery = useQuery({
    queryKey: ["genos-tvmaze-playable-episodes", show.id],
    queryFn: async () => {
      const { data, error } = await supabase.functions.invoke("genos-content-bot", { body: { action: "public_search", tvmaze_show_id: show.id } });
      if (error) throw error;
      return data as { episodes: Array<{ id: number; title: string; playback_url: string; season_number: number | null; number: number; duration_seconds: number | null }> };
    },
    staleTime: 60_000,
  });
  const [playingUrl, setPlayingUrl] = useState<string | null>(null);
  const [playingSource, setPlayingSource] = useState<ProviderVideo | null>(null);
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
          {playingUrl && <div className="mt-5 overflow-hidden rounded-xl border border-violet-500/30 bg-black"><Player key={playingUrl} url={playingUrl} id={0} title={data.name} posterUrl={data.image?.original ?? data.image?.medium ?? null} contentType="film" trackingEnabled={false} allowDownload={false}/><button type="button" onClick={() => setPlayingUrl(null)} className="w-full px-3 py-2 text-left text-xs text-violet-200">{language === "fr" ? "Fermer le lecteur" : "Close player"}</button></div>}
          {playingSource && <div className="mt-5 overflow-hidden rounded-xl border border-violet-500/30 bg-black">{playingSource.playbackMode === "direct" ? <Player key={playingSource.playbackUrl} url={playingSource.playbackUrl} id={0} title={playingSource.title} posterUrl={playingSource.thumbnailUrl} contentType="film" trackingEnabled={false} allowDownload={false}/> : <iframe key={playingSource.playbackUrl} src={playingSource.playbackUrl} title={playingSource.title} allow="autoplay; fullscreen; picture-in-picture" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" className="aspect-video w-full border-0 bg-black"/>}<div className="flex flex-wrap items-center justify-between gap-2 p-3 text-[10px] text-zinc-400"><span>{playingSource.provider} · {playingSource.license} · {playingSource.attribution}</span><a href={playingSource.sourceUrl} target="_blank" rel="noreferrer" className="text-violet-300 underline">{language === "fr" ? "Voir la source et les conditions" : "View source and terms"}</a><button type="button" onClick={() => setPlayingSource(null)} className="text-violet-200">{language === "fr" ? "Fermer" : "Close"}</button></div></div>}
          <h4 className="mt-6 font-semibold">{language === "fr" ? "Saisons" : "Seasons"} ({seasons.length})</h4>
          <div className="mt-2 flex flex-wrap gap-2">{seasons.map((season) => <span key={season.id} className="rounded-lg border border-white/10 px-3 py-2 text-xs">{language === "fr" ? "Saison" : "Season"} {season.number} · {season.episodeOrder ?? "?"} {language === "fr" ? "épisodes" : "episodes"}</span>)}</div>
          <h4 className="mt-6 font-semibold">{language === "fr" ? "Épisodes référencés" : "Listed episodes"} ({episodes.length}) {playableQuery.data?.episodes?.length ? <span className="text-emerald-300">· {playableQuery.data.episodes.length} {language === "fr" ? "vidéo(s) GENOS disponible(s)" : "GENOS video(s) available"}</span> : null}</h4>
          <div className="mt-2 max-h-96 space-y-2 overflow-y-auto">{episodes.slice(0, 100).map((episode) => {
            const playable = playableQuery.data?.episodes?.find((item) => item.season_number === episode.season && item.number === episode.number);
            return <div key={episode.id} className="rounded-xl bg-white/5 p-3"><div className="flex items-center justify-between gap-3"><div className="min-w-0"><p className="truncate text-sm font-medium">{episode.name}</p><p className="text-xs text-zinc-500">{language === "fr" ? "Saison" : "Season"} {episode.season} · {language === "fr" ? "Épisode" : "Episode"} {episode.number ?? "—"} · {episode.airdate ?? "—"}</p></div><div className="flex shrink-0 items-center gap-2">{playable ? <button type="button" onClick={() => { setPlayingSource(null); setPlayingUrl(playable.playback_url); }} className="rounded-lg bg-violet-600 px-2.5 py-1.5 text-[11px] font-semibold text-white">{language === "fr" ? "Lire GENOS" : "Play GENOS"}</button> : null}<a href={episode.url} target="_blank" rel="noreferrer" className="text-violet-300" aria-label={language === "fr" ? "Voir la fiche de l’épisode" : "Open episode details"}><ExternalLink size={16}/></a></div></div><EpisodeProviderSearch showName={data.name} episode={episode} language={language} onPlay={(video) => { setPlayingUrl(null); setPlayingSource(video); }} /></div>;
          })}</div>
        </>}
        <div className="mt-6 border-t border-white/10 pt-3 text-right text-[10px] text-zinc-500">{language === "fr" ? "Informations et épisodes : " : "Information and episodes: "}<a href="https://www.tvmaze.com/" target="_blank" rel="noreferrer" className="underline underline-offset-2">TVmaze</a></div>
      </section>
    </div>
  );
}

export function TvmazeSearchResults({ query, creations, language = "fr" }: { query: string; creations: ContentItem[]; language?: "fr" | "en" }) {
  const [selected, setSelected] = useState<TvmazeShow | null>(null);
  const results = useQuery(tvmazeSearchQuery(query));
  const isFrench = language === "fr";
  const external = results.data ?? [];
  const mixed = Array.from({ length: Math.max(creations.length, external.length) }, (_, index) => [
    ...(creations[index] ? [{ kind: "creation" as const, item: creations[index] }] : []),
    ...(external[index] ? [{ kind: "external" as const, item: external[index] }] : []),
  ]).flat();

  if (query.trim().length < 2) return null;
  return (
    <section className="reference-section" aria-label={isFrench ? "Résultats Movie Box" : "Movie Box search results"}>
      {results.isFetching && <p className="mb-3 text-sm text-zinc-400">{isFrench ? "Recherche dans le catalogue mondial…" : "Searching the global catalogue…"}</p>}
      {results.isError && <p className="mb-3 text-xs text-zinc-500">{isFrench ? "Certaines fiches externes sont momentanément indisponibles." : "Some external catalogue entries are temporarily unavailable."}</p>}
      {mixed.length ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {mixed.map((entry) => entry.kind === "creation" ? (
            <ContentLink key={`creation-${entry.item.id}`} item={entry.item} className="group min-w-0 overflow-hidden rounded-xl border border-white/10 bg-[#111018] text-left transition hover:border-violet-400/50">
              <div className="aspect-[2/3] overflow-hidden bg-white/5">{entry.item.posterUrl || entry.item.imageUrl ? <img src={entry.item.posterUrl || entry.item.imageUrl || ""} alt="" loading="lazy" className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]" /> : <div className="flex h-full items-center justify-center text-zinc-600"><Tv size={28}/></div>}</div>
              <div className="p-3"><span className="text-[9px] font-semibold uppercase tracking-wider text-violet-300">{isFrench ? "Création GENOS" : "GENOS creation"}</span><h3 className="mt-1 line-clamp-2 text-sm font-semibold text-white">{entry.item.title}</h3><p className="mt-1 line-clamp-2 text-xs leading-5 text-zinc-400">{entry.item.synopsis || entry.item.creatorName}</p></div>
            </ContentLink>
          ) : (
            <button key={`tvmaze-${entry.item.id}`} type="button" onClick={() => setSelected(entry.item)} className="group min-w-0 overflow-hidden rounded-xl border border-white/10 bg-[#111018] text-left transition hover:border-violet-400/50">
              <div className="aspect-[2/3] overflow-hidden bg-white/5">{entry.item.image?.medium ? <img src={entry.item.image.medium} alt="" loading="lazy" className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]" /> : <div className="flex h-full items-center justify-center text-zinc-600"><Tv size={28}/></div>}</div>
              <div className="p-3"><span className="text-[9px] font-semibold uppercase tracking-wider text-zinc-500">{isFrench ? "Catalogue mondial · TVmaze" : "Global catalogue · TVmaze"}</span><h3 className="mt-1 line-clamp-2 text-sm font-semibold text-white">{entry.item.name}</h3><p className="mt-1 text-xs text-zinc-400">{[entry.item.premiered?.slice(0,4), entry.item.type, entry.item.network?.name ?? entry.item.webChannel?.name].filter(Boolean).join(" · ")}</p><p className="mt-2 line-clamp-2 text-xs leading-5 text-zinc-400">{tvmazePlainText(entry.item.summary) || (isFrench ? "Description non renseignée." : "No description available.")}</p></div>
            </button>
          ))}
        </div>
      ) : !results.isFetching && !creations.length ? <p className="py-4 text-sm text-zinc-400">{isFrench ? "Aucun film, série ou création trouvé." : "No films, shows or creations found."}</p> : null}
      {external.length > 0 && <p className="mt-3 text-[10px] text-zinc-500"><CalendarDays size={12} className="mr-1 inline"/>{isFrench ? "TVmaze fournit les fiches, saisons et épisodes. GENOS recherche ensuite les vidéos auprès de fournisseurs autorisés ; les résultats vidéo sont séparés des métadonnées." : "TVmaze provides show metadata, seasons and episodes. GENOS then searches authorized video providers; video results are separate from metadata."}</p>}
      {selected && <TvmazeDetails show={selected} onClose={() => setSelected(null)} language={language}/>}
    </section>
  );
}


function CatalogPoster({ src, alt }: { src?: string | null; alt: string }) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) return <div className="grid h-full w-full place-items-center bg-gradient-to-br from-[#211438] to-[#09080e] text-violet-300"><Tv size={28}/></div>;
  return <img src={src} alt={alt} loading="lazy" decoding="async" onError={() => setFailed(true)} className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.04]" />;
}

function TvmazeDiscoveryCard({ show, onSelect }: { show: TvmazeShow; onSelect: (show: TvmazeShow) => void }) {
  return (
    <button type="button" onClick={() => onSelect(show)} className="group w-[148px] shrink-0 overflow-hidden rounded-xl border border-white/10 bg-[#111018] text-left transition hover:border-violet-400/50 sm:w-[160px]">
      <div className="aspect-[2/3] overflow-hidden bg-white/5">
        <CatalogPoster src={show.image?.original || show.image?.medium} alt={show.name}/>
      </div>
      <div className="p-2.5">
        <h3 className="line-clamp-2 text-xs font-semibold text-white">{show.name}</h3>
        <p className="mt-1 text-[10px] text-zinc-400">{[show.premiered?.slice(0, 4), show.type].filter(Boolean).join(" · ")}</p>
        {show.rating?.average != null && <p className="mt-1 inline-flex items-center gap-1 text-[10px] text-amber-300"><Star size={10} fill="currentColor"/>{show.rating.average.toFixed(1)}/10</p>}
      </div>
    </button>
  );
}

type UnifiedShelfData = {
  key: string;
  title: string;
  icon: typeof Flame;
  external: TvmazeShow[];
  studio: ContentItem[];
};

function UnifiedShelf({ shelf, language, onSelectShow, onSelectVideo }: {
  shelf: UnifiedShelfData;
  language: "fr" | "en";
  onSelectShow: (show: TvmazeShow) => void;
  onSelectVideo: (video: ProviderVideo) => void;
}) {
  const providerSearch = useQuery({
    queryKey: ["moviebox-provider-shelf", shelf.key, shelf.external.slice(0, 2).map((show) => show.id)],
    queryFn: async ({ signal }) => {
      const results = await Promise.all(shelf.external.slice(0, 2).map((show) => searchAllVideoProviders(show.name, signal)));
      const unique = new Map<string, ProviderVideo>();
      for (const result of results) {
        for (const video of result.videos) unique.set(`${video.provider}:${video.id}`, video);
      }
      return [...unique.values()].slice(0, 8);
    },
    enabled: shelf.external.length > 0,
    staleTime: 30 * 60 * 1000,
    retry: 0,
  });
  const videos = providerSearch.data ?? [];
  const Icon = shelf.icon;
  return (
    <section className={`reference-section movie-box-shelf movie-box-shelf--${shelf.key}`}>
      <div className="reference-section-heading"><h2><Icon />{shelf.title}</h2><span className="text-[10px] text-zinc-500">{language === "fr" ? "GENOS Studio · TVmaze · Commons · PeerTube · NASA · LOC" : "GENOS Studio · TVmaze · Commons · PeerTube · NASA · LOC"}</span></div>
      <div className="flex gap-3 overflow-x-auto pb-3">
        {shelf.studio.map((item) => (
          <ContentLink key={`studio-${item.id}`} item={item} className="group w-[148px] shrink-0 overflow-hidden rounded-xl border border-white/10 bg-[#111018] text-left transition hover:border-violet-400/50 sm:w-[160px]">
            <div className="aspect-[2/3] overflow-hidden bg-white/5"><CatalogPoster src={item.posterUrl || item.imageUrl} alt={item.title}/></div>
            <div className="p-2.5"><span className="text-[9px] font-semibold uppercase tracking-wider text-violet-300">{language === "fr" ? "Création GENOS" : "GENOS creation"}</span><h3 className="mt-1 line-clamp-2 text-xs font-semibold text-white">{item.title}</h3><p className="mt-1 line-clamp-2 text-[10px] text-zinc-400">{item.creatorName}</p></div>
          </ContentLink>
        ))}
        {shelf.external.map((show) => <TvmazeDiscoveryCard key={`tvmaze-${show.id}`} show={show} onSelect={onSelectShow}/>)}
        {videos.map((video) => (
          <button key={`provider-${video.provider}-${video.id}`} type="button" onClick={() => onSelectVideo(video)} className="group w-[148px] shrink-0 overflow-hidden rounded-xl border border-white/10 bg-[#111018] text-left transition hover:border-violet-400/50 sm:w-[160px]">
            <div className="aspect-[2/3] overflow-hidden bg-white/5"><CatalogPoster src={video.thumbnailUrl} alt={video.title}/></div>
            <div className="p-2.5"><span className="text-[9px] font-semibold uppercase tracking-wider text-emerald-300">{video.provider}</span><h3 className="mt-1 line-clamp-2 text-xs font-semibold text-white">{video.title}</h3><p className="mt-1 line-clamp-2 text-[10px] text-zinc-400">{video.license}</p></div>
          </button>
        ))}
      </div>
      {providerSearch.isFetching && <p className="mt-1 text-[10px] text-zinc-500">{language === "fr" ? "Recherche de vidéos chez les fournisseurs…" : "Searching video providers…"}</p>}
      {!providerSearch.isFetching && !videos.length && <p className="mt-1 text-[10px] text-zinc-500">{language === "fr" ? "Aucune vidéo correspondante trouvée chez les fournisseurs pour le moment." : "No matching provider videos found yet."}</p>}
    </section>
  );
}

/**
 * Tendances et Populaires mélangent les créations GENOS, les fiches TVmaze et
 * les vidéos réellement trouvées chez les fournisseurs publics autorisés.
 */
export function TvmazeUnifiedShelves({ language = "fr", trendingStudioItems = [], popularStudioItems = [] }: {
  language?: "fr" | "en";
  trendingStudioItems?: ContentItem[];
  popularStudioItems?: ContentItem[];
}) {
  const [selected, setSelected] = useState<TvmazeShow | null>(null);
  const [selectedVideo, setSelectedVideo] = useState<ProviderVideo | null>(null);
  const discovery = useQuery(tvmazeDiscoveryQuery());
  const shows = discovery.data ?? [];
  const withPosters = shows.filter((show) => show.image?.original || show.image?.medium);
  const rated = withPosters.filter((show) => show.rating?.average != null);
  const popular = [...rated].sort((a, b) => (b.rating.average ?? 0) - (a.rating.average ?? 0)).slice(0, 12);
  const trending = [...withPosters]
    .filter((show) => show.premiered && new Date(show.premiered).getTime() >= Date.now() - 3 * 365 * 24 * 60 * 60 * 1000)
    .sort((a, b) => (b.rating?.average ?? 0) - (a.rating?.average ?? 0))
    .slice(0, 12);
  const shelves: UnifiedShelfData[] = [
    { key: "trending", title: language === "fr" ? "Tendances" : "Trending", icon: Flame, external: trending, studio: trendingStudioItems },
    { key: "popular", title: language === "fr" ? "Populaires" : "Popular", icon: Star, external: popular, studio: popularStudioItems },
  ];
  return (
    <>
      {discovery.isLoading ? <div className="reference-section flex gap-3 overflow-hidden"><div className="h-56 w-36 animate-pulse rounded-xl bg-white/5"/><div className="h-56 w-36 animate-pulse rounded-xl bg-white/5"/></div>
      : discovery.isError ? <p className="reference-section text-xs text-zinc-500">{language === "fr" ? "Le catalogue TVmaze est temporairement indisponible." : "TVmaze catalogue temporarily unavailable."} <button type="button" onClick={() => void discovery.refetch()} className="text-violet-300 underline">{language === "fr" ? "Réessayer" : "Retry"}</button></p>
      : shelves.map((shelf) => <UnifiedShelf key={shelf.key} shelf={shelf} language={language} onSelectShow={setSelected} onSelectVideo={setSelectedVideo}/>)}
      {selected && <TvmazeDetails show={selected} onClose={() => setSelected(null)} language={language}/>}
      {selectedVideo && <div className="fixed inset-0 z-[110] flex items-center justify-center bg-black/90 p-3 backdrop-blur-sm sm:p-6" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelectedVideo(null); }}>
        <section role="dialog" aria-modal="true" aria-label={selectedVideo.title} className="max-h-[94dvh] w-full max-w-4xl overflow-y-auto rounded-2xl border border-white/10 bg-[#111018] p-3 text-white sm:p-5">
          <div className="mb-3 flex items-start justify-between gap-3"><div className="min-w-0"><h3 className="line-clamp-2 text-lg font-bold">{selectedVideo.title}</h3><p className="text-xs text-zinc-400">{selectedVideo.provider}</p></div><button type="button" onClick={() => setSelectedVideo(null)} className="shrink-0 rounded-lg border border-white/10 px-3 py-2 text-xs text-violet-200">{language === "fr" ? "Fermer" : "Close"}</button></div>
          <div className="overflow-hidden rounded-xl bg-black">{selectedVideo.playbackMode === "direct" ? <Player url={selectedVideo.playbackUrl} id={0} title={selectedVideo.title} posterUrl={selectedVideo.thumbnailUrl} contentType="film" trackingEnabled={false} allowDownload={false}/> : <div className="aspect-video w-full"><iframe src={selectedVideo.playbackUrl} title={selectedVideo.title} allow="autoplay; fullscreen; picture-in-picture" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" className="h-full w-full border-0 bg-black"/></div>}</div>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-400"><span>{selectedVideo.license} · {selectedVideo.attribution}</span><a href={selectedVideo.sourceUrl} target="_blank" rel="noreferrer" className="text-violet-300 underline">{language === "fr" ? "Source et conditions" : "Source and terms"}</a></div>
        </section>
      </div>}
    </>
  );
}


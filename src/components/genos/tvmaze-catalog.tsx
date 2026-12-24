import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useInfiniteQuery } from "@tanstack/react-query";
import { useQuery } from "@tanstack/react-query";
import { ExternalLink, Flame, Search, Star, Tv } from "lucide-react";
import { ContentLink } from "@/components/genos/content-tools";
import { supabase } from "@/integrations/supabase/client";
import type { ContentItem } from "@/lib/social-api";
import { tvmazeSearchQuery, tvmazeShowQuery, tvmazeDiscoveryQuery, getTvmazeCategoryBatch, tvmazePlainText, type TvmazeShow, type TvmazeCategory } from "@/lib/tvmaze-api";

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
  const data = details.data ?? show;
  const episodes = data._embedded?.episodes ?? [];
  const seasons = data._embedded?.seasons ?? [];
  const summary = tvmazePlainText(data.summary);
  return (
    <div className="fixed inset-0 z-[100] flex items-end justify-center bg-black/80 p-0 backdrop-blur-sm sm:items-center sm:p-4" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section role="dialog" aria-modal="true" aria-label={data.name} className="max-h-[88dvh] w-full max-w-2xl overflow-y-auto rounded-t-3xl border border-white/10 bg-[#111018] p-5 text-white shadow-2xl sm:rounded-3xl">
        <div className="flex items-start gap-4">
          <div className="h-36 w-24 shrink-0 overflow-hidden rounded-xl bg-white/5">{data.image?.original || data.image?.medium ? <img src={data.image.original || data.image.medium || ""} alt={data.name} onError={(event) => { event.currentTarget.style.display = "none"; }} className="h-full w-full object-cover" /> : <div className="flex h-full items-center justify-center text-zinc-600"><Tv size={24}/></div>}</div>
          <div className="min-w-0 flex-1"><p className="text-xs font-semibold uppercase tracking-[.16em] text-violet-300">{data.type || (language === "fr" ? "Programme" : "Show")}</p><h3 className="mt-1 text-2xl font-bold">{data.name}</h3><p className="mt-2 text-xs text-zinc-400">{[data.premiered?.slice(0,4), data.network?.name ?? data.webChannel?.name, data.runtime ? `${data.runtime} min` : null].filter(Boolean).join(" · ")}</p></div>
        </div>
        {details.isLoading ? <p className="py-8 text-sm text-zinc-400">{language === "fr" ? "Chargement des informations…" : "Loading details…"}</p> : details.isError ? <p className="py-5 text-sm text-amber-300">{language === "fr" ? "Détails indisponibles pour le moment." : "Details are temporarily unavailable."}</p> : <>
          {summary && <p className="mt-5 text-sm leading-6 text-zinc-300">{summary}</p>}
          <div className="mt-4 flex flex-wrap gap-2">{(data.genres ?? []).map((genre) => <span key={genre} className="rounded-full bg-violet-500/15 px-3 py-1 text-xs text-violet-200">{genre}</span>)}</div>
          <div className="mt-5 grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">{[[language === "fr" ? "Statut" : "Status", data.status], [language === "fr" ? "Première diffusion" : "Premier aired", data.premiered], [language === "fr" ? "Note" : "Rating", data.rating?.average]].map(([label, value]) => <div key={String(label)} className="rounded-xl bg-white/5 p-3"><span className="block text-xs text-zinc-500">{label}</span>{value ?? "—"}</div>)}</div>
          <h4 className="mt-6 font-semibold">{language === "fr" ? "Saisons" : "Seasons"} ({seasons.length})</h4>
          <div className="mt-2 flex flex-wrap gap-2">{seasons.map((season) => <span key={season.id} className="rounded-lg border border-white/10 px-3 py-2 text-xs">{language === "fr" ? "Saison" : "Season"} {season.number} · {season.episodeOrder ?? "?"} {language === "fr" ? "épisodes" : "episodes"}</span>)}</div>
          <h4 className="mt-6 font-semibold">{language === "fr" ? "Épisodes référencés" : "Listed episodes"} ({episodes.length}) </h4>
          <div className="mt-2 max-h-96 space-y-2 overflow-y-auto">{episodes.slice(0, 100).map((episode) => {
            return <div key={episode.id} className="rounded-xl bg-white/5 p-3"><div className="flex items-center justify-between gap-3"><div className="min-w-0"><p className="truncate text-sm font-medium">{episode.name}</p><p className="text-xs text-zinc-500">{language === "fr" ? "Saison" : "Season"} {episode.season} · {language === "fr" ? "Épisode" : "Episode"} {episode.number ?? "—"} · {episode.airdate ?? "—"}</p></div><a href={episode.url} target="_blank" rel="noreferrer" className="text-violet-300" aria-label={language === "fr" ? "Voir la fiche de l’épisode sur TVmaze" : "Open episode details on TVmaze"}><ExternalLink size={16}/></a></div>{episode.summary && <p className="mt-2 line-clamp-3 text-xs leading-5 text-zinc-400">{tvmazePlainText(episode.summary)}</p>}</div>;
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
              <div className="aspect-[2/3] overflow-hidden bg-white/5"><CatalogPoster src={entry.item.posterUrl || entry.item.imageUrl} alt={entry.item.title}/></div>
              <div className="p-3"><span className="text-[9px] font-semibold uppercase tracking-wider text-violet-300">{isFrench ? "Création GENOS" : "GENOS creation"}</span><h3 className="mt-1 line-clamp-2 text-sm font-semibold text-white">{entry.item.title}</h3><p className="mt-1 line-clamp-2 text-xs leading-5 text-zinc-400">{entry.item.synopsis || entry.item.creatorName}</p></div>
            </ContentLink>
          ) : (
            <article key={`tvmaze-${entry.item.id}`} role="button" tabIndex={0} onClick={() => setSelected(entry.item)} onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); setSelected(entry.item); } }} className="group min-w-0 overflow-hidden rounded-xl border border-white/10 bg-[#111018] text-left transition hover:border-violet-400/50">
              <div className="aspect-[2/3] overflow-hidden bg-white/5"><CatalogPoster src={entry.item.image?.original || entry.item.image?.medium} alt={entry.item.name}/></div>
              <div className="p-3"><span className="text-[9px] font-semibold uppercase tracking-wider text-zinc-500">{isFrench ? "Catalogue mondial · TVmaze" : "Global catalogue · TVmaze"}</span><h3 className="mt-1 line-clamp-2 text-sm font-semibold text-white">{entry.item.name}</h3><p className="mt-1 text-xs text-zinc-400">{[entry.item.premiered?.slice(0,4), entry.item.type, entry.item.network?.name ?? entry.item.webChannel?.name].filter(Boolean).join(" · ")}</p><p className="mt-2 line-clamp-2 text-xs leading-5 text-zinc-400">{tvmazePlainText(entry.item.summary) || (isFrench ? "Description non renseignée." : "No description available.")}</p><Link to="/box-officiel" onClick={(event) => event.stopPropagation()} className="mt-3 inline-flex w-full items-center justify-center rounded-lg border border-violet-400/30 bg-violet-500/10 px-3 py-2 text-[11px] font-semibold text-violet-200 transition hover:bg-violet-500/20">{isFrench ? "Voir le Box officiel de GENOS" : "View GENOS Official Box"}</Link></div>
            </article>
          ))}
        </div>
      ) : !results.isFetching && !creations.length ? <p className="py-4 text-sm text-zinc-400">{isFrench ? "Aucun film, série ou création trouvé." : "No films, shows or creations found."}</p> : null}
      {external.length > 0 && <p className="mt-3 text-[10px] text-zinc-500">{isFrench ? "Fiches, affiches, descriptions, saisons et épisodes fournis par TVmaze." : "Show details, posters, descriptions, seasons and episodes provided by TVmaze."}</p>}
      {selected && <TvmazeDetails show={selected} onClose={() => setSelected(null)} language={language}/>}
    </section>
  );
}



/** Renders every TVmaze discovery as its own publication in the home feed. */
export function TvmazeHomeFeedInsert({ language = "fr" }: { language?: "fr" | "en" }) {
  const [selected, setSelected] = useState<TvmazeShow | null>(null);
  const [visibleCount, setVisibleCount] = useState(5);
  const results = useInfiniteQuery({
    queryKey: ["tvmaze-home-feed-discovery"],
    initialPageParam: 0,
    queryFn: ({ pageParam, signal }) => getTvmazeCategoryBatch("all", pageParam, signal),
    getNextPageParam: (lastPage) => lastPage.nextPage ?? undefined,
    staleTime: 30 * 60 * 1000,
    gcTime: 24 * 60 * 60 * 1000,
    retry: 1,
  });
  const shows = results.data?.pages.flatMap((page) => page.shows) ?? [];
  const visible = shows.slice(0, visibleCount);
  const french = language === "fr";

  async function showMore() {
    if (visibleCount < shows.length) {
      setVisibleCount((count) => count + 5);
      return;
    }
    if (results.hasNextPage) {
      const next = await results.fetchNextPage();
      if (next.data) setVisibleCount((count) => count + 5);
    }
  }

  return (
    <>
      {results.isLoading && Array.from({ length: 5 }, (_, index) => (
        <article key={`tvmaze-skeleton-${index}`} className="reference-feed-card animate-pulse">
          <div className="reference-feed-media bg-white/5" />
          <div className="reference-feed-copy"><div className="h-4 w-2/3 rounded bg-white/10" /><div className="mt-2 h-3 w-full rounded bg-white/5" /></div>
        </article>
      ))}
      {visible.map((show) => (
        <article key={`tvmaze-post-${show.id}`} className="reference-feed-card">
          <button type="button" onClick={() => setSelected(show)} className="reference-feed-post-link group w-full text-left">
            <div className="reference-feed-media relative">
              <CatalogPoster src={show.image?.original || show.image?.medium} alt={show.name} />
              <span className="absolute left-3 top-3 rounded-full border border-violet-300/30 bg-black/75 px-2.5 py-1 text-[10px] font-semibold text-violet-200">TVmaze</span>
            </div>
            <div className="reference-feed-copy">
              <h3>{show.name}</h3>
              <p className="reference-feed-synopsis">{tvmazePlainText(show.summary) || (french ? "Découvrez cette fiche du catalogue TVmaze." : "Discover this title from the TVmaze catalogue.")}</p>
            </div>
          </button>
          <div className="reference-feed-meta px-3 pb-3">
            <div className="reference-feed-creator">
              <span className="reference-feed-avatar"><span className="grid h-9 w-9 place-items-center rounded-full bg-violet-500/15 text-violet-300"><Tv size={16}/></span></span>
              <span className="reference-feed-creator-copy">
                <strong>TVmaze</strong>
                <span>{[show.type, show.premiered?.slice(0, 4), ...(show.genres ?? []).slice(0, 2)].filter(Boolean).join(" · ")}</span>
              </span>
            </div>
            <button type="button" onClick={() => setSelected(show)} className="text-xs font-semibold text-violet-300">{french ? "Voir la fiche" : "View details"}</button>
          </div>
        </article>
      ))}
      {results.isError && <p className="reference-feed-discovery text-sm text-zinc-400">{french ? "Les découvertes TVmaze sont momentanément indisponibles." : "TVmaze discoveries are temporarily unavailable."} <button type="button" onClick={() => void results.refetch()} className="text-violet-300 underline">{french ? "Réessayer" : "Retry"}</button></p>}
      {(visibleCount < shows.length || results.hasNextPage) && (
        <div className="reference-feed-discovery">
          <button type="button" className="reference-load-more w-full" onClick={() => void showMore()} disabled={results.isFetchingNextPage}>
            {results.isFetchingNextPage ? (french ? "Chargement…" : "Loading…") : (french ? "Afficher 5 autres publications TVmaze" : "Load 5 more TVmaze posts")}
          </button>
        </div>
      )}
      {selected && <TvmazeDetails show={selected} onClose={() => setSelected(null)} language={language}/>}
    </>
  );
}

function CatalogPoster({ src, alt }: { src?: string | null; alt: string }) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) return (
    <div className="relative flex h-full w-full flex-col items-center justify-end overflow-hidden bg-gradient-to-br from-[#35145f] via-[#17102b] to-[#09080e] p-3 text-center" role="img" aria-label={alt}>
      <div className="pointer-events-none absolute inset-0 opacity-45" style={{ background: "radial-gradient(ellipse at 50% 18%, rgba(139,92,246,.85), transparent 60%)" }} />
      <Tv size={26} className="relative mb-3 shrink-0 text-violet-200/80"/>
      <strong className="relative line-clamp-4 text-xs font-black leading-tight text-white drop-shadow-lg">{alt}</strong>
      <span className="relative mt-2 text-[8px] font-semibold uppercase tracking-[.18em] text-violet-200/75">GENOS MOVIE BOX</span>
    </div>
  );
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

function UnifiedShelf({ shelf, language, onSelectShow }: {
  shelf: UnifiedShelfData;
  language: "fr" | "en";
  onSelectShow: (show: TvmazeShow) => void;
}) {
  const Icon = shelf.icon;
  return (
    <section className={`reference-section movie-box-shelf movie-box-shelf--${shelf.key}`}>
      <div className="reference-section-heading"><h2><Icon />{shelf.title}</h2><span className="text-[10px] text-zinc-500">GENOS Studio · TVmaze</span></div>
      <div className="flex gap-3 overflow-x-auto pb-3">
        {shelf.studio.map((item) => (
          <ContentLink key={`studio-${item.id}`} item={item} className="group w-[148px] shrink-0 overflow-hidden rounded-xl border border-white/10 bg-[#111018] text-left transition hover:border-violet-400/50 sm:w-[160px]">
            <div className="aspect-[2/3] overflow-hidden bg-white/5"><CatalogPoster src={item.posterUrl || item.imageUrl} alt={item.title}/></div>
            <div className="p-2.5"><span className="text-[9px] font-semibold uppercase tracking-wider text-violet-300">{language === "fr" ? "Création GENOS" : "GENOS creation"}</span><h3 className="mt-1 line-clamp-2 text-xs font-semibold text-white">{item.title}</h3><p className="mt-1 line-clamp-2 text-[10px] text-zinc-400">{item.creatorName}</p></div>
          </ContentLink>
        ))}
        {shelf.external.map((show) => <TvmazeDiscoveryCard key={`tvmaze-${show.id}`} show={show} onSelect={onSelectShow}/>)}
      </div>
    </section>
  );
}

/**
 * Tendances et Populaires mélangent uniquement les créations GENOS et les fiches TVmaze.
 */
export function TvmazeUnifiedShelves({ language = "fr", trendingStudioItems = [], popularStudioItems = [] }: {
  language?: "fr" | "en";
  trendingStudioItems?: ContentItem[];
  popularStudioItems?: ContentItem[];
}) {
  const [selected, setSelected] = useState<TvmazeShow | null>(null);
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
      : shelves.map((shelf) => <UnifiedShelf key={shelf.key} shelf={shelf} language={language} onSelectShow={setSelected}/>)}
      {selected && <TvmazeDetails show={selected} onClose={() => setSelected(null)} language={language}/>}

    </>
  );
}



const categoryTitles: Record<TvmazeCategory, { fr: string; en: string }> = {
  all: { fr: "Catalogue TVmaze", en: "TVmaze catalogue" },
  film: { fr: "Films", en: "Films" },
  series: { fr: "Séries", en: "Series" },
  anime: { fr: "Animés et animation", en: "Anime and animation" },
  drama: { fr: "Drames", en: "Drama" },
  documentary: { fr: "Documentaires", en: "Documentaries" },
  action: { fr: "Action", en: "Action" }, adventure: { fr: "Aventure", en: "Adventure" },
  comedy: { fr: "Comédie", en: "Comedy" }, crime: { fr: "Policier", en: "Crime" },
  family: { fr: "Famille", en: "Family" }, fantasy: { fr: "Fantastique", en: "Fantasy" },
  history: { fr: "Histoire", en: "History" }, horror: { fr: "Horreur", en: "Horror" },
  music: { fr: "Musique", en: "Music" }, mystery: { fr: "Mystère", en: "Mystery" },
  romance: { fr: "Romance", en: "Romance" }, "science-fiction": { fr: "Science-fiction", en: "Science fiction" },
  sports: { fr: "Sport", en: "Sports" }, thriller: { fr: "Thriller", en: "Thriller" },
  war: { fr: "Guerre", en: "War" }, western: { fr: "Western", en: "Western" },
};

/** Loads matching TVmaze titles in batches instead of showing only the first discovery page. */
export function TvmazeCategoryResults({ category, language = "fr" }: {
  category: TvmazeCategory;
  language?: "fr" | "en";
}) {
  const [selected, setSelected] = useState<TvmazeShow | null>(null);
  const isFrench = language === "fr";
  const results = useInfiniteQuery({
    queryKey: ["tvmaze-category-results", category],
    initialPageParam: 0,
    queryFn: ({ pageParam, signal }) => getTvmazeCategoryBatch(category, pageParam, signal),
    getNextPageParam: (lastPage) => lastPage.nextPage ?? undefined,
    staleTime: 30 * 60 * 1000,
    gcTime: 24 * 60 * 60 * 1000,
    retry: 1,
  });
  const shows = results.data?.pages.flatMap((page) => page.shows) ?? [];
  const title = categoryTitles[category][isFrench ? "fr" : "en"];

  return (
    <section className="reference-section" aria-label={title}>
      <div className="reference-section-heading">
        <h2><Tv />{title}</h2>
        <span className="text-[10px] text-zinc-500">{shows.length} {isFrench ? "résultats chargés" : "results loaded"} · TVmaze</span>
      </div>
      {category === "film" ? (
        <p className="rounded-xl border border-white/10 bg-white/[.03] p-4 text-sm text-zinc-400">
          {isFrench
            ? "TVmaze référence principalement des séries et des programmes TV, pas un catalogue de films. Les films créés dans GENOS Studio restent affichés dans Movie Box."
            : "TVmaze primarily indexes TV shows and series, not a movie catalogue. Films created in GENOS Studio remain available in Movie Box."}
        </p>
      ) : results.isLoading ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
          {Array.from({ length: 12 }, (_, index) => <div key={index} className="aspect-[2/3] animate-pulse rounded-xl bg-white/5" />)}
        </div>
      ) : results.isError ? (
        <p className="text-sm text-zinc-400">
          {isFrench ? "Impossible de charger cette catégorie pour le moment." : "This category is temporarily unavailable."}{" "}
          <button type="button" onClick={() => void results.refetch()} className="text-violet-300 underline">{isFrench ? "Réessayer" : "Retry"}</button>
        </p>
      ) : shows.length ? (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5 xl:grid-cols-6">
            {shows.map((show) => (
              <button key={show.id} type="button" onClick={() => setSelected(show)} className="group min-w-0 overflow-hidden rounded-xl border border-white/10 bg-[#111018] text-left transition hover:border-violet-400/50">
                <div className="aspect-[2/3] overflow-hidden bg-white/5"><CatalogPoster src={show.image?.original || show.image?.medium} alt={show.name} /></div>
                <div className="p-3">
                  <h3 className="line-clamp-2 text-sm font-semibold text-white">{show.name}</h3>
                  <p className="mt-1 text-xs text-zinc-400">{[show.premiered?.slice(0, 4), show.type].filter(Boolean).join(" · ")}</p>
                  <p className="mt-1 line-clamp-2 text-xs text-zinc-500">{show.genres?.join(" · ")}</p>
                </div>
              </button>
            ))}
          </div>
          {results.hasNextPage && (
            <button type="button" className="reference-load-more mt-5" onClick={() => void results.fetchNextPage()} disabled={results.isFetchingNextPage}>
              {results.isFetchingNextPage ? (isFrench ? "Recherche d'autres résultats…" : "Finding more results…") : (isFrench ? "Afficher plus de résultats" : "Load more results")}
            </button>
          )}
        </>
      ) : (
        <p className="py-4 text-sm text-zinc-400">{isFrench ? "Aucun programme trouvé dans cette catégorie." : "No shows found in this category."}</p>
      )}
      {selected && <TvmazeDetails show={selected} onClose={() => setSelected(null)} language={language} />}
    </section>
  );
}

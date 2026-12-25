import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Clapperboard, Play, Tv } from "lucide-react";
import { Shell, seo } from "@/components/genos/ui";
import { TvmazeCategoryResults, TvmazeSearchResults, TvmazeHomeFeedInsert } from "@/components/genos/tvmaze-catalog";
import { AniListTrendingShelf } from "@/components/genos/anilist-catalog";
import { ContentSearchBar } from "@/components/genos/content-search";
import { useLanguage } from "@/lib/language";
import type { TvmazeCategory } from "@/lib/tvmaze-api";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/box-officiel")({
  head: () => seo("Box officiel — GENOS", "Émissions, documentaires et séries autorisés, classés par saisons et épisodes."),
  component: OfficialBox,
});

type OfficialContent = {
  id: number; title: string; synopsis: string; content_type: string; poster_path: string | null;
  image_url: string | null; playback_url: string | null; genre: string | null; duration_seconds: number | null;
  tvmaze_show_id: number | null; published_at: string | null;
};
type OfficialEpisode = {
  id: number; content_id: number; number: number; title: string; playback_url: string;
  duration_seconds: number | null; season_number: number | null; source_url: string | null;
  license_name: string | null; attribution: string | null;
};
type CatalogResponse = { contents: OfficialContent[]; episodes: OfficialEpisode[] };

const tvmazeGenres: Array<{ id: TvmazeCategory; fr: string; en: string }> = [
  { id: "all", fr: "Tout", en: "All" },
  { id: "series", fr: "Séries", en: "Series" },
  { id: "anime", fr: "Animé", en: "Anime" },
  { id: "drama", fr: "Drame", en: "Drama" },
  { id: "documentary", fr: "Documentaire", en: "Documentary" },
  { id: "action", fr: "Action", en: "Action" },
  { id: "adventure", fr: "Aventure", en: "Adventure" },
  { id: "comedy", fr: "Comédie", en: "Comedy" },
  { id: "crime", fr: "Policier", en: "Crime" },
  { id: "family", fr: "Famille", en: "Family" },
  { id: "fantasy", fr: "Fantastique", en: "Fantasy" },
  { id: "history", fr: "Histoire", en: "History" },
  { id: "horror", fr: "Horreur", en: "Horror" },
  { id: "music", fr: "Musique", en: "Music" },
  { id: "mystery", fr: "Mystère", en: "Mystery" },
  { id: "romance", fr: "Romance", en: "Romance" },
  { id: "science-fiction", fr: "Science-fiction", en: "Science fiction" },
  { id: "sports", fr: "Sport", en: "Sports" },
  { id: "thriller", fr: "Thriller", en: "Thriller" },
  { id: "war", fr: "Guerre", en: "War" },
  { id: "western", fr: "Western", en: "Western" },
];

function OfficialBox() {
  const { language } = useLanguage();
  const isFrench = language === "fr";
  const [tvmazeCategory, setTvmazeCategory] = useState<TvmazeCategory>("all");
  const [searchText, setSearchText] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  useEffect(() => {
    const timer = window.setTimeout(() => setSearchQuery(searchText.trim()), 250);
    return () => window.clearTimeout(timer);
  }, [searchText]);
  const [playing, setPlaying] = useState<{ url: string; title: string } | null>(null);
  const catalog = useQuery({
    queryKey: ["genos-official-box-catalog"],
    queryFn: async () => {
      const { data, error } = await supabase.functions.invoke("genos-content-bot", { body: { action: "public_catalog", target_box: "box_officiel" } });
      if (error) throw error;
      return data as CatalogResponse;
    },
    staleTime: 60_000,
  });
  const contents = catalog.data?.contents ?? [];
  const episodes = catalog.data?.episodes ?? [];

  return (
    <Shell reference>
      <main className="shell reference-content min-h-screen pb-24 text-white">
        <header className="relative mb-6 overflow-hidden rounded-3xl border border-violet-500/20 bg-gradient-to-br from-[#211039] via-[#110e1d] to-[#080710] p-6 sm:p-9">
          <div className="relative z-10 max-w-2xl">
            <span className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[.2em] text-violet-300"><Clapperboard size={15}/>GENOS</span>
            <h1 className="mt-3 text-3xl font-black sm:text-5xl">Box officiel</h1>
            <p className="mt-3 max-w-xl text-sm leading-6 text-slate-300">Catalogue officiel : séries, émissions, documentaires et animés. Consultez les fiches, genres, saisons et épisodes référencés.</p>
          </div>
          <Tv className="absolute -bottom-8 -right-5 h-48 w-48 text-white/[.04]" />
        </header>


        <section className="mb-8 space-y-4" aria-label={isFrench ? "Fil de découverte Box officiel" : "Official Box discovery feed"}>
          <div>
            <h2 className="text-xl font-black">{isFrench ? "Fil officiel · À découvrir" : "Official feed · Discover"}</h2>
            <p className="mt-1 text-xs leading-5 text-slate-400">{isFrench ? "Un fil de découvertes TVmaze, avec affiches, résumés et fiches détaillées. Les animés tendance d’AniList sont présentés juste après." : "A TVmaze discovery feed with posters, summaries and detailed listings. AniList trending anime follows below."}</p>
          </div>
          <div className="space-y-4">
            <TvmazeHomeFeedInsert language={language} />
          </div>
        </section>

        <section className="mb-8 space-y-4">
          <div>
            <h2 className="text-xl font-black">{isFrench ? "Catalogue TVmaze" : "TVmaze catalogue"}</h2>
            <p className="mt-1 text-xs leading-5 text-slate-400">{isFrench ? "Recherchez des programmes et explorez les genres, saisons et épisodes référencés par TVmaze." : "Search shows and explore genres, seasons and episodes indexed by TVmaze."}</p>
          </div>
          <ContentSearchBar value={searchText} onChange={setSearchText} />
          {!searchQuery && <div className="flex gap-2 overflow-x-auto pb-2" role="group" aria-label={isFrench ? "Genres TVmaze" : "TVmaze genres"}>
            {tvmazeGenres.map((genre) => <button key={genre.id} type="button" aria-pressed={tvmazeCategory === genre.id} onClick={() => setTvmazeCategory(genre.id)} className={`shrink-0 rounded-full border px-3 py-2 text-xs font-semibold transition ${tvmazeCategory === genre.id ? "border-violet-400 bg-violet-500/20 text-violet-100" : "border-white/10 bg-white/[.03] text-slate-400 hover:border-violet-400/40"}`}>{isFrench ? genre.fr : genre.en}</button>)}
          </div>}
          {searchQuery.length >= 2
            ? <TvmazeSearchResults query={searchQuery} creations={[]} language={language} />
            : searchQuery.length === 1
              ? <p className="text-xs text-slate-500">{isFrench ? "Saisissez au moins 2 caractères." : "Enter at least 2 characters."}</p>
              : <TvmazeCategoryResults category={tvmazeCategory} language={language} />}
        </section>

        <section className="mb-8 space-y-4">
          <div><h2 className="text-xl font-black">{isFrench ? "Catalogue des animés" : "Anime catalogue"}</h2><p className="mt-1 text-xs leading-5 text-slate-400">{isFrench ? "Découvrez les animés populaires et tendance référencés par AniList." : "Discover popular and trending anime indexed by AniList."}</p></div>
          <AniListTrendingShelf language={language} />
        </section>

        {playing && <section className="mb-6 overflow-hidden rounded-2xl border border-violet-500/30 bg-black">
          <div className="flex items-center justify-between gap-3 p-3"><h2 className="truncate text-sm font-semibold">{playing.title}</h2><button type="button" onClick={() => setPlaying(null)} className="rounded-lg bg-white/10 px-3 py-1.5 text-xs">Fermer</button></div>
          <video key={playing.url} src={playing.url} controls autoPlay playsInline className="max-h-[65vh] w-full bg-black"/>
        </section>}

        {catalog.isLoading ? <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">{Array.from({length:8},(_,i)=><div key={i} className="aspect-[2/3] animate-pulse rounded-2xl bg-white/5"/>)}</div>
          : catalog.isError ? <div role="alert" className="rounded-2xl border border-red-500/20 bg-red-500/5 p-5 text-sm text-red-200">Le catalogue Box officiel n’a pas pu charger. Réessayez dans un instant.<button type="button" onClick={() => void catalog.refetch()} className="ml-3 underline">Réessayer</button></div>
          : contents.length ? <div className="movie-box-feed">
            {contents.map(content => {
              const contentEpisodes = episodes.filter(episode => episode.content_id === content.id);
              const seasons = Array.from(new Set(contentEpisodes.map(episode => episode.season_number ?? 1))).sort((a,b)=>a-b);
              return <article key={content.id} className="reference-feed-card movie-box-post-card overflow-hidden">
                <button type="button" onClick={() => content.playback_url && setPlaying({url:content.playback_url,title:content.title})} className="reference-feed-post-link block w-full text-left">
                  <div className="reference-feed-media relative aspect-[2/3] w-full overflow-hidden bg-black">
                    {content.poster_path || content.image_url ? <img src={content.poster_path || content.image_url || ""} alt={content.title} loading="lazy" decoding="async" className="h-full w-full object-contain"/> : <div className="grid h-full w-full place-items-center bg-gradient-to-br from-[#31145e] via-[#17102b] to-[#08070d] text-violet-300/80"><Tv size={40}/></div>}
                    <span className="absolute bottom-2 left-2 rounded-full bg-black/80 px-2.5 py-1 text-[10px] font-semibold text-violet-200">{content.genre || "Programme"}</span>
                    {content.playback_url && <span className="absolute inset-0 grid place-items-center"><span className="grid h-12 w-12 place-items-center rounded-full bg-black/70 text-white"><Play size={20} fill="currentColor"/></span></span>}
                  </div>
                  <div className="reference-feed-copy px-2 py-2">
                    <h2 className="line-clamp-2 text-sm font-semibold leading-snug">{content.title}</h2>
                    <p className="mt-1 line-clamp-2 text-[11px] leading-4 text-slate-400">{content.synopsis || "Description non disponible."}</p>
                    {contentEpisodes.length > 0 && <p className="mt-2 text-[10px] font-semibold text-violet-300">{seasons.length} saison(s) · {contentEpisodes.length} épisode(s)</p>}
                  </div>
                </button>
                {contentEpisodes.length > 0 && <details className="border-t border-white/10 px-2 py-2">
                  <summary className="cursor-pointer text-[11px] font-semibold text-violet-200">Voir les saisons et épisodes</summary>
                  <div className="mt-3 space-y-3">
                    {seasons.map(season => <div key={season} className="space-y-1.5">
                      <p className="text-[11px] font-bold text-slate-300">Saison {season}</p>
                      {contentEpisodes.filter(episode => (episode.season_number ?? 1) === season).map(episode => <button key={episode.id} type="button" onClick={() => setPlaying({url:episode.playback_url,title:`${content.title} · S${season}E${episode.number} · ${episode.title}`})} className="flex w-full items-center justify-between gap-2 rounded-lg bg-white/5 px-2.5 py-2 text-left text-[11px] hover:bg-violet-500/15"><span className="min-w-0 truncate">E{episode.number} · {episode.title}</span><Play size={12} className="shrink-0 text-violet-300"/></button>)}
                    </div>)}
                  </div>
                </details>}
              </article>;
            })}
          </div>
          : <div className="rounded-2xl border border-white/10 bg-[#11101b] px-5 py-14 text-center"><Tv className="mx-auto mb-3 text-slate-500" size={34}/><h2 className="text-lg font-bold">Le catalogue arrive</h2><p className="mx-auto mt-2 max-w-md text-sm text-slate-400">Les programmes apparaîtront ici dès que GENOS aura validé leurs vidéos et leurs droits de diffusion.</p></div>}
      </main>
    </Shell>
  );
}

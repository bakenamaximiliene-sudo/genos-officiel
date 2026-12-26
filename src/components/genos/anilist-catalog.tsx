import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Flame, Star, Tv } from "lucide-react";
import { anilistPlainText, anilistTrendingQuery, type AniListMedia } from "@/lib/anilist-api";

function AnimePoster({ media }: { media: AniListMedia }) {
  const [failed, setFailed] = useState(false);
  const src = media.coverImage.extraLarge || media.coverImage.large;
  if (!src || failed) return <div className="grid h-full w-full place-items-center bg-gradient-to-br from-[#211438] to-[#09080e] text-violet-300"><Tv size={28}/></div>;
  return <img src={src} alt={media.title.english || media.title.romaji || "Anime"} loading="lazy" decoding="async" onError={() => setFailed(true)} className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.04]" />;
}

function AnimeDetails({ media, onClose, language }: { media: AniListMedia; onClose: () => void; language: "fr" | "en" }) {
  const title = media.title.english || media.title.romaji || media.title.native || "Anime";
  const description = anilistPlainText(media.description);
  return (
    <div className="fixed inset-0 z-[100] flex items-end justify-center bg-black/80 p-0 backdrop-blur-sm sm:items-center sm:p-4" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section role="dialog" aria-modal="true" aria-label={title} className="max-h-[88dvh] w-full max-w-2xl overflow-y-auto rounded-t-3xl border border-white/10 bg-[#111018] p-5 text-white shadow-2xl sm:rounded-3xl">
        <div className="flex items-start gap-4">
          <div className="h-36 w-24 shrink-0 overflow-hidden rounded-xl bg-white/5"><AnimePoster media={media}/></div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold uppercase tracking-[.16em] text-violet-300">AniList · {media.format || "ANIME"}</p>
            <h3 className="mt-1 text-2xl font-bold">{title}</h3>
            {media.title.native && <p className="mt-1 text-sm text-zinc-400">{media.title.native}</p>}
            <p className="mt-2 text-xs text-zinc-400">{[media.seasonYear, media.episodes ? `${media.episodes} ${language === "fr" ? "épisodes" : "episodes"}` : null, media.status].filter(Boolean).join(" · ")}</p>
            {media.averageScore != null && <p className="mt-2 inline-flex items-center gap-1 text-xs text-amber-300"><Star size={13} fill="currentColor"/>{(media.averageScore / 10).toFixed(1)}/10</p>}
          </div>
        </div>
        {description && <p className="mt-5 text-sm leading-6 text-zinc-300">{description}</p>}
        <div className="mt-4 flex flex-wrap gap-2">{media.genres.map((genre) => <span key={genre} className="rounded-full bg-violet-500/15 px-3 py-1 text-xs text-violet-200">{genre}</span>)}</div>
        <div className="mt-6 flex items-center justify-between gap-3 border-t border-white/10 pt-4">
          <span className="text-[10px] text-zinc-500">{language === "fr" ? "Fiche et métadonnées fournies par AniList." : "Details and metadata provided by AniList."}</span>
          <a href={media.siteUrl} target="_blank" rel="noreferrer" className="text-xs font-semibold text-violet-300 underline">{language === "fr" ? "Ouvrir AniList" : "Open AniList"}</a>
        </div>
      </section>
    </div>
  );
}

/** AniList trending anime cards for the Movie Box Tendances shelf. */
export function AniListTrendingShelf({ language = "fr" }: { language?: "fr" | "en" }) {
  const [selected, setSelected] = useState<AniListMedia | null>(null);
  const query = useQuery(anilistTrendingQuery());
  const french = language === "fr";
  return (
    <>
      <section className="reference-section movie-box-shelf movie-box-shelf--trending">
        <div className="reference-section-heading"><h2><Flame />{french ? "Tendances · Animés" : "Trending · Anime"}</h2><span className="text-[10px] text-zinc-500">AniList</span></div>
        {query.isLoading ? <div className="flex gap-3 overflow-hidden">{Array.from({ length: 5 }, (_, index) => <div key={index} className="h-56 w-36 shrink-0 animate-pulse rounded-xl bg-white/5"/>)}</div>
          : query.isError ? <p className="text-xs text-zinc-500">{french ? "Le catalogue AniList est momentanément indisponible." : "AniList catalogue is temporarily unavailable."} <button type="button" onClick={() => void query.refetch()} className="text-violet-300 underline">{french ? "Réessayer" : "Retry"}</button></p>
          : <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5 xl:grid-cols-6">
            {(query.data ?? []).map((media) => {
              const title = media.title.english || media.title.romaji || media.title.native || "Anime";
              return <button key={media.id} type="button" onClick={() => setSelected(media)} className="group min-w-0 overflow-hidden rounded-xl border border-white/10 bg-[#111018] text-left transition hover:border-violet-400/50">
                <div className="aspect-[2/3] overflow-hidden bg-white/5"><AnimePoster media={media}/></div>
                <div className="p-2.5"><h3 className="line-clamp-2 text-xs font-semibold text-white">{title}</h3><p className="mt-1 text-[10px] text-zinc-400">{[media.seasonYear, media.format].filter(Boolean).join(" · ")}</p><p className="mt-1 line-clamp-2 text-[10px] text-zinc-500">{media.genres.slice(0, 3).join(" · ")}</p>{media.averageScore != null && <p className="mt-1 inline-flex items-center gap-1 text-[10px] text-amber-300"><Star size={10} fill="currentColor"/>{(media.averageScore / 10).toFixed(1)}/10</p>}</div>
              </button>;
            })}
          </div>}
      </section>
      {selected && <AnimeDetails media={selected} onClose={() => setSelected(null)} language={language}/>}
    </>
  );
}

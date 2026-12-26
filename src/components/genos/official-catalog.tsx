import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Play, Tv } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

type OfficialContent = {
  id: number; title: string; synopsis: string; content_type: string;
  poster_path: string | null; image_url: string | null; playback_url: string | null;
  genre: string | null; duration_seconds: number | null;
};
type OfficialEpisode = {
  id: number; content_id: number; number: number; title: string; playback_url: string;
  duration_seconds: number | null; season_number: number | null;
};
type CatalogResponse = { contents: OfficialContent[]; episodes: OfficialEpisode[] };

export function OfficialCatalogSection({ language = "fr" }: { language?: "fr" | "en" }) {
  const french = language === "fr";
  const [playing, setPlaying] = useState<{ url: string; title: string } | null>(null);
  const catalog = useQuery({
    queryKey: ["genos-unified-official-catalog"],
    queryFn: async () => {
      const { data, error } = await supabase.functions.invoke("genos-content-bot", {
        body: { action: "public_catalog", target_box: "box_officiel" },
      });
      if (error) throw error;
      return data as CatalogResponse;
    },
    staleTime: 60_000,
  });
  const contents = catalog.data?.contents ?? [];
  const episodes = catalog.data?.episodes ?? [];

  return (
    <section className="reference-section space-y-4" aria-label={french ? "Vidéos officielles GENOS" : "GENOS official videos"}>
      <div className="reference-section-heading"><h2><Tv />{french ? "Vidéos officielles GENOS" : "GENOS official videos"}</h2><span className="text-[10px] text-zinc-500">GENOS</span></div>
      {catalog.isLoading ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">{Array.from({ length: 6 }, (_, index) => <div key={index} className="aspect-[5/8] animate-pulse rounded-xl bg-white/5" />)}</div>
      ) : catalog.isError ? (
        <p className="rounded-xl border border-white/10 bg-white/[.03] p-4 text-sm text-zinc-400">{french ? "Les vidéos officielles sont momentanément indisponibles." : "Official videos are temporarily unavailable."}{" "}<button type="button" onClick={() => void catalog.refetch()} className="text-violet-300 underline">{french ? "Réessayer" : "Retry"}</button></p>
      ) : contents.length ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5 xl:grid-cols-6">
          {contents.map((content) => {
            const relatedEpisodes = episodes.filter((episode) => episode.content_id === content.id);
            const seasons = [...new Set(relatedEpisodes.map((episode) => episode.season_number ?? 1))].sort((a, b) => a - b);
            const poster = content.poster_path || content.image_url;
            return (
              <article key={content.id} className="min-w-0 overflow-hidden rounded-xl border border-white/10 bg-[#111018]">
                <button type="button" onClick={() => content.playback_url && setPlaying({ url: content.playback_url, title: content.title })} className="group block w-full text-left">
                  <div className="relative aspect-[5/8] overflow-hidden bg-gradient-to-br from-[#31145e] via-[#17102b] to-[#08070d]">
                    {poster ? <img src={poster} alt={content.title} loading="lazy" decoding="async" className="h-full w-full object-contain" /> : <div className="grid h-full place-items-center text-violet-300"><Tv size={34} /></div>}
                    {content.playback_url && <span className="absolute inset-0 grid place-items-center"><span className="grid h-11 w-11 place-items-center rounded-full bg-black/75 text-white"><Play size={18} fill="currentColor" /></span></span>}
                  </div>
                  <div className="p-2.5"><h3 className="line-clamp-2 text-sm font-semibold text-white">{content.title}</h3><p className="mt-1 line-clamp-2 text-[11px] leading-4 text-zinc-400">{[content.genre, content.content_type].filter(Boolean).join(" · ")}</p>{relatedEpisodes.length > 0 && <p className="mt-1 text-[10px] font-semibold text-violet-300">{seasons.length} {french ? "saison(s)" : "season(s)"} · {relatedEpisodes.length} {french ? "épisode(s)" : "episode(s)"}</p>}</div>
                </button>
                {relatedEpisodes.length > 0 && <details className="border-t border-white/10 px-2.5 py-2"><summary className="cursor-pointer text-[11px] font-semibold text-violet-200">{french ? "Voir les épisodes" : "View episodes"}</summary><div className="mt-2 space-y-2">{seasons.map((season) => <div key={season}><p className="mb-1 text-[10px] font-bold text-zinc-300">{french ? "Saison" : "Season"} {season}</p>{relatedEpisodes.filter((episode) => (episode.season_number ?? 1) === season).map((episode) => <button key={episode.id} type="button" onClick={() => setPlaying({ url: episode.playback_url, title: `${content.title} · S${season}E${episode.number} · ${episode.title}` })} className="flex w-full items-center justify-between gap-2 rounded-lg bg-white/5 px-2 py-2 text-left text-[10px] text-zinc-300 hover:bg-violet-500/15"><span className="min-w-0 truncate">E{episode.number} · {episode.title}</span><Play size={11} className="shrink-0 text-violet-300" /></button>)}</div>)}</div></details>}
              </article>
            );
          })}
        </div>
      ) : <p className="rounded-xl border border-white/10 bg-white/[.03] p-5 text-sm text-zinc-400">{french ? "Aucune vidéo officielle publiée pour le moment." : "No official videos have been published yet."}</p>}
      {playing && <div className="fixed inset-0 z-[120] flex items-center justify-center bg-black/95 p-3" role="dialog" aria-modal="true" aria-label={playing.title}><div className="w-full max-w-4xl overflow-hidden rounded-2xl border border-violet-400/20 bg-[#111018]"><div className="flex items-center justify-between gap-3 p-3"><h3 className="truncate text-sm font-semibold text-white">{playing.title}</h3><button type="button" onClick={() => setPlaying(null)} className="rounded-lg bg-white/10 px-3 py-1.5 text-xs text-white">{french ? "Fermer" : "Close"}</button></div><video key={playing.url} src={playing.url} controls autoPlay playsInline className="max-h-[75vh] w-full bg-black" /></div></div>}
    </section>
  );
}

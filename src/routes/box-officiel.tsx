import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Clapperboard, Play, Tv } from "lucide-react";
import { Shell, seo } from "@/components/genos/ui";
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

function OfficialBox() {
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
            <p className="mt-3 max-w-xl text-sm leading-6 text-slate-300">Émissions, documentaires et séries autorisés. Retrouvez les saisons et les épisodes disponibles en lecture.</p>
          </div>
          <Tv className="absolute -bottom-8 -right-5 h-48 w-48 text-white/[.04]" />
        </header>

        {playing && <section className="mb-6 overflow-hidden rounded-2xl border border-violet-500/30 bg-black">
          <div className="flex items-center justify-between gap-3 p-3"><h2 className="truncate text-sm font-semibold">{playing.title}</h2><button type="button" onClick={() => setPlaying(null)} className="rounded-lg bg-white/10 px-3 py-1.5 text-xs">Fermer</button></div>
          <video key={playing.url} src={playing.url} controls autoPlay playsInline className="max-h-[65vh] w-full bg-black"/>
        </section>}

        {catalog.isLoading ? <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">{Array.from({length:8},(_,i)=><div key={i} className="aspect-[2/3] animate-pulse rounded-2xl bg-white/5"/>)}</div>
          : catalog.isError ? <div role="alert" className="rounded-2xl border border-red-500/20 bg-red-500/5 p-5 text-sm text-red-200">Le catalogue Box officiel n’a pas pu charger. Réessayez dans un instant.<button type="button" onClick={() => void catalog.refetch()} className="ml-3 underline">Réessayer</button></div>
          : contents.length ? <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {contents.map(content => {
              const contentEpisodes = episodes.filter(episode => episode.content_id === content.id);
              const seasons = Array.from(new Set(contentEpisodes.map(episode => episode.season_number ?? 1))).sort((a,b)=>a-b);
              return <article key={content.id} className="overflow-hidden rounded-2xl border border-white/10 bg-[#11101b]">
                <div className="relative aspect-[2/3] bg-white/5">
                  {content.poster_path || content.image_url ? <img src={content.poster_path || content.image_url || ""} alt="" loading="lazy" className="h-full w-full object-cover"/> : <div className="flex h-full items-center justify-center text-slate-600"><Tv size={36}/></div>}
                  <span className="absolute bottom-2 left-2 rounded-full bg-black/75 px-2.5 py-1 text-[10px] font-semibold text-violet-200">{content.genre || "Programme"}</span>
                </div>
                <div className="space-y-3 p-3">
                  <div><h2 className="line-clamp-2 text-sm font-bold">{content.title}</h2><p className="mt-1 line-clamp-3 text-xs leading-5 text-slate-400">{content.synopsis || "Description non disponible."}</p></div>
                  {content.playback_url && <button type="button" onClick={() => setPlaying({url:content.playback_url!,title:content.title})} className="flex w-full items-center justify-center gap-2 rounded-xl bg-violet-600 px-3 py-2 text-xs font-bold"><Play size={14}/>Regarder</button>}
                  {contentEpisodes.length > 0 && <div className="space-y-3">
                    <p className="text-xs font-semibold text-violet-200">{seasons.length} saison(s) · {contentEpisodes.length} épisode(s)</p>
                    {seasons.map(season => <div key={season} className="space-y-1.5">
                      <p className="text-[11px] font-bold text-slate-300">Saison {season}</p>
                      {contentEpisodes.filter(episode => (episode.season_number ?? 1) === season).map(episode => <button key={episode.id} type="button" onClick={() => setPlaying({url:episode.playback_url,title:`${content.title} · S${season}E${episode.number} · ${episode.title}`})} className="flex w-full items-center justify-between gap-2 rounded-lg bg-white/5 px-2.5 py-2 text-left text-[11px] hover:bg-violet-500/15"><span className="min-w-0 truncate">E{episode.number} · {episode.title}</span><Play size={12} className="shrink-0 text-violet-300"/></button>)}
                    </div>)}
                  </div>}
                </div>
              </article>;
            })}
          </div>
          : <div className="rounded-2xl border border-white/10 bg-[#11101b] px-5 py-14 text-center"><Tv className="mx-auto mb-3 text-slate-500" size={34}/><h2 className="text-lg font-bold">Le catalogue arrive</h2><p className="mx-auto mt-2 max-w-md text-sm text-slate-400">Les programmes apparaîtront ici dès que GENOS aura validé leurs vidéos et leurs droits de diffusion.</p></div>}
      </main>
    </Shell>
  );
}

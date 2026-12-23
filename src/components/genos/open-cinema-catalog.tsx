import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Clapperboard, ExternalLink, Film, Play, Search, ShieldCheck, X } from "lucide-react";
import { searchCommonsVideos, type CommonsVideo } from "@/lib/open-cinema-api";

type IfnFilm = {
  slug: string;
  title: string;
  year: string;
  genre: string;
  duration: string;
  country: string;
  synopsis: string;
  license: string;
  commonsSearch?: string;
};

const IFN_FILMS: IfnFilm[] = [
  {
    slug: "beyond-the-dunes",
    title: "Beyond the Dunes",
    year: "2026",
    genre: "Documentaire nature",
    duration: "7 min",
    country: "Inde",
    synopsis: "Une observation de la vie du jird du désert du Thar, au Rajasthan.",
    license: "CC BY-SA 4.0",
    commonsSearch: "Beyond the Dunes Indian desert jird",
  },
  {
    slug: "tears-of-steel",
    title: "Tears of Steel",
    year: "2012",
    genre: "Science-fiction",
    duration: "12 min",
    country: "Pays-Bas",
    synopsis: "Un court-métrage de science-fiction en prises de vues réelles et effets visuels Blender.",
    license: "CC BY 3.0",
    commonsSearch: "Tears of Steel Blender",
  },
  {
    slug: "breakfast-at-the-bodega",
    title: "Breakfast at the Bodega",
    year: "2022",
    genre: "Comédie / Drama",
    duration: "14 min",
    country: "États-Unis",
    synopsis: "Un jeune homme rêve de devenir pâtissier malgré les attentes de sa famille.",
    license: "CC BY 3.0 · source Vimeo",
  },
  {
    slug: "while-were-still-here",
    title: "While We’re Still Here",
    year: "2026",
    genre: "Drama musical",
    duration: "5 min",
    country: "États-Unis",
    synopsis: "Une panne d’électricité rapproche des voisins qui ne se parlaient plus.",
    license: "Licence IFN uniquement",
  },
  {
    slug: "like-a-brother",
    title: "Like a Brother",
    year: "2026",
    genre: "Drama",
    duration: "4 min",
    country: "États-Unis",
    synopsis: "Deux amis grandissent comme des frères, jusqu’à ce qu’une histoire d’amour les sépare.",
    license: "Licence IFN uniquement",
  },
  {
    slug: "test-of-faith",
    title: "Test of Faith",
    year: "2021",
    genre: "Drama",
    duration: "8 min",
    country: "États-Unis",
    synopsis: "Un homme qui a presque tout perdu affronte une épreuve décisive.",
    license: "Licence IFN uniquement",
  },
];

function IfnFilmCard({ film, onPlay }: { film: IfnFilm; onPlay: (film: IfnFilm) => void }) {
  const canPlayInGenos = Boolean(film.commonsSearch);
  return (
    <article className="min-w-[160px] max-w-[190px] flex-1 overflow-hidden rounded-xl border border-white/10 bg-[#111018]">
      <div className="grid aspect-[2/3] place-items-center bg-gradient-to-br from-violet-950 via-zinc-900 to-black">
        <Clapperboard size={34} className="text-violet-300/80" />
      </div>
      <div className="p-3">
        <h3 className="line-clamp-2 text-sm font-semibold text-white">{film.title}</h3>
        <p className="mt-1 text-xs text-zinc-400">{film.year} · {film.genre} · {film.duration}</p>
        <p className="mt-2 line-clamp-3 text-xs leading-5 text-zinc-500">{film.synopsis}</p>
        <p className="mt-2 text-[10px] text-zinc-500">{film.license}</p>
      </div>
      <button type="button" onClick={() => onPlay(film)} className="flex min-h-10 w-full items-center justify-center gap-2 border-t border-white/10 bg-violet-500/10 text-xs font-semibold text-violet-200 hover:bg-violet-500/20">
        <Play size={14} fill="currentColor" /> Lire dans GENOS
      </button>
      <a href={`https://www.theindiefilmnetwork.com/movies/${film.slug}`} target="_blank" rel="noreferrer" className="flex min-h-8 w-full items-center justify-center gap-1 text-[10px] text-zinc-500 hover:text-violet-200">
        Ouvrir directement sur IFN <ExternalLink size={11} />
      </a>
    </article>
  );
}

function CommonsCard({ video, onPlay }: { video: CommonsVideo; onPlay: (video: CommonsVideo) => void }) {
  return (
    <article className="min-w-[160px] max-w-[190px] flex-1 overflow-hidden rounded-xl border border-white/10 bg-[#111018]">
      <button type="button" onClick={() => onPlay(video)} className="block w-full text-left">
        <div className="relative grid aspect-[2/3] place-items-center overflow-hidden bg-zinc-900">
          {video.thumbnailUrl ? <img src={video.thumbnailUrl} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover opacity-70" /> : <Film size={34} className="text-violet-300" />}
          <span className="absolute inset-0 grid place-items-center"><span className="grid h-11 w-11 place-items-center rounded-full bg-black/70 text-white"><Play size={19} fill="currentColor" /></span></span>
          <span className="absolute bottom-2 left-2 rounded bg-black/80 px-2 py-1 text-[10px] text-white">{video.license}</span>
        </div>
        <div className="p-3"><h3 className="line-clamp-2 text-sm font-semibold text-white">{video.title}</h3><p className="mt-1 line-clamp-2 text-xs text-zinc-400">{video.artist}</p></div>
      </button>
      <a href={video.descriptionUrl} target="_blank" rel="noreferrer" className="flex min-h-10 items-center justify-center gap-1 border-t border-white/10 text-[11px] text-violet-200 hover:bg-white/5">Licence et crédits <ExternalLink size={12} /></a>
    </article>
  );
}

export function OpenCinemaCatalog() {
  const [search, setSearch] = useState("");
  const [activeCommons, setActiveCommons] = useState<CommonsVideo | null>(null);
  const [activeIfn, setActiveIfn] = useState<IfnFilm | null>(null);
  const [notice, setNotice] = useState("");
  const [searchingIfn, setSearchingIfn] = useState(false);
  const commons = useQuery({
    queryKey: ["open-cinema-commons", search],
    queryFn: ({ signal }) => searchCommonsVideos(search, signal),
    staleTime: 30 * 60 * 1000,
    retry: 1,
  });



  return (
    <>
      <section className="reference-section" aria-label="Cinéma libre Wikimedia Commons">
        <div className="reference-section-heading"><h2><Film />Cinéma libre · Wikimedia Commons</h2><span className="text-xs text-zinc-500">Lecture dans GENOS · licences affichées</span></div>
        <form onSubmit={(event) => event.preventDefault()} className="mb-4 flex gap-2">
          <div className="flex min-w-0 flex-1 items-center gap-2 rounded-xl border border-white/10 bg-white/[.04] px-3">
            <Search size={16} className="shrink-0 text-zinc-500" />
            <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Rechercher un film ou une vidéo libre…" aria-label="Rechercher une vidéo Wikimedia Commons" className="h-11 min-w-0 flex-1 bg-transparent text-sm text-white outline-none placeholder:text-zinc-500" />
          </div>
        </form>
        {commons.isLoading ? <p className="py-5 text-sm text-zinc-400">Recherche des vidéos libres…</p> : commons.isError ? (
          <div className="rounded-xl border border-white/10 p-4 text-sm text-zinc-400">Wikimedia Commons ne répond pas pour le moment. <button type="button" onClick={() => void commons.refetch()} className="ml-2 text-violet-300 underline">Réessayer</button></div>
        ) : commons.data?.length ? (
          <div className="flex gap-3 overflow-x-auto pb-3">{commons.data.map((video) => <CommonsCard key={video.pageId} video={video} onPlay={setActiveCommons} />)}</div>
        ) : <p className="py-4 text-sm text-zinc-500">Aucune vidéo libre trouvée pour cette recherche.</p>}
      </section>

      <section className="reference-section" aria-label="Films indépendants The Indie Film Network">
        <div className="reference-section-heading"><h2><Clapperboard />Films indépendants · IFN</h2><a href="https://www.theindiefilmnetwork.com/watch" target="_blank" rel="noreferrer" className="movie-box-shelf-more">Catalogue IFN <ExternalLink size={13} /></a></div>
        <p className="mb-3 text-xs leading-5 text-zinc-500">Les films IFN sous licence Creative Commons peuvent être lus dans GENOS lorsqu’un fichier source libre est disponible sur Commons. Les titres sous licence IFN uniquement restent consultables chez IFN : leur licence n’autorise pas leur copie ni leur rediffusion dans GENOS.</p>
        <div className="flex gap-3 overflow-x-auto pb-3">{IFN_FILMS.map((film) => <IfnFilmCard key={film.slug} film={film} onPlay={setActiveIfn} />)}</div>
        {searchingIfn && <p className="mt-2 text-xs text-zinc-400">Recherche de la copie libre du film…</p>}
        {notice && <p role="status" className="mt-2 rounded-lg border border-amber-400/20 bg-amber-400/5 p-3 text-xs text-amber-100">{notice}</p>}
      </section>

      {activeCommons && (
        <div className="fixed inset-0 z-[120] flex items-center justify-center bg-black/90 p-3 backdrop-blur-sm" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setActiveCommons(null); }}>
          <section role="dialog" aria-modal="true" aria-label={activeCommons.title} className="w-full max-w-5xl overflow-hidden rounded-2xl border border-white/10 bg-[#111018] text-white">
            <div className="flex items-center justify-between gap-3 p-3 sm:p-4"><div className="min-w-0"><h3 className="truncate font-semibold">{activeCommons.title}</h3><p className="text-xs text-zinc-400">{activeCommons.license} · {activeCommons.artist}</p></div><button type="button" onClick={() => setActiveCommons(null)} aria-label="Fermer le lecteur" className="grid h-10 w-10 shrink-0 place-items-center rounded-full hover:bg-white/10"><X /></button></div>
            <video key={activeCommons.fileUrl} src={activeCommons.fileUrl} controls autoPlay playsInline preload="metadata" className="max-h-[68vh] w-full bg-black" />
            <div className="flex flex-wrap items-center justify-between gap-2 p-3 text-xs text-zinc-400"><span className="inline-flex items-center gap-1"><ShieldCheck size={14} className="text-emerald-300" />Licence : {activeCommons.license}</span><a href={activeCommons.descriptionUrl} target="_blank" rel="noreferrer" className="text-violet-300 underline">Auteur, source et conditions de réutilisation</a></div>
          </section>
        </div>
      )}
      {activeIfn && (
        <div className="fixed inset-0 z-[120] flex items-center justify-center bg-black/90 p-3 backdrop-blur-sm" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setActiveIfn(null); }}>
          <section role="dialog" aria-modal="true" aria-label={activeIfn.title} className="w-full max-w-5xl overflow-hidden rounded-2xl border border-white/10 bg-[#111018] text-white">
            <div className="flex items-center justify-between gap-3 p-3 sm:p-4"><div className="min-w-0"><h3 className="truncate font-semibold">{activeIfn.title}</h3><p className="text-xs text-zinc-400">{activeIfn.year} · {activeIfn.genre} · {activeIfn.duration} · {activeIfn.license}</p></div><button type="button" onClick={() => setActiveIfn(null)} aria-label="Fermer le lecteur" className="grid h-10 w-10 shrink-0 place-items-center rounded-full hover:bg-white/10"><X /></button></div>
            <iframe title={activeIfn.title + " · lecteur IFN"} src={`https://www.theindiefilmnetwork.com/movies/${activeIfn.slug}`} allow="autoplay; fullscreen; picture-in-picture" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" className="aspect-video w-full border-0 bg-black" />
            <div className="flex flex-wrap items-center justify-between gap-2 p-3 text-xs text-zinc-400"><span>Le lecteur officiel IFN est intégré dans GENOS. Les restrictions de lecture et de territoire d’IFN restent applicables.</span><a href={`https://www.theindiefilmnetwork.com/movies/${activeIfn.slug}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-violet-300 underline">Si le lecteur ne s’affiche pas, ouvrir IFN <ExternalLink size={12} /></a></div>
          </section>
        </div>
      )}
    </>
  );
}

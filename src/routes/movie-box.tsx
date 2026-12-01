import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, Clapperboard, Film, Flame, Layers, Play, Sparkles, Tv } from "lucide-react";
import { QueryError, Shell, Skeletons, seo } from "@/components/genos/ui";
import { ContentLink } from "@/components/genos/content-tools";
import { useAuth } from "@/hooks/use-auth";
import { contentsQuery, type ContentItem, typeLabel } from "@/lib/social-api";

export const Route = createFileRoute("/movie-box")({
  head: () => seo("Movie Box — GENOS", "Films, séries, animés et créations des artistes GENOS."),
  component: MovieBox,
});

const categories = [
  { id: "film", label: "Films", icon: Film },
  { id: "drama", label: "Séries", icon: Tv },
  { id: "anime", label: "Animés", icon: Sparkles },
  { id: "dramas", label: "Dramas", icon: Clapperboard },
  { id: "documentary", label: "Documentaires", icon: Layers },
  { id: "all", label: "Tous", icon: Film },
];

function MovieBox() {
  const { user } = useAuth();
  const catalog = useQuery(contentsQuery({ sort: "trending", limit: 50 }, user?.id ?? null));
  const [category, setCategory] = useState("all");
  const allItems = (catalog.data ?? []).filter((item) => ["film", "drama", "anime", "cartoon", "manga", "video"].includes(item.contentType));
  const filtered = category === "all" ? allItems : category === "documentary" ? allItems.filter((item) => (item.genre ?? "").toLowerCase().includes("document")) : allItems.filter((item) => item.contentType === (category === "dramas" ? "drama" : category));
  const feature = filtered[0] ?? null;
  const anime = allItems.filter((item) => item.contentType === "anime" || item.contentType === "cartoon");
  const films = allItems.filter((item) => item.contentType === "film");
  const dramas = allItems.filter((item) => item.contentType === "drama");

  return (
    <Shell reference>
      <section className="shell reference-content">
        <div className="reference-banner">
          {feature?.posterUrl || feature?.imageUrl ? <img src={feature.posterUrl || feature.imageUrl || ""} alt="" /> : <div className="absolute inset-0 bg-gradient-to-r from-[#100b1f] via-[#251052] to-[#09080e]" />}
          <div className="reference-banner-copy"><h1>GENOS<br /><span>Movie Box</span></h1><p>Films · séries · animés · dramas<br />Les créations à découvrir sur GENOS.</p><Link to="/search" className="reference-cta mt-4 inline-flex items-center gap-2 px-5 py-2.5 text-xs font-bold"><Play size={15} fill="currentColor" />Explorer</Link></div>
        </div>

        <div className="reference-category-grid" aria-label="Catégories Movie Box">
          {categories.map(({ id, label, icon: Icon }) => <button key={id} type="button" data-active={category === id} className="reference-category" onClick={() => setCategory(id)}><Icon /><span>{label}</span></button>)}
        </div>

        {catalog.isLoading ? <section className="reference-section"><Skeletons count={4} /></section> : catalog.isError ? <section className="reference-section"><QueryError retry={() => void catalog.refetch()} /></section> : (
          <>
            <MovieRail title="Tendances sur Movie Box" icon="trend" items={category === "all" ? allItems : filtered} empty="Aucune œuvre populaire pour le moment." />
            <MovieRail title="Animés populaires" icon="anime" items={anime} empty="Les animés publiés apparaîtront ici." />
            <div className="reference-section"><div className="soft-card flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-violet-300/20 bg-gradient-to-r from-violet-950/80 to-zinc-950 p-5 sm:p-7"><div><p className="text-[10px] font-semibold uppercase tracking-[.2em] text-violet-300">À vous de jouer</p><h2 className="mt-2 text-xl font-bold text-white">Une histoire à créer ?</h2><p className="mt-1 text-sm text-zinc-400">Préparez votre prochain projet dans le Studio GENOS.</p></div><Link to="/studio" className="reference-cta inline-flex items-center gap-2 px-5 py-3 text-xs font-bold"><Sparkles size={16} />Ouvrir le Studio</Link></div></div>
            <MovieRail title="Films à la une" icon="film" items={films} empty="Les films publiés apparaîtront ici." />
            <MovieRail title="Séries et dramas" icon="series" items={dramas} empty="Les séries publiées apparaîtront ici." />
            {category === "documentary" && <MovieRail title="Documentaires" icon="film" items={filtered} empty="Aucun documentaire publié pour le moment." />}
          </>
        )}
      </section>
    </Shell>
  );
}

function MovieRail({ title, icon, items, empty }: { title: string; icon: "trend" | "anime" | "film" | "series"; items: ContentItem[]; empty: string }) {
  const Icon = icon === "trend" ? Flame : icon === "anime" ? Sparkles : icon === "series" ? Tv : Film;
  return (
    <section className="reference-section">
      <div className="reference-section-heading"><h2><Icon />{title}</h2><Link to="/search">Tout voir <ArrowRight size={14} /></Link></div>
      {items.length ? <div className="reference-rail">{items.slice(0, 12).map((item, index) => <ContentLink key={item.id} item={item} className="reference-card reference-card--portrait"><div className="reference-card-media">{item.posterUrl || item.imageUrl ? <img src={item.posterUrl || item.imageUrl || ""} alt={item.title} loading="lazy" /> : item.playbackUrl ? <video src={item.playbackUrl} preload="metadata" muted playsInline /> : <div className="grid h-full place-items-center"><Play size={24} /></div>}<span className="reference-rank">{index + 1}</span><Play className="reference-play" size={24} /></div><h3>{item.title}</h3><p>{typeLabel(item.contentType)} · {item.viewsCount.toLocaleString("fr-FR")} vues</p></ContentLink>)}</div> : <div className="reference-empty">{empty}</div>}
    </section>
  );
}

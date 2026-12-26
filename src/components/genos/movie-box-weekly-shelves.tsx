import { useQuery } from "@tanstack/react-query";
import { Flame, Star } from "lucide-react";
import { ContentLink } from "@/components/genos/content-tools";
import { fetchMovieBoxHighlights, type ContentItem, type ListArgs } from "@/lib/social-api";

const weeklyCategories: Array<{ key: string; label: string; filter: ListArgs }> = [
  { key: "anime", label: "Animés", filter: { types: ["anime", "cartoon"] } },
  { key: "films", label: "Films", filter: { type: "film" } },
  { key: "series", label: "Séries", filter: { type: "drama" } },
  { key: "dramas", label: "Dramas", filter: { genre: "drama" } },
  { key: "documentaires", label: "Documentaires", filter: { genre: "document" } },
];

function getCurrentWeeklyCategory() {
  const now = new Date();
  const weekOfMonth = Math.min(5, Math.ceil(now.getDate() / 7));
  return { ...weeklyCategories[weekOfMonth - 1], weekOfMonth };
}

function ShelfCards({ items, emptyLabel }: { items: ContentItem[]; emptyLabel: string }) {
  if (!items.length) return <p className="col-span-full rounded-xl border border-white/10 bg-white/[.03] p-4 text-xs text-zinc-500">{emptyLabel}</p>;
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5 xl:grid-cols-6">
      {items.slice(0, 12).map((item) => (
        <ContentLink key={item.id} item={item} className="group min-w-0 overflow-hidden rounded-xl border border-white/10 bg-[#111018] text-left transition hover:border-violet-400/50">
          <div className="aspect-[5/8] overflow-hidden bg-gradient-to-br from-[#31145e] via-[#17102b] to-[#08070d]">
            {item.posterUrl || item.imageUrl
              ? <img src={item.posterUrl || item.imageUrl || ""} alt={item.title} loading="lazy" decoding="async" className="h-full w-full object-contain transition duration-300 group-hover:scale-[1.03]" />
              : <div className="grid h-full place-items-center text-3xl font-black text-violet-300">G</div>}
          </div>
          <div className="p-2.5"><h3 className="line-clamp-2 text-xs font-semibold text-white">{item.title}</h3><p className="mt-1 line-clamp-2 text-[10px] text-zinc-500">{item.genre || item.contentType}</p></div>
        </ContentLink>
      ))}
    </div>
  );
}

export function MovieBoxWeeklyShelves({ language = "fr" }: { language?: "fr" | "en" }) {
  const french = language === "fr";
  const active = getCurrentWeeklyCategory();
  const weekly = useQuery({
    queryKey: ["movie-box-weekly-shelves", active.key, new Date().getFullYear(), new Date().getMonth(), active.weekOfMonth],
    queryFn: () => fetchMovieBoxHighlights(active.filter),
    staleTime: 15 * 60 * 1000,
    gcTime: 60 * 60 * 1000,
    retry: 1,
  });
  const trending = (weekly.data ?? []).filter((entry) => entry.source === "trending").map((entry) => entry.item);
  const popular = (weekly.data ?? []).filter((entry) => entry.source === "popular").map((entry) => entry.item);
  const categoryLabel = french ? active.label : ({
    anime: "Anime", films: "Films", series: "Series", dramas: "Drama", documentaires: "Documentaries",
  }[active.key] || active.label);

  const sections = [
    { key: "trending", title: french ? "Tendance" : "Trending", icon: Flame, items: trending },
    { key: "popular", title: french ? "Populaire" : "Popular", icon: Star, items: popular },
  ];

  return (
    <div className="space-y-5" aria-label={french ? "Sélections hebdomadaires Movie Box" : "Movie Box weekly picks"}>
      {sections.map((section) => {
        const Icon = section.icon;
        return (
          <section key={section.key} className={`reference-section movie-box-shelf movie-box-shelf--${section.key}`}>
            <div className="reference-section-heading flex-wrap">
              <h2><Icon />{section.title}</h2>
              <span className="rounded-full border border-violet-400/20 bg-violet-500/10 px-2.5 py-1 text-[10px] font-semibold text-violet-200">
                {categoryLabel} · {french ? `Semaine ${active.weekOfMonth}` : `Week ${active.weekOfMonth}`}
              </span>
            </div>
            {weekly.isLoading
              ? <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">{Array.from({ length: 6 }, (_, index) => <div key={index} className="aspect-[5/8] animate-pulse rounded-xl bg-white/5" />)}</div>
              : weekly.isError
                ? <p className="text-xs text-zinc-500">{french ? "Sélection hebdomadaire indisponible." : "Weekly selection unavailable."} <button type="button" onClick={() => void weekly.refetch()} className="text-violet-300 underline">{french ? "Réessayer" : "Retry"}</button></p>
                : <ShelfCards items={section.items} emptyLabel={french ? "Pas encore de vidéo dans cette sélection." : "No videos in this selection yet."} />}
          </section>
        );
      })}
    </div>
  );
}

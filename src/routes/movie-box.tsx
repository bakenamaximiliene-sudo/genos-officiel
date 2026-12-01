import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useInfiniteQuery } from "@tanstack/react-query";
import { Clapperboard, Film, Layers, Play, Sparkles, Tv } from "lucide-react";
import { ContentSearchBar } from "@/components/genos/content-search";
import { ContentLink } from "@/components/genos/content-tools";
import { QueryError, Shell, Skeletons, seo } from "@/components/genos/ui";
import { useAuth } from "@/hooks/use-auth";
import { translateContentType, useLanguage } from "@/lib/language";
import { fetchStudioContents, type ListArgs, type ContentItem } from "@/lib/social-api";

export const Route = createFileRoute("/movie-box")({
  head: () => seo("Movie Box — GENOS", "Films, séries, animés et créations des artistes GENOS."),
  component: MovieBox,
});

const categories = [
  { id: "all", key: "movie.all", icon: Film, filter: {} as ListArgs },
  { id: "film", key: "movie.films", icon: Film, filter: { type: "film" } as ListArgs },
  { id: "series", key: "movie.series", icon: Tv, filter: { type: "drama" } as ListArgs },
  { id: "anime", key: "movie.anime", icon: Sparkles, filter: { types: ["anime", "cartoon"] } as ListArgs },
  { id: "drama", key: "movie.dramas", icon: Clapperboard, filter: { type: "drama" } as ListArgs },
  { id: "documentary", key: "movie.documentaries", icon: Layers, filter: { genre: "document" } as ListArgs },
] as const;

function MovieBox() {
  const { t } = useLanguage();
  const { user } = useAuth();
  const [category, setCategory] = useState<(typeof categories)[number]["id"]>("all");
  const [searchText, setSearchText] = useState("");
  const [searchQuery, setSearchQuery] = useState("");

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const trimmed = searchText.trim();
      setSearchQuery(trimmed.length >= 2 ? trimmed : "");
    }, 250);
    return () => window.clearTimeout(timer);
  }, [searchText]);

  const selected = categories.find((item) => item.id === category) ?? categories[0];
  const catalog = useInfiniteQuery({
    queryKey: ["studio-movie-box", category, searchQuery, user?.id ?? null],
    initialPageParam: 0,
    queryFn: ({ pageParam }) =>
      fetchStudioContents({
        ...selected.filter,
        query: searchQuery || null,
        limit: 24,
        offset: pageParam,
      }),
    getNextPageParam: (lastPage, pages) =>
      lastPage.length === 24 ? pages.length * 24 : undefined,
  });
  const items = catalog.data?.pages.flat() ?? [];
  const feature = items[0] ?? null;

  return (
    <Shell reference>
      <section className="shell reference-content">
        <ContentSearchBar value={searchText} onChange={setSearchText} studioOnly />

        <div className="reference-banner">
          {feature?.posterUrl || feature?.imageUrl ? (
            <img src={feature.posterUrl || feature.imageUrl || ""} alt="" />
          ) : (
            <div className="absolute inset-0 bg-gradient-to-r from-[#100b1f] via-[#251052] to-[#09080e]" />
          )}
          <div className="reference-banner-copy">
            <h1>GENOS<br /><span>Movie Box</span></h1>
            <p>{t("movie.intro")}</p>
            <Link to="/studio" className="reference-cta mt-4 inline-flex items-center gap-2 px-5 py-2.5 text-xs font-bold">
              <Play size={15} fill="currentColor" />{t("movie.openStudio")}
            </Link>
          </div>
        </div>

        <div className="reference-category-grid" role="group" aria-label={t("movie.categoryLabel")}>
          {categories.map(({ id, key, icon: Icon }) => (
            <button
              key={id}
              type="button"
              data-active={category === id}
              className="reference-category"
              aria-pressed={category === id}
              onClick={() => setCategory(id)}
            >
              <Icon /><span>{t(key)}</span>
            </button>
          ))}
        </div>

        <section className="reference-section">
          <div className="reference-section-heading reference-feed-heading">
            <div><h2><Clapperboard />{searchQuery ? t("search.contentLabel") : t("movie.latest")}</h2></div>
          </div>
          {catalog.isLoading ? <Skeletons count={4} /> : catalog.isError ? (
            <QueryError retry={() => void catalog.refetch()} />
          ) : items.length ? (
            <>
              <div className="movie-box-grid">
                {items.map((item) => <MovieCard key={item.id} item={item} />)}
              </div>
              {catalog.hasNextPage && (
                <button
                  type="button"
                  className="reference-load-more"
                  onClick={() => void catalog.fetchNextPage()}
                  disabled={catalog.isFetchingNextPage}
                >
                  {catalog.isFetchingNextPage ? t("common.loading") : t("common.loadMore")}
                </button>
              )}
            </>
          ) : (
            <div className="reference-empty">{searchQuery ? t("common.noResults") : t("movie.empty")}</div>
          )}
        </section>

        <section className="reference-section">
          <div className="soft-card flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-violet-300/20 bg-gradient-to-r from-violet-950/80 to-zinc-950 p-5 sm:p-7">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[.2em] text-violet-300">GENOS STUDIO</p>
              <h2 className="mt-2 text-xl font-bold text-white">{t("movie.createPrompt")}</h2>
              <p className="mt-1 text-sm text-zinc-400">{t("movie.createDescription")}</p>
            </div>
            <Link to="/studio" className="reference-cta inline-flex items-center gap-2 px-5 py-3 text-xs font-bold">
              <Sparkles size={16} />{t("movie.openStudio")}
            </Link>
          </div>
        </section>
      </section>
    </Shell>
  );
}

function MovieCard({ item }: { item: ContentItem }) {
  const { language } = useLanguage();
  return (
    <ContentLink item={item} className="movie-box-card">
      <div className="reference-card-media">
        {item.posterUrl || item.imageUrl ? (
          <img src={item.posterUrl || item.imageUrl || ""} alt={item.title} loading="lazy" />
        ) : item.playbackUrl ? (
          <video src={item.playbackUrl} preload="metadata" muted playsInline />
        ) : (
          <div className="grid h-full place-items-center"><Play size={26} /></div>
        )}
        <Play className="reference-play" size={22} />
      </div>
      <h3>{item.title}</h3>
      <p>{translateContentType(item.contentType, language)} · {item.creatorName}</p>
    </ContentLink>
  );
}

import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { ArrowRight, ChevronLeft, ChevronRight, Clapperboard, Film, Layers, Play, Sparkles, Tv } from "lucide-react";
import { ContentSearchBar } from "@/components/genos/content-search";
import { ContentLink } from "@/components/genos/content-tools";
import { QueryError, Shell, Skeletons, seo } from "@/components/genos/ui";
import { useAuth } from "@/hooks/use-auth";
import { translateContentType, useLanguage } from "@/lib/language";
import { fetchMovieBoxHighlights, fetchStudioContents, type ListArgs, type ContentItem, type MovieBoxHighlight } from "@/lib/social-api";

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
  const { t, language } = useLanguage();
  const { user } = useAuth();
  const viewer = user?.id ?? null;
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
  const featureQuery = useQuery({
    queryKey: ["movie-box-highlights", category, searchQuery, viewer],
    queryFn: () => fetchMovieBoxHighlights({ ...selected.filter, query: searchQuery || null }),
    staleTime: 5 * 60 * 1000,
  });
  const fallbackHighlights = items.slice(0, 8).map((item) => ({ item, source: "latest" as const }));
  const highlights: (MovieBoxHighlight | (typeof fallbackHighlights)[number])[] =
    featureQuery.data?.length ? featureQuery.data : fallbackHighlights;
  const [activeSlideIndex, setActiveSlideIndex] = useState(0);
  const [featureHovered, setFeatureHovered] = useState(false);

  useEffect(() => setActiveSlideIndex(0), [category, searchQuery]);
  useEffect(() => {
    const reduceMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
    if (highlights.length < 2 || featureHovered || reduceMotion) return;
    const timer = window.setInterval(() => setActiveSlideIndex((index) => (index + 1) % highlights.length), 6500);
    return () => window.clearInterval(timer);
  }, [featureHovered, highlights.length]);

  const featureIndex = highlights.length ? activeSlideIndex % highlights.length : 0;
  const activeHighlight = highlights[featureIndex] ?? null;
  const feature = activeHighlight?.item ?? null;

  return (
    <Shell reference>
      <section className="shell reference-content">
        <ContentSearchBar value={searchText} onChange={setSearchText} studioOnly />

        <div
          className="reference-banner movie-box-feature"
          role="region"
          aria-roledescription="carrousel"
          aria-label={language === "fr" ? "Sélection Movie Box" : "Movie Box picks"}
          onMouseEnter={() => setFeatureHovered(true)}
          onMouseLeave={() => setFeatureHovered(false)}
        >
          {feature?.posterUrl || feature?.imageUrl ? (
            <img key={feature.id} className="movie-box-feature-image" src={feature.posterUrl || feature.imageUrl || ""} alt="" />
          ) : (
            <div className="absolute inset-0 bg-gradient-to-r from-[#100b1f] via-[#251052] to-[#09080e]" />
          )}
          <div className="movie-box-feature-shade" aria-hidden="true" />
          <div className="reference-banner-copy movie-box-feature-copy">
            <span className="movie-box-feature-eyebrow">
              {activeHighlight?.source === "trending"
                ? (language === "fr" ? "TENDANCE · MOVIE BOX" : "TRENDING · MOVIE BOX")
                : activeHighlight?.source === "popular"
                  ? (language === "fr" ? "POPULAIRE · MOVIE BOX" : "POPULAR · MOVIE BOX")
                  : (language === "fr" ? "À DÉCOUVRIR · MOVIE BOX" : "FEATURED · MOVIE BOX")}
            </span>
            <h1>{feature?.title ?? <>GENOS<br /><span>Movie Box</span></>}</h1>
            <p>{feature ? (feature.synopsis || feature.creatorName) : t("movie.intro")}</p>
            <div className="movie-box-feature-links">
              {feature && (
                <ContentLink item={feature} className="reference-cta movie-box-feature-open">
                  {language === "fr" ? "Voir la publication" : "View title"}<ArrowRight size={16} />
                </ContentLink>
              )}
              <Link to="/studio" className="movie-box-studio-link">{t("movie.openStudio")}</Link>
            </div>
          </div>
          {highlights.length > 1 && (
            <div className="movie-box-feature-controls">
              <button
                type="button"
                aria-label={language === "fr" ? "Publication précédente" : "Previous title"}
                onClick={() => setActiveSlideIndex((index) => (index - 1 + highlights.length) % highlights.length)}
              ><ChevronLeft size={20} /></button>
              <span aria-live="off">{featureIndex + 1} / {highlights.length}</span>
              <button
                type="button"
                aria-label={language === "fr" ? "Publication suivante" : "Next title"}
                onClick={() => setActiveSlideIndex((index) => (index + 1) % highlights.length)}
              ><ChevronRight size={20} /></button>
            </div>
          )}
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

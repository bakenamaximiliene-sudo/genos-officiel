import { Fragment, useEffect, useRef, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useInfiniteQuery, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowRight, ChevronLeft, ChevronRight, Clapperboard, Film, Flame, Layers, Play, Sparkles, Star, Tv } from "lucide-react";
import { ContentSearchBar } from "@/components/genos/content-search";
import { AnimeVoteBanner } from "@/components/genos/anime-vote-banner";
import { ContentLink } from "@/components/genos/content-tools";
import { Avatar, QueryError, Shell, Skeletons, Verified, seo } from "@/components/genos/ui";
import { useAuth } from "@/hooks/use-auth";
import { translateContentType, useLanguage } from "@/lib/language";
import { fetchMovieBoxHighlights, fetchPersonalizedContents, fetchStudioContents, recordRecommendationEvent, type ListArgs, type ContentItem, type MovieBoxHighlight } from "@/lib/social-api";

export const Route = createFileRoute("/movie-box")({
  head: () => seo("Movie Box — GENOS", "Films, séries et créations publiées avec GENOS Studio."),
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
    queryKey: ["personalized-contents", "moviebox-catalog", category, searchQuery, user?.id ?? null],
    initialPageParam: 0,
    queryFn: async ({ pageParam }) => {
      if (searchQuery) {
        return fetchStudioContents({
          ...selected.filter,
          query: searchQuery,
          limit: 24,
          offset: pageParam * 24,
        });
      }

      // Movie Box is the complete catalogue: keep every published Studio creation here,
      // whether or not the recommendation engine has selected it for this viewer.
      const offset = pageParam * 24;
      const [recommended, studioCreations] = await Promise.all([
        fetchPersonalizedContents({
          surface: "moviebox",
          type: selected.filter.type ?? null,
          types: selected.filter.types,
          limit: 24,
          offset,
        }),
        fetchStudioContents({
          ...selected.filter,
          limit: 24,
          offset,
        }),
      ]);
      const seen = new Set<number>();
      return [...recommended, ...studioCreations].filter((item) => {
        if (seen.has(item.id)) return false;
        seen.add(item.id);
        return true;
      });
    },
    getNextPageParam: (lastPage, pages) =>
      lastPage.length >= 24 ? pages.length : undefined,
  });
  const items = catalog.data?.pages.flat() ?? [];
  const impressedMovieIds = useRef(new Set<number>());

  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return;
    const nodes = document.querySelectorAll<HTMLElement>("[data-moviebox-content]");
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting || entry.intersectionRatio < 0.5) continue;
        const id = Number((entry.target as HTMLElement).dataset.movieboxContent);
        if (!Number.isSafeInteger(id) || id <= 0 || impressedMovieIds.current.has(id)) continue;
        impressedMovieIds.current.add(id);
        void recordRecommendationEvent(id, "moviebox", "impression").catch(() => undefined);
        observer.unobserve(entry.target);
      }
    }, { threshold: [0.5] });
    nodes.forEach((node) => observer.observe(node));
    return () => observer.disconnect();
  }, [items]);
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

  const featuredId = feature?.id;
  const feedItems = items.filter((item) => item.id !== featuredId);

  return (
    <Shell reference>
      <section className="shell reference-content">
        <ContentSearchBar value={searchText} onChange={setSearchText} studioOnly />
        <AnimeVoteBanner placement="movie" />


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

        

        <section id="movie-box-publications" className="reference-section">
          <div className="reference-section-heading reference-feed-heading">
            <div><h2><Clapperboard />{searchQuery ? t("search.contentLabel") : t("movie.latest")}</h2></div>
          </div>
          {searchQuery ? <>{catalog.isLoading ? <Skeletons count={4} /> : catalog.isError ? <QueryError retry={() => void catalog.refetch()} /> : <div className="movie-box-feed">{feedItems.map((item) => <MovieBoxPost key={item.id} item={item} />)}</div>}</> : catalog.isLoading ? <Skeletons count={4} /> : catalog.isError ? (
            <QueryError retry={() => void catalog.refetch()} />
          ) : items.length ? (
            <>
              <div className="movie-box-feed">
                {feedItems.map((item, index) => (
                  <Fragment key={item.id}>
                    <MovieBoxPost item={item} />
                  </Fragment>
                ))}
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

function MovieBoxFeedPoster({ item, language }: { item: ContentItem; language: "fr" | "en" }) {
  const [failed, setFailed] = useState(false);
  const poster = item.posterUrl || item.imageUrl;
  if (poster && !failed) {
    return <img src={poster} alt={item.title} loading="lazy" decoding="async" onError={() => setFailed(true)} className="h-full w-full object-contain" />;
  }
  return (
    <div className="reference-media-placeholder relative flex h-full w-full flex-col items-center justify-end overflow-hidden bg-gradient-to-br from-[#31145e] via-[#17102b] to-[#08070d] p-4 text-center" role="img" aria-label={item.title}>
      <div className="pointer-events-none absolute inset-0 opacity-40" style={{ background: "radial-gradient(ellipse at 50% 20%, rgba(139,92,246,.8), transparent 58%)" }} />
      <Film className="relative mb-3 h-9 w-9 text-violet-300/80" />
      <strong className="relative line-clamp-3 text-base font-black leading-tight text-white">{item.title}</strong>
      <span className="relative mt-2 text-[9px] font-semibold uppercase tracking-[.2em] text-violet-200/80">GENOS MOVIE BOX</span>
      {item.creatorName && <span className="relative mt-1 line-clamp-1 text-[10px] text-white/60">{item.creatorName}</span>}
    </div>
  );
}

function MovieBoxPost({ item }: { item: ContentItem }) {
  const { language } = useLanguage();
  return (
    <article className="reference-feed-card movie-box-post-card overflow-hidden" data-moviebox-content={item.id}>
      <ContentLink item={item} className="reference-feed-post-link block">
        <div className="reference-feed-media relative aspect-[2/3] w-full overflow-hidden bg-black">
          <MovieBoxFeedPoster item={item} language={language} />
        </div>
        <div className="reference-feed-copy px-2 py-2">
          <h3 className="line-clamp-2 text-sm font-semibold leading-snug">{item.title}</h3>
        </div>
      </ContentLink>
    </article>
  );
}

function formatMovieBoxRelativeTime(value: string | null, language: "fr" | "en") {
  if (!value) return "";
  const timestamp = new Date(value).getTime();
  if (!Number.isFinite(timestamp)) return "";
  const seconds = Math.max(1, Math.round((Date.now() - timestamp) / 1000));
  const units: [number, Intl.RelativeTimeFormatUnit][] = [[60, "second"], [60, "minute"], [24, "hour"], [7, "day"], [4.345, "week"], [12, "month"], [Number.POSITIVE_INFINITY, "year"]];
  let amount = seconds;
  for (const [limit, unit] of units) {
    if (amount < limit || unit === "year") return new Intl.RelativeTimeFormat(language === "fr" ? "fr-FR" : "en-US", { numeric: "auto" }).format(-Math.round(amount), unit);
    amount /= limit;
  }
  return "";
}


import { Fragment, useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useInfiniteQuery, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowRight, Bookmark, ChevronLeft, ChevronRight, Clapperboard, Film, Flame, Layers, MessageCircle, MoreHorizontal, Play, Sparkles, Star, ThumbsUp, Tv } from "lucide-react";
import { fetchJikanCatalog, type JikanAnime, type JikanCatalogKind } from "@/lib/jikan-api";
import { ContentSearchBar } from "@/components/genos/content-search";
import { AAdsPlacement } from "@/components/genos/aads-ad";
import { CommentsDialog, ContentLink } from "@/components/genos/content-tools";
import { SafetyTools } from "@/components/genos/social-tools";
import { Avatar, QueryError, Shell, Skeletons, Verified, seo } from "@/components/genos/ui";
import { useAuth } from "@/hooks/use-auth";
import { myProfileQuery } from "@/lib/genos-api";
import { translateContentType, useLanguage } from "@/lib/language";
import { toast } from "sonner";
import { favoritesQuery, fetchMovieBoxHighlights, fetchStudioContents, likedContentIdsQuery, toggleFavorite, toggleLike, type ListArgs, type ContentItem, type MovieBoxHighlight } from "@/lib/social-api";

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
  const profile = useQuery(myProfileQuery(viewer));
  const favorites = useQuery(favoritesQuery(viewer));
  const likedContentIds = useQuery(likedContentIdsQuery(profile.data?.id ?? null, items.map((item) => item.id), viewer));
  const featureQuery = useQuery({
    queryKey: ["movie-box-highlights", category, searchQuery, viewer],
    queryFn: () => fetchMovieBoxHighlights({ ...selected.filter, query: searchQuery || null }),
    staleTime: 5 * 60 * 1000,
  });
  const dramaShowQuery = useQuery({
    queryKey: ["movie-box-drama-show", searchQuery, viewer],
    queryFn: () => fetchStudioContents({ type: "drama", query: searchQuery || null, limit: 12 }),
    staleTime: 5 * 60 * 1000,
  });
  const trendingItems = (featureQuery.data ?? [])
    .filter((highlight) => highlight.source === "trending")
    .map((highlight) => highlight.item)
    .filter((item) => item.contentType !== "short" && item.contentType !== "post")
    .slice(0, 12);
  const popularItems = (featureQuery.data ?? [])
    .filter((highlight) => highlight.source === "popular")
    .map((highlight) => highlight.item)
    .filter((item) => item.contentType !== "short" && item.contentType !== "post")
    .slice(0, 12);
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

        <JikanMovieBoxCatalog searchQuery={searchQuery} language={language} />

        <MovieBoxShelf kind="trending" title={language === "fr" ? "Tendances" : "Trending"} items={trendingItems} loading={featureQuery.isLoading} error={featureQuery.isError} retry={() => void featureQuery.refetch()} />
        <AAdsPlacement placement="feed" />
        <MovieBoxShelf kind="popular" title={language === "fr" ? "Populaires" : "Popular"} items={popularItems} loading={featureQuery.isLoading} error={featureQuery.isError} retry={() => void featureQuery.refetch()} />

        <section id="movie-box-publications" className="reference-section">
          <div className="reference-section-heading reference-feed-heading">
            <div><h2><Clapperboard />{searchQuery ? t("search.contentLabel") : t("movie.latest")}</h2></div>
          </div>
          {catalog.isLoading ? <Skeletons count={4} /> : catalog.isError ? (
            <QueryError retry={() => void catalog.refetch()} />
          ) : items.length ? (
            <>
              <div className="movie-box-feed">
                {items.map((item, index) => (
                  <Fragment key={item.id}>
                    <MovieBoxPost
                      item={item}
                      liked={likedContentIds.data?.includes(item.id) ?? false}
                      saved={favorites.data?.includes(item.id) ?? false}
                      hasProfile={Boolean(profile.data)}
                    />
                    {isAdPosition(index + 1) && index < items.length - 1 && <AAdsPlacement placement="feed" />}
                    {index === 4 && (
                      <MovieBoxShelf kind="drama" title="Drama Show !" items={dramaShowQuery.data ?? []} loading={dramaShowQuery.isLoading} error={dramaShowQuery.isError} retry={() => void dramaShowQuery.refetch()} />
                    )}
                  </Fragment>
                ))}
              </div>
              {!catalog.hasNextPage && items.length > 0 && items.length < 5 && (
                <MovieBoxShelf kind="drama" title="Drama Show !" items={dramaShowQuery.data ?? []} loading={dramaShowQuery.isLoading} error={dramaShowQuery.isError} retry={() => void dramaShowQuery.refetch()} />
              )}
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

function MovieBoxShelf({ kind, title, items, loading, error, retry }: {
  kind: "trending" | "popular" | "drama";
  title: string;
  items: ContentItem[];
  loading: boolean;
  error: boolean;
  retry: () => void;
}) {
  const { language } = useLanguage();
  const Icon = kind === "trending" ? Flame : kind === "popular" ? Star : Clapperboard;
  return (
    <section className={`reference-section movie-box-shelf movie-box-shelf--${kind}`}>
      <div className="reference-section-heading">
        <h2><Icon />{title}</h2>
        <a href="#movie-box-publications" className="movie-box-shelf-more">{language === "fr" ? "Tout voir" : "View all"}<ArrowRight size={14} /></a>
      </div>
      {loading ? <Skeletons count={4} /> : error ? <QueryError retry={retry} /> : items.length ? (
        <div className="reference-rail movie-box-shelf-rail">
          {items.map((item, index) => <MovieBoxShelfCard key={item.id} item={item} kind={kind} rank={index + 1} />)}
        </div>
      ) : <div className="reference-empty">{language === "fr" ? "Aucun contenu disponible pour le moment." : "No content available yet."}</div>}
    </section>
  );
}

function MovieBoxShelfCard({ item, kind, rank }: { item: ContentItem; kind: "trending" | "popular" | "drama"; rank: number }) {
  const { language } = useLanguage();
  return (
    <ContentLink item={item} className={`reference-card reference-card--portrait movie-box-shelf-card movie-box-shelf-card--${kind}`}>
      <div className="reference-card-media movie-box-shelf-media">
        {item.posterUrl || item.imageUrl ? (
          <img src={item.posterUrl || item.imageUrl || ""} alt={item.title} loading="lazy" />
        ) : item.playbackUrl ? (
          <video src={item.playbackUrl} poster={item.posterUrl ?? item.imageUrl ?? undefined} preload="metadata" muted playsInline />
        ) : <div className="reference-media-placeholder" aria-hidden="true" />}
        {kind === "trending" && <span className="movie-box-trend-rank">{rank}</span>}
        {kind === "popular" && <span className="movie-box-popular-mark" aria-label={language === "fr" ? "Populaire" : "Popular"}><Star size={12} fill="currentColor" /></span>}
        {kind === "drama" && <div className="movie-box-drama-caption"><h3>{item.title}</h3></div>}
      </div>
      {kind !== "drama" && <h3>{item.title}</h3>}
      <p>{kind === "trending" ? translateContentType(item.contentType, language) : item.creatorName}</p>
    </ContentLink>
  );
}

function isAdPosition(position: number) {
  // Repeat the requested 1, 5, 8 rhythm with alternating gaps of four and three posts.
  return position % 7 === 1 || position % 7 === 5;
}

function MovieBoxPost({ item, liked, saved, hasProfile }: { item: ContentItem; liked: boolean; saved: boolean; hasProfile: boolean }) {
  const { language } = useLanguage();
  return (
    <article className="reference-feed-card movie-box-post-card">
      <ContentLink item={item} className="reference-feed-post-link">
        <div className="reference-feed-media">
          {item.posterUrl || item.imageUrl ? (
            <img src={item.posterUrl || item.imageUrl || ""} alt={item.title} loading="lazy" />
          ) : item.playbackUrl ? (
            <video src={item.playbackUrl} poster={item.posterUrl ?? item.imageUrl ?? undefined} preload="metadata" muted playsInline />
          ) : (
            <div className="reference-media-placeholder" aria-hidden="true" />
          )}
          <span className="movie-box-type-badge">{translateContentType(item.contentType, language)}</span>
        </div>
        <div className="reference-feed-copy">
          <h3>{item.title}</h3>
          {item.synopsis && <p className="reference-feed-synopsis">{item.synopsis}</p>}
        </div>
      </ContentLink>
      <div className="reference-feed-meta">
        <Link to="/@{$username}" params={{ username: item.creatorUsername }} className="reference-feed-creator">
          <span className="reference-feed-avatar"><Avatar name={item.creatorName} url={item.creatorAvatar} /></span>
          <span className="reference-feed-creator-copy">
            <strong>{item.creatorName}{item.creatorVerified && <Verified />}</strong>
            <span>{formatMovieBoxMeta(item, language)}</span>
          </span>
        </Link>
        <MovieBoxPostActions item={item} likedInitially={liked} savedInitially={saved} hasProfile={hasProfile} />
      </div>
    </article>
  );
}

function MovieBoxPostActions({ item, likedInitially, savedInitially, hasProfile }: { item: ContentItem; likedInitially: boolean; savedInitially: boolean; hasProfile: boolean }) {
  const { user } = useAuth();
  const { language, t } = useLanguage();
  const queryClient = useQueryClient();
  const [liked, setLiked] = useState(likedInitially);
  const [saved, setSaved] = useState(savedInitially);
  const [commentsOpen, setCommentsOpen] = useState(false);

  useEffect(() => setLiked(likedInitially), [item.id, likedInitially]);
  useEffect(() => setSaved(savedInitially), [item.id, savedInitially]);

  async function onToggleLike() {
    if (!user || !hasProfile) return;
    const next = !liked;
    setLiked(next);
    try {
      await toggleLike(item.id, liked);
      await queryClient.invalidateQueries({ queryKey: ["liked-content-ids"] });
      await queryClient.invalidateQueries({ queryKey: ["movie-box-highlights"] });
    } catch (error) {
      setLiked(!next);
      toast.error(error instanceof Error ? error.message : (language === "fr" ? "Action impossible." : "Action failed."));
    }
  }

  async function onToggleSaved() {
    if (!user || !hasProfile) return;
    const next = !saved;
    setSaved(next);
    try {
      await toggleFavorite(user.id, item.id, saved);
      await queryClient.invalidateQueries({ queryKey: ["favorites", user.id] });
    } catch (error) {
      setSaved(!next);
      toast.error(error instanceof Error ? error.message : (language === "fr" ? "Enregistrement impossible." : "Could not save."));
    }
  }

  const likeLabel = liked ? (language === "fr" ? "Retirer le J’aime" : "Remove like") : (language === "fr" ? "J’aime" : "Like");
  const commentLabel = language === "fr" ? "Commentaires" : "Comments";
  const saveLabel = saved ? (language === "fr" ? "Retirer des favoris" : "Remove from saved") : (language === "fr" ? "Enregistrer" : "Save");
  const moreLabel = language === "fr" ? "Plus d’options" : "More options";
  const accountPath = user ? "/profile" : "/sign-in";
  const accountLabel = user ? (language === "fr" ? "Créer un profil GENOS" : "Create a GENOS profile") : t("header.signIn");

  return (
    <>
      <div className="reference-feed-actions" aria-label={language === "fr" ? "Actions de la publication" : "Post actions"}>
        {user && hasProfile ? (
          <button type="button" className="reference-feed-action" onClick={() => void onToggleLike()} aria-label={likeLabel} title={likeLabel} aria-pressed={liked}>
            <ThumbsUp size={20} fill={liked ? "currentColor" : "none"} />
          </button>
        ) : (
          <Link to={accountPath} className="reference-feed-action" aria-label={accountLabel} title={accountLabel}><ThumbsUp size={20} /></Link>
        )}
        <button type="button" className="reference-feed-action" onClick={() => setCommentsOpen(true)} aria-label={commentLabel} title={commentLabel}>
          <MessageCircle size={20} />
        </button>
        {user && hasProfile ? (
          <button type="button" className="reference-feed-action" onClick={() => void onToggleSaved()} aria-label={saveLabel} title={saveLabel} aria-pressed={saved}>
            <Bookmark size={20} fill={saved ? "currentColor" : "none"} />
          </button>
        ) : (
          <Link to={accountPath} className="reference-feed-action" aria-label={accountLabel} title={accountLabel}><Bookmark size={20} /></Link>
        )}
        <details className="reference-feed-more">
          <summary className="reference-feed-action" aria-label={moreLabel} title={moreLabel}><MoreHorizontal size={22} /></summary>
          <div className="reference-feed-more-menu">
            {user && hasProfile ? <SafetyTools contentId={item.id} /> : <Link to={accountPath}>{accountLabel}</Link>}
          </div>
        </details>
      </div>
      <CommentsDialog id={item.id} title={item.title} open={commentsOpen} onOpenChange={setCommentsOpen} />
    </>
  );
}

function formatMovieBoxMeta(item: ContentItem, language: "fr" | "en") {
  const count = new Intl.NumberFormat(language === "fr" ? "fr-FR" : "en-US", { notation: "compact", maximumFractionDigits: 1 }).format(item.viewsCount);
  const views = language === "fr" ? "vues" : "views";
  const time = formatMovieBoxRelativeTime(item.publishedAt, language);
  return `${count} ${views}${time ? ` · ${time}` : ""}`;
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


function JikanMovieBoxCatalog({ searchQuery, language }: { searchQuery: string; language: "fr" | "en" }) {
  const [kind, setKind] = useState<JikanCatalogKind>("popular");
  const labels: Array<{ id: JikanCatalogKind; label: string }> = [
    { id: "popular", label: language === "fr" ? "Populaires" : "Popular" },
    { id: "movies", label: language === "fr" ? "Films animés" : "Anime films" },
    { id: "series", label: language === "fr" ? "Séries anime" : "Anime series" },
    { id: "airing", label: language === "fr" ? "En cours" : "Currently airing" },
    { id: "upcoming", label: language === "fr" ? "À venir" : "Upcoming" },
  ];
  const catalog = useQuery({
    queryKey: ["jikan-movie-box", kind, searchQuery],
    queryFn: ({ signal }) => fetchJikanCatalog(kind, searchQuery, signal),
    staleTime: 30 * 60 * 1000,
    gcTime: 60 * 60 * 1000,
    retry: 1,
  });

  return (
    <section className="reference-section movie-box-shelf">
      <div className="reference-section-heading">
        <h2><Film />{searchQuery
          ? (language === "fr" ? "Résultats anime" : "Anime search results")
          : (language === "fr" ? "Catalogue animé · Jikan" : "Anime catalogue · Jikan")}</h2>
      </div>
      <div className="flex flex-wrap gap-2 pb-4" role="group" aria-label={language === "fr" ? "Filtres du catalogue anime" : "Anime catalogue filters"}>
        {labels.map((label) => (
          <button
            key={label.id}
            type="button"
            onClick={() => setKind(label.id)}
            aria-pressed={kind === label.id}
            className={`rounded-full border px-3 py-2 text-xs font-semibold transition-colors ${kind === label.id
              ? "border-violet-400 bg-violet-500/20 text-white"
              : "border-white/10 bg-white/[0.03] text-zinc-400 hover:border-violet-400/50 hover:text-white"}`}
          >
            {label.label}
          </button>
        ))}
      </div>
      {catalog.isLoading ? (
        <Skeletons count={5} />
      ) : catalog.isError ? (
        <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4 text-sm text-zinc-300">
          <p>{catalog.error instanceof Error ? catalog.error.message : (language === "fr" ? "Impossible de charger le catalogue." : "Could not load the catalogue.")}</p>
          <button type="button" className="mt-3 text-violet-300 underline" onClick={() => void catalog.refetch()}>
            {language === "fr" ? "Réessayer" : "Try again"}
          </button>
        </div>
      ) : catalog.data?.length ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
          {catalog.data.map((anime) => <JikanAnimeCard key={anime.mal_id} anime={anime} language={language} />)}
        </div>
      ) : (
        <div className="reference-empty">{language === "fr" ? "Aucun résultat trouvé." : "No results found."}</div>
      )}
      <p className="mt-3 text-xs text-zinc-500">
        {language === "fr"
          ? "Informations et affiches fournies par Jikan / MyAnimeList. La présence d’un titre ici ne garantit pas sa disponibilité en streaming."
          : "Metadata and posters provided by Jikan / MyAnimeList. Listing a title here does not guarantee streaming availability."}
      </p>
    </section>
  );
}

function JikanAnimeCard({ anime, language }: { anime: JikanAnime; language: "fr" | "en" }) {
  const poster = anime.images?.jpg?.large_image_url || anime.images?.jpg?.image_url;
  const title = anime.title_english || anime.title;
  const score = anime.score ? anime.score.toFixed(1) : null;
  const metadata = [anime.type, anime.year ?? anime.aired?.string, anime.episodes ? `${anime.episodes} ${language === "fr" ? "ép." : "eps"}` : null]
    .filter(Boolean)
    .join(" · ");

  return (
    <article className="group min-w-0 overflow-hidden rounded-xl border border-white/10 bg-zinc-950/80 transition-colors hover:border-violet-400/50">
      <a href={anime.url} target="_blank" rel="noreferrer" className="block" aria-label={`${title} — MyAnimeList`}>
        <div className="relative aspect-[2/3] overflow-hidden bg-zinc-900">
          {poster ? (
            <img src={poster} alt={title} loading="lazy" className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]" />
          ) : (
            <div className="flex h-full items-center justify-center px-3 text-center text-xs text-zinc-500">{title}</div>
          )}
          {score && <span className="absolute right-2 top-2 rounded-md bg-black/80 px-2 py-1 text-xs font-bold text-amber-300">★ {score}</span>}
        </div>
        <div className="space-y-1 p-3">
          <h3 className="line-clamp-2 text-sm font-semibold text-white">{title}</h3>
          <p className="text-[11px] text-zinc-400">{metadata || (language === "fr" ? "Anime" : "Anime")}</p>
          {anime.genres?.length ? <p className="line-clamp-1 text-[10px] text-violet-300">{anime.genres.slice(0, 2).map((genre) => genre.name).join(" · ")}</p> : null}
        </div>
      </a>
    </article>
  );
}

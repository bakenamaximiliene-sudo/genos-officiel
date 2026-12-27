import { Fragment, useEffect, useRef, useState, type ReactNode } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useInfiniteQuery, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowRight, Bookmark, Clapperboard, Eye, Flame, Heart, MessageCircle, MoreHorizontal, Sparkles, ThumbsDown, ThumbsUp, Users } from "lucide-react";
import { Avatar, CreatorTile, QueryError, Shell, Skeletons, Verified, seo } from "@/components/genos/ui";
import { homeOverviewQuery, myProfileQuery, recordContentView } from "@/lib/genos-api";
import { useAuth } from "@/hooks/use-auth";
import { favoritesQuery, fetchHomeFeedSearchContents, fetchPersonalizedContents, fetchHomeFeedContents, fetchMovieBoxHighlights, recordRecommendationEvent, homeFeedQuery, toggleFavorite, toggleLike, type ContentItem, type HomeFeedItem, RECOMMENDATION_SESSION_ID } from "@/lib/social-api";
import { CreatorFollowButton, SafetyTools } from "@/components/genos/social-tools";
import { CommentsDialog, ContentLink } from "@/components/genos/content-tools";
import { ContentSearchBar } from "@/components/genos/content-search";
import { TvmazeHomeFeedInsert } from "@/components/genos/tvmaze-catalog";
import { AnimeVoteBanner } from "@/components/genos/anime-vote-banner";
import { translateContentType, useLanguage } from "@/lib/language";
import { toast } from "sonner";
import { syncViewCount } from "@/lib/view-counts";
import { TextWithLinks } from "@/components/genos/text-with-links";

export const Route = createFileRoute("/")({
  head: () => seo("Accueil — GENOS", "Découvrez les films, séries, animés et créateurs de GENOS."),
  component: Home,
});

const categories = [
  { id: "home", key: "nav.home" },
  { id: "following", key: "home.subscriptions" },
  { id: "manga", key: "home.manga" },
  { id: "anime", key: "home.anime" },
  { id: "drama", key: "home.drama" },
  { id: "shorts", key: "home.shorts" },
] as const;
const categoryTypes: Record<string, string | null> = {
  manga: "manga",
  anime: "anime",
  drama: "drama",
  shorts: "short",
};

function Home() {
  const { t } = useLanguage();
  const { user, loading: authLoading } = useAuth();
  const viewer = user?.id ?? null;
  const [category, setCategory] = useState("home");
  const [searchText, setSearchText] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [heroIndex, setHeroIndex] = useState(0);
  useEffect(() => {
    const timer = window.setTimeout(() => {
      const trimmed = searchText.trim();
      setSearchQuery(trimmed.length >= 2 ? trimmed : "");
    }, 250);
    return () => window.clearTimeout(timer);
  }, [searchText]);

  const catalogHighlights = useQuery({ queryKey: ["home-catalog-highlights", "trending-popular"], queryFn: () => fetchMovieBoxHighlights({ limit: 24 }), staleTime: 5 * 60 * 1000 });
  const overview = useQuery(homeOverviewQuery());
  const mine = useQuery(myProfileQuery(viewer));
  const following = useQuery({
    ...homeFeedQuery(mine.data?.id ?? null, viewer),
    enabled: !authLoading && (!user || mine.isSuccess),
  });
  const trending = useQuery({
    queryKey: ["personalized-contents", "home-highlights", viewer, RECOMMENDATION_SESSION_ID],
    queryFn: () => fetchPersonalizedContents({ surface: "home", limit: 24 }),
  });
  const shorts = useQuery({
    queryKey: ["personalized-contents", "shorts-shelf", viewer, RECOMMENDATION_SESSION_ID],
    queryFn: () => fetchPersonalizedContents({ surface: "shorts", type: "short", limit: 12 }),
  });
  const type = categoryTypes[category] ?? null;
  const source = type === "short" ? shorts.data ?? [] : trending.data ?? [];
  const visible = type ? source.filter((item) => item.contentType === type) : source;
  const showFollowing = category === "home" || category === "following";
  const showShorts = category === "home" || category === "shorts";
  const showForYou = category !== "following" && category !== "shorts";
  const feed = useInfiniteQuery({
    queryKey: ["personalized-contents", "home-stream", type, searchQuery, viewer, RECOMMENDATION_SESSION_ID],
    initialPageParam: 0,
    queryFn: ({ pageParam }) =>
      searchQuery
        ? fetchHomeFeedSearchContents({ type, sort: "new", limit: 12, offset: pageParam, query: searchQuery })
        : fetchHomeFeedContents({ type, limit: 12, offset: pageParam }),
    getNextPageParam: (lastPage, pages) =>
      lastPage.length === 12 ? pages.length * 12 : undefined,
    enabled: showForYou,
  });
  const feedItems = feed.data?.pages.flat() ?? [];
  const creatorDiscovery =
    category === "home" && !searchQuery ? (
      overview.isLoading ? (
        <section className="reference-section reference-feed-discovery"><Skeletons /></section>
      ) : overview.isError ? (
        <section className="reference-section reference-feed-discovery"><QueryError retry={() => void overview.refetch()} /></section>
      ) : overview.data?.recentlyJoined.length ? (
        <section className="reference-section reference-feed-discovery">
          <div className="reference-section-heading"><h2><Sparkles />{t("home.discoverCreators")}</h2><Link to="/search">{t("common.viewAll")} <ArrowRight size={14} /></Link></div>
          <div className="reference-rail reference-rail--wide">{overview.data.recentlyJoined.map((person) => <CreatorTile key={person.id} person={person} />)}</div>
        </section>
      ) : null
    ) : null;

  return (
    <Shell reference>
      <section className="shell reference-content">
        <ContentSearchBar value={searchText} onChange={setSearchText} />
        {category === "home" && !searchQuery && <AnimeVoteBanner placement="home" />}
        {category === "home" && !searchQuery && (
          <HomeCatalogHero items={(catalogHighlights.data ?? []).map((entry) => entry.item)} loading={catalogHighlights.isLoading} index={heroIndex} onIndexChange={setHeroIndex} />
        )}
        <nav className="reference-tabs" aria-label={t("home.categories")} role="tablist">
          {categories.map((item) => <button key={item.id} type="button" role="tab" aria-selected={category === item.id} data-active={category === item.id} className="reference-tab" onClick={() => setCategory(item.id)}>{t(item.key)}</button>)}
        </nav>
        {category === "home" && !searchQuery && (
          <>
            <CatalogShelf title="Tendances" source="trending" items={catalogHighlights.data ?? []} loading={catalogHighlights.isLoading} error={catalogHighlights.isError} retry={() => void catalogHighlights.refetch()} />
            <CatalogShelf title="Populaires" source="popular" items={catalogHighlights.data ?? []} loading={catalogHighlights.isLoading} error={catalogHighlights.isError} retry={() => void catalogHighlights.refetch()} />
          </>
        )}


        {showShorts && <ContentShelf title={t("home.shorts")} items={shorts.data ?? []} loading={shorts.isLoading} error={shorts.isError} retry={() => void shorts.refetch()} kind="short" href="/shorts" />}

        {showForYou && <ContentFeed title={searchQuery ? t("search.contentLabel") : t("home.feed")} description={searchQuery ? "" : t("home.feedDescription")} items={feedItems} shorts={shorts.data ?? []} loading={feed.isLoading} error={feed.isError} retry={() => void feed.refetch()} hasMore={Boolean(feed.hasNextPage)} loadingMore={feed.isFetchingNextPage} loadMore={() => void feed.fetchNextPage()} searching={Boolean(searchQuery)} discoverCreators={creatorDiscovery} />}

        {showFollowing && (
          <section className="reference-section">
            <div className="reference-section-heading"><h2><Users />{t("home.following")}</h2><Link to="/search">{t("home.findCreators")} <ArrowRight size={14} /></Link></div>
            {authLoading || (user && mine.isLoading) || following.isLoading ? <Skeletons count={2} /> : user && mine.isError ? <QueryError retry={() => void mine.refetch()} /> : following.isError ? <QueryError retry={() => void following.refetch()} /> : following.data?.followedCreatorCount && following.data.items.length ? <FollowingShelf items={following.data.items} /> : <div className="reference-empty">{t("home.followPrompt")}</div>}
          </section>
        )}
      </section>
    </Shell>
  );
}

function HomeCatalogHero({ items, loading, index, onIndexChange }: { items: ContentItem[]; loading: boolean; index: number; onIndexChange: (index: number) => void }) {
  const featured = items.length ? items[index % items.length] : null;
  return (
    <section className="home-catalog-hero" aria-label="Catalogue GENOS à la une">
      {loading ? <div className="home-catalog-hero__loading"><Skeletons count={1} /></div> : featured ? (
        <>
          <div className="home-catalog-hero__backdrop">{featured.posterUrl || featured.imageUrl ? <img src={featured.posterUrl || featured.imageUrl || ""} alt="" /> : null}<div className="home-catalog-hero__shade" /></div>
          <div className="home-catalog-hero__content">
            <span className="home-catalog-hero__eyebrow"><Flame size={15} /> À LA UNE SUR GENOS</span>
            <span className="home-catalog-hero__type">{featured.contentType}</span>
            <h1>{featured.title}</h1>
            <p>{featured.synopsis || "Découvrez les catalogues tendance et les contenus les plus populaires sur GENOS."}</p>
            <div className="home-catalog-hero__actions"><ContentLink item={featured} className="home-catalog-hero__watch">Découvrir <ArrowRight size={16} /></ContentLink><Link to="/movie-box" className="home-catalog-hero__catalog">Tout le catalogue</Link></div>
          </div>
          <div className="home-catalog-hero__controls">
            <button type="button" aria-label="Catalogue précédent" onClick={() => onIndexChange((index - 1 + items.length) % items.length)} disabled={items.length < 2}>‹</button>
            <div>{items.slice(0, Math.min(items.length, 8)).map((item, i) => <button key={item.id} type="button" aria-label={`Afficher ${item.title}`} aria-current={i === index ? "true" : undefined} data-active={i === index} onClick={() => onIndexChange(i)} />)}</div>
            <button type="button" aria-label="Catalogue suivant" onClick={() => onIndexChange((index + 1) % items.length)} disabled={items.length < 2}>›</button>
          </div>
        </>
      ) : <div className="home-catalog-hero__empty"><span>GENOS</span><h1>Les catalogues à découvrir</h1><p>Les tendances et les contenus populaires apparaîtront ici dès qu’ils seront disponibles.</p><Link to="/movie-box">Explorer Movie Box <ArrowRight size={16} /></Link></div>}
    </section>
  );
}

function CatalogShelf({ title, source, items, loading, error, retry }: { title: string; source: "trending" | "popular"; items: { item: ContentItem; source: "trending" | "popular" }[]; loading: boolean; error: boolean; retry: () => void }) {
  const { t } = useLanguage();
  const selected = items.filter((entry) => entry.source === source).map((entry) => entry.item);
  return (
    <section className="reference-section home-catalog-shelf">
      <div className="reference-section-heading"><h2>{source === "trending" ? <Flame /> : <Sparkles />}{title}</h2><Link to="/movie-box">{t("common.viewAll")} <ArrowRight size={14} /></Link></div>
      {loading ? <Skeletons count={4} /> : error ? <QueryError retry={retry} /> : selected.length ? (
        <div className="reference-rail home-catalog-shelf__rail">
          {selected.slice(0, 16).map((item, index) => <ContentLink key={item.id} item={item} className="reference-card home-catalog-shelf__card">
            <div className="reference-card-media">{item.posterUrl || item.imageUrl ? <img src={item.posterUrl || item.imageUrl || ""} alt={item.title} loading="lazy" /> : <div className="reference-media-placeholder" />}{source === "trending" && <span className="home-catalog-shelf__rank">{index + 1}</span>}</div>
            <h3>{item.title}</h3><p>{item.viewsCount.toLocaleString()} {t("common.views")}</p>
          </ContentLink>)}
        </div>
      ) : <div className="reference-empty">Aucun contenu dans ce catalogue pour le moment.</div>}
    </section>
  );
}

function FeaturedContent({ item }: { item: ContentItem }) {
  const { language, t } = useLanguage();
  return (
    <article className="reference-feature">
      <ContentLink item={item} className="block">
        <div className="reference-card-media">
          {item.posterUrl || item.imageUrl ? <img src={item.posterUrl || item.imageUrl || ""} alt={item.title} loading="eager" /> : item.playbackUrl ? <video src={item.playbackUrl} poster={item.posterUrl ?? item.imageUrl ?? undefined} preload="metadata" muted playsInline /> : <div className="reference-media-placeholder" aria-hidden="true" />}
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/5 to-black/20" />
          <span className="absolute bottom-3 left-3 rounded-full bg-amber-700/90 px-3 py-1 text-[10px] font-semibold">{translateContentType(item.contentType, language)}</span>
          
        </div>
        <h1>{item.title}</h1>
        <p><TextWithLinks text={item.synopsis} /></p>
      </ContentLink>
      <div className="reference-feature-author">
        <Link to="/@{$username}" params={{ username: item.creatorUsername }}><Avatar name={item.creatorName} url={item.creatorAvatar} /></Link>
        <div><p><Link to="/@{$username}" params={{ username: item.creatorUsername }}>{item.creatorName}</Link>{item.creatorVerified && <Verified />}</p><small>{item.viewsCount.toLocaleString()} {t("common.views")} · {item.likesCount.toLocaleString()} {t("common.likes")}</small></div>
        <CreatorFollowButton profileId={item.creatorId} username={item.creatorUsername} compact />
      </div>
    </article>
  );
}

function ContentShelf({ title, items, loading, error, retry, kind, href }: { title: string; items: ContentItem[]; loading: boolean; error: boolean; retry: () => void; kind: "short" | "wide"; href: "/shorts" | "/movie-box" }) {
  const { language, t } = useLanguage();
  return (
    <section className="reference-section">
      <div className="reference-section-heading"><h2>{kind === "short" ? <Clapperboard /> : <Flame />}{title}</h2><Link to={href}>{t("common.viewAll")} <ArrowRight size={14} /></Link></div>
      {loading ? <Skeletons count={3} /> : error ? <QueryError retry={retry} /> : items.length ? (
        <div className={kind === "short" ? "reference-rail" : "reference-rail reference-rail--wide"}>
          {items.slice(0, 12).map((item) => <ContentLink key={item.id} item={item} className={kind === "short" ? "reference-card reference-card--short" : "reference-card"}>
            <div className="reference-card-media">{item.posterUrl || item.imageUrl ? <img src={item.posterUrl || item.imageUrl || ""} alt={item.title} loading="lazy" /> : item.playbackUrl ? <video src={item.playbackUrl} poster={item.posterUrl ?? item.imageUrl ?? undefined} preload="metadata" muted playsInline /> : <div className="reference-media-placeholder" aria-hidden="true" />}</div>
            <h3>{item.title}</h3><p>{item.viewsCount.toLocaleString()} {t("common.views")} · {translateContentType(item.contentType, language)}</p>
          </ContentLink>)}
        </div>
      ) : <div className="reference-empty">{t("home.noFeed")}</div>}
    </section>
  );
}


function selectShorts(items: ContentItem[], selectionIndex: number) {
  const count = Math.min(3, items.length);
  const start = (selectionIndex * 3) % items.length;
  return Array.from({ length: count }, (_, offset) => items[(start + offset) % items.length]).filter((item): item is ContentItem => item !== undefined);
}

function ShortsSelection({ items }: { items: ContentItem[] }) {
  const { t } = useLanguage();
  return (
    <section className="reference-feed-short-selection">
      <div className="reference-section-heading">
        <h2><Clapperboard />{t("home.shorts")}</h2>
        <Link to="/shorts" search={{ contentId: undefined }}>{t("common.viewAll")} <ArrowRight size={14} /></Link>
      </div>
      <div className="reference-rail">
        {items.map((item) => (
          <ContentLink key={item.id} item={item} className="reference-card reference-card--short">
            <div className="reference-card-media">
              {item.posterUrl || item.imageUrl ? <img src={item.posterUrl || item.imageUrl || ""} alt={item.title} loading="lazy" /> : item.playbackUrl ? <video src={item.playbackUrl} poster={item.posterUrl ?? item.imageUrl ?? undefined} preload="metadata" muted playsInline /> : <div className="reference-media-placeholder" aria-hidden="true" />}
            </div>
            <h3>{item.title}</h3>
          </ContentLink>
        ))}
      </div>
    </section>
  );
}

function FollowingShelf({ items }: { items: HomeFeedItem[] }) {
  return <div className="reference-rail reference-rail--wide">{items.slice(0, 12).map((item) => <ContentLink key={item.id} item={item} className="reference-card"><div className="reference-card-media">{item.posterUrl || item.imageUrl ? <img src={item.posterUrl || item.imageUrl || ""} alt={item.title} loading="lazy" /> : item.playbackUrl ? <video src={item.playbackUrl} poster={item.posterUrl ?? item.imageUrl ?? undefined} preload="metadata" muted playsInline /> : <div className="reference-media-placeholder" aria-hidden="true" />}</div><h3>{item.title}</h3><p>{item.creatorName}</p></ContentLink>)}</div>;
}

function ContentFeed({
  title,
  description,
  items,
  shorts,
  loading,
  error,
  retry,
  hasMore,
  loadingMore,
  loadMore,
  searching,
  discoverCreators,
}: {
  title: string;
  description: string;
  items: ContentItem[];
  shorts: ContentItem[];
  loading: boolean;
  error: boolean;
  retry: () => void;
  hasMore: boolean;
  loadingMore: boolean;
  loadMore: () => void;
  searching: boolean;
  discoverCreators: ReactNode;
}) {
  const { user } = useAuth();
  const { language, t } = useLanguage();
  const favorites = useQuery(favoritesQuery(user?.id ?? null));
  const queryClient = useQueryClient();
  const [hiddenIds, setHiddenIds] = useState<number[]>([]);
  const [selectedPhoto, setSelectedPhoto] = useState<{ url: string; title: string } | null>(null);
  const visibleItems = items.filter((item) => !hiddenIds.includes(item.id));
  const shortIds = visibleItems.filter((item) => item.contentType === "short").map((item) => item.id);
  const autoPlayShortIds = new Set(shortIds.filter((_, index) => (index + 1) % 3 === 0));
  const impressedIds = useRef(new Set<number>());

  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return;
    const nodes = document.querySelectorAll<HTMLElement>("[data-genos-feed-content]");
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        const card = entry.target as HTMLElement;
        const autoPlayVideo = card.querySelector<HTMLVideoElement>("video[data-genos-autoplay-short=\"true\"]");
        if (autoPlayVideo) {
          if (entry.isIntersecting && entry.intersectionRatio >= 0.5) {
            void autoPlayVideo.play().catch(() => undefined);
          } else {
            autoPlayVideo.pause();
          }
        }
        if (!entry.isIntersecting || entry.intersectionRatio < 0.5) continue;
        const id = Number(card.dataset.genosFeedContent);
        if (!Number.isSafeInteger(id) || id <= 0 || impressedIds.current.has(id)) continue;
        impressedIds.current.add(id);
        void recordRecommendationEvent(id, "home", "impression").catch(() => undefined);
        void recordContentView(id).then((count) => {
          if (count !== null) {
            syncViewCount(queryClient, id, count);
            observer.unobserve(entry.target);
          } else {
            impressedIds.current.delete(id);
          }
        });
      }
    }, { threshold: [0.5] });
    nodes.forEach((node) => observer.observe(node));
    return () => observer.disconnect();
  }, [visibleItems, queryClient]);

  return (
    <section className="reference-section">
      <div className="reference-section-heading reference-feed-heading">
        <div><h2><Flame />{title}</h2>{description && <p>{description}</p>}</div>
      </div>
      {loading ? <Skeletons count={3} /> : error ? <QueryError retry={retry} /> : visibleItems.length ? (
        <>
          <div className="reference-feed-grid">
            {visibleItems.map((item, index) => (
              <Fragment key={item.id}>
                <article className="reference-feed-card" data-genos-feed-content={item.id}>
                  <ContentLink item={item} className="reference-feed-post-link">
                    <div className="reference-feed-media">
                      {item.playbackUrl ? <PersonalizedFeedVideo item={item} autoPlay={autoPlayShortIds.has(item.id)} /> : item.posterUrl || item.imageUrl ? <img src={item.posterUrl || item.imageUrl || ""} alt={item.title} loading="lazy" onClick={(event) => { event.preventDefault(); event.stopPropagation(); setSelectedPhoto({ url: item.posterUrl || item.imageUrl || "", title: item.title }); }} /> : <div className="reference-media-placeholder" aria-hidden="true" />}
                      {(item.contentType === "short" || item.playbackUrl) && <span className="reference-feed-media-type">{item.contentType === "short" ? "Short" : "Vidéo"}</span>}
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
                        <span>{formatCount(item.viewsCount, language)} {t("common.views")}{formatRelativeTime(item.publishedAt, language) && <> · {formatRelativeTime(item.publishedAt, language)}</>}</span>
                      </span>
                    </Link>
                    <FeedPostActions
                      item={item}
                      saved={favorites.data?.includes(item.id) ?? false}
                      onNotInterested={() => { void recordRecommendationEvent(item.id, "home", "not_interested").then(() => queryClient.invalidateQueries({ queryKey: ["personalized-contents"] })).catch(() => undefined); setHiddenIds((current) => current.includes(item.id) ? current : [...current, item.id]); }}
                    />
                  </div>
                  <div className="flex flex-wrap items-center gap-4 px-3 pb-3 text-xs text-muted-foreground" aria-live="polite" aria-label="Statistiques de la publication">
                    <span className="inline-flex items-center gap-1.5"><Eye size={14} />{formatCount(item.viewsCount, language)} {t("common.views")}</span>
                    <span className="inline-flex items-center gap-1.5"><Heart size={14} />{formatCount(item.likesCount, language)} {t("common.likes")}</span>
                    <span className="inline-flex items-center gap-1.5"><MessageCircle size={14} />{formatCount(item.commentsCount, language)} {language === "fr" ? "commentaires" : "comments"}</span>
                  </div>
                </article>
                {index === 4 && !searching && <TvmazeHomeFeedInsert language={language} />}
                {shorts.length > 0 && (index + 1) % 10 === 0 && (
                  <ShortsSelection items={selectShorts(shorts, Math.floor((index + 1) / 10) - 1)} />
                )}
                {discoverCreators && (index === 2 || (visibleItems.length < 3 && index === visibleItems.length - 1)) && (
                  <div className="reference-feed-discovery">{discoverCreators}</div>
                )}
              </Fragment>
            ))}
          </div>
          {hasMore && <button type="button" className="reference-load-more" onClick={loadMore} disabled={loadingMore}>{loadingMore ? t("common.loading") : t("common.loadMore")}</button>}
          {selectedPhoto && <div className="genos-photo-viewer" role="dialog" aria-modal="true" aria-label={selectedPhoto.title} onClick={() => setSelectedPhoto(null)}><button type="button" className="genos-photo-viewer__close" aria-label="Fermer" onClick={() => setSelectedPhoto(null)}>×</button><img src={selectedPhoto.url} alt={selectedPhoto.title} onClick={(event) => event.stopPropagation()} /><p>{selectedPhoto.title}</p></div>}
        </>
      ) : <div className="reference-empty">{searching ? t("common.noResults") : t("home.noFeed")}</div>}
    </section>
  );
}

function PersonalizedFeedVideo({ item, autoPlay }: { item: ContentItem; autoPlay: boolean }) {
  const lastProgressRef = useRef(0);
  const lastTimeRef = useRef(0);
  const completionSentRef = useRef(false);

  return (
    <video
      src={item.playbackUrl ?? undefined}
      poster={item.posterUrl ?? item.imageUrl ?? undefined}
      preload="metadata"
      muted
      playsInline
      loop
      data-genos-autoplay-short={autoPlay ? "true" : undefined}
      onPlay={() => {
        completionSentRef.current = false;
        void recordRecommendationEvent(item.id, "home", "watch_start").catch(() => undefined);
      }}
      onTimeUpdate={(event) => {
        const video = event.currentTarget;
        const current = video.currentTime;
        const duration = video.duration;
        if (current + 0.75 < lastTimeRef.current) {
          completionSentRef.current = false;
          void recordRecommendationEvent(item.id, "home", "replay").catch(() => undefined);
        }
        if (duration > 0 && current >= duration * 0.9 && !completionSentRef.current) {
          completionSentRef.current = true;
          void recordRecommendationEvent(item.id, "home", "watch_complete", current, Math.min(1, current / duration)).catch(() => undefined);
        } else if (duration > 0 && current - lastProgressRef.current >= 3) {
          lastProgressRef.current = current;
          void recordRecommendationEvent(item.id, "home", "watch_progress", current, Math.min(1, current / duration)).catch(() => undefined);
        }
        lastTimeRef.current = current;
      }}
      onPause={(event) => {
        const video = event.currentTarget;
        if (video.currentTime > 1 && Number.isFinite(video.duration) && video.duration > 0 && video.currentTime / video.duration < 0.9) {
          void recordRecommendationEvent(item.id, "home", "skip", video.currentTime, Math.min(1, video.currentTime / video.duration)).catch(() => undefined);
        }
      }}
    />
  );
}

function FeedPostActions({ item, saved, onNotInterested }: { item: ContentItem; saved: boolean; onNotInterested: () => void }) {
  const { user } = useAuth();
  const { language, t } = useLanguage();
  const queryClient = useQueryClient();
  const [liked, setLiked] = useState(item.likedByMe);
  const [isSaved, setIsSaved] = useState(saved);
  const [commentsOpen, setCommentsOpen] = useState(false);

  useEffect(() => setLiked(item.likedByMe), [item.id, item.likedByMe]);
  useEffect(() => setIsSaved(saved), [saved]);

  async function onToggleLike() {
    if (!user) return;
    const next = !liked;
    setLiked(next);
    try {
      await toggleLike(item.id, liked);
      if (next) await recordRecommendationEvent(item.id, "home", "like").catch(() => undefined);
      await queryClient.invalidateQueries({ queryKey: ["contents"] });
      await queryClient.invalidateQueries({ queryKey: ["personalized-contents"] });
    } catch (error) {
      setLiked(!next);
      toast.error(error instanceof Error ? error.message : t("shorts.actionError"));
    }
  }

  async function onToggleSaved() {
    if (!user) return;
    const next = !isSaved;
    setIsSaved(next);
    try {
      await toggleFavorite(user.id, item.id, isSaved);
      if (next) await recordRecommendationEvent(item.id, "home", "favorite").catch(() => undefined);
      await queryClient.invalidateQueries({ queryKey: ["favorites", user.id] });
      await queryClient.invalidateQueries({ queryKey: ["personalized-contents"] });
    } catch (error) {
      setIsSaved(!next);
      toast.error(error instanceof Error ? error.message : t("shorts.saveError"));
    }
  }

  const likeLabel = liked ? t("shorts.removeLike") : t("shorts.like");
  const commentLabel = t("shorts.comments");
  const saveLabel = isSaved ? t("shorts.removeSaved") : t("shorts.save");
  const hideLabel = language === "fr" ? "Masquer cette publication" : "Hide this post";
  const moreLabel = language === "fr" ? "Plus d’options" : "More options";

  return (
    <>
      <div className="reference-feed-actions" aria-label={language === "fr" ? "Actions de la publication" : "Post actions"}>
        {user ? (
          <button type="button" className="reference-feed-action" onClick={() => void onToggleLike()} aria-label={likeLabel} title={likeLabel} aria-pressed={liked}>
            <ThumbsUp size={20} />
          </button>
        ) : (
          <Link to="/sign-in" className="reference-feed-action" aria-label={t("shorts.signInLike")} title={t("shorts.signInLike")}>
            <ThumbsUp size={20} />
          </Link>
        )}
        <button type="button" className="reference-feed-action" onClick={onNotInterested} aria-label={hideLabel} title={hideLabel}>
          <ThumbsDown size={20} />
        </button>
        <button type="button" className="reference-feed-action" onClick={() => setCommentsOpen(true)} aria-label={commentLabel} title={commentLabel}>
          <MessageCircle size={20} />
        </button>
        {user ? (
          <button type="button" className="reference-feed-action" onClick={() => void onToggleSaved()} aria-label={saveLabel} title={saveLabel} aria-pressed={isSaved}>
            <Bookmark size={20} fill={isSaved ? "currentColor" : "none"} />
          </button>
        ) : (
          <Link to="/sign-in" className="reference-feed-action" aria-label={t("shorts.signInSave")} title={t("shorts.signInSave")}>
            <Bookmark size={20} />
          </Link>
        )}
        <details className="reference-feed-more">
          <summary className="reference-feed-action" aria-label={moreLabel} title={moreLabel}><MoreHorizontal size={22} /></summary>
          <div className="reference-feed-more-menu">
            {user ? <SafetyTools contentId={item.id} /> : <Link to="/sign-in">{t("header.signIn")}</Link>}
          </div>
        </details>
      </div>
      <CommentsDialog id={item.id} title={item.title} open={commentsOpen} onOpenChange={setCommentsOpen} />
    </>
  );
}

function formatCount(value: number, language: "fr" | "en") {
  return new Intl.NumberFormat(language === "fr" ? "fr-FR" : "en-US", { notation: "compact", maximumFractionDigits: 1 }).format(value);
}

function formatRelativeTime(value: string | null, language: "fr" | "en") {
  if (!value) return "";
  const timestamp = new Date(value).getTime();
  if (!Number.isFinite(timestamp)) return "";
  const seconds = Math.max(1, Math.round((Date.now() - timestamp) / 1000));
  const units: [number, Intl.RelativeTimeFormatUnit][] = [
    [60, "second"], [60, "minute"], [24, "hour"], [7, "day"], [4.345, "week"], [12, "month"], [Number.POSITIVE_INFINITY, "year"],
  ];
  let amount = seconds;
  for (const [limit, unit] of units) {
    if (amount < limit || unit === "year") {
      return new Intl.RelativeTimeFormat(language === "fr" ? "fr-FR" : "en-US", { numeric: "auto" }).format(-Math.round(amount), unit);
    }
    amount /= limit;
  }
  return "";
}

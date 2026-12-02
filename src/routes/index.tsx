import { Fragment, useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { ArrowRight, Clapperboard, Flame, Sparkles, Users } from "lucide-react";
import { Avatar, CreatorTile, QueryError, Shell, Skeletons, Verified, seo } from "@/components/genos/ui";
import { homeOverviewQuery, myProfileQuery } from "@/lib/genos-api";
import { useAuth } from "@/hooks/use-auth";
import { contentsQuery, fetchContents, homeFeedQuery, type ContentItem, type HomeFeedItem } from "@/lib/social-api";
import { CreatorFollowButton } from "@/components/genos/social-tools";
import { ContentLink } from "@/components/genos/content-tools";
import { ContentSearchBar } from "@/components/genos/content-search";
import { translateContentType, useLanguage } from "@/lib/language";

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
  useEffect(() => {
    const timer = window.setTimeout(() => {
      const trimmed = searchText.trim();
      setSearchQuery(trimmed.length >= 2 ? trimmed : "");
    }, 250);
    return () => window.clearTimeout(timer);
  }, [searchText]);

  const overview = useQuery(homeOverviewQuery());
  const mine = useQuery(myProfileQuery(viewer));
  const following = useQuery({
    ...homeFeedQuery(mine.data?.id ?? null, viewer),
    enabled: !authLoading && (!user || mine.isSuccess),
  });
  const trending = useQuery(contentsQuery({ sort: "trending", limit: 24 }, viewer));
  const shorts = useQuery(contentsQuery({ type: "short", sort: "new", limit: 12 }, viewer));
  const type = categoryTypes[category] ?? null;
  const source = type === "short" ? shorts.data ?? [] : trending.data ?? [];
  const visible = type ? source.filter((item) => item.contentType === type) : source;
  const feature = category === "following" ? null : visible[0] ?? null;
  const showFollowing = category === "home" || category === "following";
  const showShorts = category === "home" || category === "shorts";
  const showForYou = category !== "following" && category !== "shorts";
  const feed = useInfiniteQuery({
    queryKey: ["home-stream", type, searchQuery, viewer],
    initialPageParam: 0,
    queryFn: ({ pageParam }) =>
      fetchContents({
        type,
        sort: "new",
        limit: 12,
        offset: pageParam,
        query: searchQuery || null,
      }),
    getNextPageParam: (lastPage, pages) =>
      lastPage.length === 12 ? pages.length * 12 : undefined,
    enabled: showForYou,
  });
  const feedItems = feed.data?.pages.flat() ?? [];

  return (
    <Shell reference>
      <section className="shell reference-content">
        <ContentSearchBar value={searchText} onChange={setSearchText} />
        <nav className="reference-tabs" aria-label={t("home.categories")} role="tablist">
          {categories.map((item) => <button key={item.id} type="button" role="tab" aria-selected={category === item.id} data-active={category === item.id} className="reference-tab" onClick={() => setCategory(item.id)}>{t(item.key)}</button>)}
        </nav>

{showForYou && <ContentFeed title={searchQuery ? t("search.contentLabel") : t("home.feed")} description={searchQuery ? "" : t("home.feedDescription")} items={feedItems} shorts={shorts.data ?? []} loading={feed.isLoading} error={feed.isError} retry={() => void feed.refetch()} hasMore={Boolean(feed.hasNextPage)} loadingMore={feed.isFetchingNextPage} loadMore={() => void feed.fetchNextPage()} searching={Boolean(searchQuery)} />}

        {category !== "following" && (trending.isLoading || (category === "shorts" && shorts.isLoading)) ? (
          <div className="reference-feature"><Skeletons count={1} /></div>
        ) : category !== "following" && feature ? <FeaturedContent item={feature} /> : category !== "following" ? (
          <div className="reference-banner">
            <div className="absolute inset-0 bg-gradient-to-r from-[#100b1f] via-[#23104a] to-[#09080e]" />
            <div className="reference-banner-copy"><h1>GENOS<br /><span>{t("home.featuredTagline")}</span></h1><p>{t("home.featuredDescription")}</p><Link to="/movie-box" className="reference-cta mt-4 inline-flex items-center gap-2 px-5 py-2.5 text-xs font-bold">{t("common.explore")} <ArrowRight size={15} /></Link></div>
          </div>
        ) : null}

        {showShorts && <ContentShelf title={t("home.shorts")} items={shorts.data ?? []} loading={shorts.isLoading} error={shorts.isError} retry={() => void shorts.refetch()} kind="short" href="/shorts" />}

        {showFollowing && (
          <section className="reference-section">
            <div className="reference-section-heading"><h2><Users />{t("home.following")}</h2><Link to="/search">{t("home.findCreators")} <ArrowRight size={14} /></Link></div>
            {authLoading || (user && mine.isLoading) || following.isLoading ? <Skeletons count={2} /> : user && mine.isError ? <QueryError retry={() => void mine.refetch()} /> : following.isError ? <QueryError retry={() => void following.refetch()} /> : following.data?.followedCreatorCount && following.data.items.length ? <FollowingShelf items={following.data.items} /> : <div className="reference-empty">{t("home.followPrompt")}</div>}
          </section>
        )}
        {overview.isLoading ? <section className="reference-section"><Skeletons /></section> : overview.isError ? <section className="reference-section"><QueryError retry={() => void overview.refetch()} /></section> : overview.data?.recentlyJoined.length ? (
          <section className="reference-section"><div className="reference-section-heading"><h2><Sparkles />{t("home.discoverCreators")}</h2><Link to="/search">{t("common.viewAll")} <ArrowRight size={14} /></Link></div><div className="reference-rail reference-rail--wide">{overview.data.recentlyJoined.map((person) => <CreatorTile key={person.id} person={person} />)}</div></section>
        ) : null}
      </section>
    </Shell>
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
          <span className="absolute bottom-3 left-3 rounded-full bg-violet-700/90 px-3 py-1 text-[10px] font-semibold">{translateContentType(item.contentType, language)}</span>
          
        </div>
        <h1>{item.title}</h1>
        <p>{item.synopsis}</p>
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
  return Array.from({ length: count }, (_, offset) => items[(start + offset) % items.length]);
}

function ShortsSelection({ items }: { items: ContentItem[] }) {
  const { t } = useLanguage();
  return (
    <section className="reference-feed-short-selection">
      <div className="reference-section-heading">
        <h2><Clapperboard />{t("home.shorts")}</h2>
        <Link to="/shorts">{t("common.viewAll")} <ArrowRight size={14} /></Link>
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
}) {
  const { language, t } = useLanguage();

  return (
    <section className="reference-section">
      <div className="reference-section-heading reference-feed-heading">
        <div><h2><Flame />{title}</h2>{description && <p>{description}</p>}</div>
      </div>
      {loading ? <Skeletons count={3} /> : error ? <QueryError retry={retry} /> : items.length ? (
        <>
          <div className="reference-feed-grid">
            {items.map((item, index) => (
              <Fragment key={item.id}>
                <ContentLink item={item} className="reference-feed-card">
                  <div className="reference-feed-media">
                    {item.posterUrl || item.imageUrl ? <img src={item.posterUrl || item.imageUrl || ""} alt={item.title} loading="lazy" /> : item.playbackUrl ? <video src={item.playbackUrl} poster={item.posterUrl ?? item.imageUrl ?? undefined} preload="metadata" muted playsInline /> : <div className="reference-media-placeholder" aria-hidden="true" />}
                  </div>
                  <div className="reference-feed-copy">
                    <h3>{item.title}</h3>
                    <p>{item.creatorName} · {translateContentType(item.contentType, language)}</p>
                    {item.synopsis && <p className="reference-feed-synopsis">{item.synopsis}</p>}
                  </div>
                </ContentLink>
                {shorts.length > 0 && (index + 1) % 10 === 0 && (
                  <ShortsSelection items={selectShorts(shorts, Math.floor((index + 1) / 10) - 1)} />
                )}
              </Fragment>
            ))}
          </div>
          {hasMore && <button type="button" className="reference-load-more" onClick={loadMore} disabled={loadingMore}>{loadingMore ? t("common.loading") : t("common.loadMore")}</button>}
        </>
      ) : <div className="reference-empty">{searching ? t("common.noResults") : t("home.noFeed")}</div>}
    </section>
  );
}

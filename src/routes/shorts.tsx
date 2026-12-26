import { useCallback } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useInfiniteQuery } from "@tanstack/react-query";
import {
  Camera,
  Clapperboard,
  House,
  LoaderCircle,
  Search,
  UserRound,
} from "lucide-react";
import { Shell, seo } from "@/components/genos/ui";
import { ShortsFeed } from "@/components/genos/shorts-feed";
import { useAuth } from "@/hooks/use-auth";
import { fetchShortsContents, fetchPersonalizedContents, RECOMMENDATION_SESSION_ID } from "@/lib/social-api";
import { useLanguage } from "@/lib/language";

export const Route = createFileRoute("/shorts")({
  validateSearch: (search: Record<string, unknown>) => {
    const contentId = Number(search['contentId']);
    return {
      contentId:
        Number.isSafeInteger(contentId) && contentId > 0
          ? contentId
          : undefined,
    };
  },
  head: () =>
    seo(
      "Shorts — GENOS",
      "Des vidéos courtes à découvrir en faisant défiler le fil GENOS.",
    ),
  component: Shorts,
});

function Shorts() {
  const { t } = useLanguage();
  const { user } = useAuth();
  const { contentId } = Route.useSearch();
  const shorts = useInfiniteQuery({
    queryKey: ["personalized-contents", "shorts", user?.id ?? null, RECOMMENDATION_SESSION_ID],
    initialPageParam: 0,
    queryFn: async ({ pageParam }) => {
      try {
        return await fetchPersonalizedContents({
          surface: "shorts",
          type: "short",
          limit: 20,
          offset: pageParam,
        });
      } catch (recommendationError) {
        // Keep Shorts available if the recommendation RPC is temporarily unavailable.
        console.warn("GENOS Shorts: personalized feed unavailable; using the standard published feed.", recommendationError);
        return fetchShortsContents({
          limit: 20,
          offset: pageParam,
        });
      }
    },
    retry: 2,
    refetchOnWindowFocus: true,
    getNextPageParam: (lastPage, pages) => lastPage.length === 20 ? pages.length * 20 : undefined,
  });
  const items = shorts.data?.pages.flat() ?? [];
  const loadMore = useCallback(() => {
    if (shorts.hasNextPage && !shorts.isFetchingNextPage) void shorts.fetchNextPage();
  }, [shorts.fetchNextPage, shorts.hasNextPage, shorts.isFetchingNextPage]);

  return (
    <Shell immersive>
      <section className="shorts-feed-page">
        <header className="shorts-feed-toolbar">
          <h1>
            <Clapperboard size={20} />
            {t("nav.shorts")}
          </h1>
          <nav
            className="shorts-feed-toolbar__actions"
            aria-label={t("shorts.actions")}
          >
            <Link to="/" aria-label={t("shorts.backHome")}>
              <House size={19} />
            </Link>
            <Link to="/publish" aria-label={t("shorts.publish")}>
              <Camera size={19} />
            </Link>
            <Link to="/search" aria-label={t("header.search")}>
              <Search size={19} />
            </Link>
            <Link to="/profile" aria-label={t("shorts.profile")}>
              <UserRound size={19} />
            </Link>
          </nav>
        </header>

        {shorts.isLoading ? (
          <div className="shorts-feed-state" role="status">
            <LoaderCircle className="animate-spin text-violet-300" size={28} />
            <p>{t("shorts.loading")}</p>
          </div>
        ) : shorts.isError ? (
          <div className="shorts-feed-state" role="alert">
            <p>{t("shorts.loadError")}</p>
            <button
              className="text-violet-300 underline underline-offset-4"
              onClick={() => void shorts.refetch()}
            >
              {t("common.retry")}
            </button>
          </div>
        ) : items.length ? (
          <ShortsFeed items={items} initialItemId={contentId} hasMore={Boolean(shorts.hasNextPage)} loadingMore={shorts.isFetchingNextPage} onLoadMore={loadMore} />
        ) : (
          <div className="shorts-feed-state">
            <Clapperboard className="text-violet-300" size={30} />
            <h2>{t("shorts.emptyTitle")}</h2>
            <p>
              {t("shorts.emptyDescription")}
            </p>
            <Link
              to="/publish"
              className="purple-button rounded-full px-5 py-2.5 text-sm font-semibold"
            >
              {t("shorts.publish")}
            </Link>
          </div>
        )}
      </section>
    </Shell>
  );
}

import { useEffect, useRef, useState } from "react";
import { recordContentView } from "@/lib/genos-api";
import { Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Bookmark,
  Eye,
  Heart,
  MessageCircle,
  Pause,
  Share2,
  Volume2,
  VolumeX,
} from "lucide-react";
import { toast } from "sonner";
import { Avatar } from "@/components/genos/ui";
import { Comments, CommentsDialog } from "@/components/genos/content-tools";
import { AnimeVoteShort } from "@/components/genos/anime-vote-short";
import {
  CreatorFollowButton,
  SafetyTools,
} from "@/components/genos/social-tools";
import { useAuth } from "@/hooks/use-auth";
import {
  favoritesQuery,
  recordRecommendationEvent,
  shareUrl,
  toggleFavorite,
  toggleLike,
  type ContentItem,
} from "@/lib/social-api";
import { useLanguage } from "@/lib/language";
import { syncViewCount } from "@/lib/view-counts";
import { TextWithLinks } from "@/components/genos/text-with-links";
import { OfflineSaveButton } from "@/components/genos/offline-save-button";
import "./shorts-feed.css";

type ShortsFeedProps = {
  items: ContentItem[];
  initialItemId?: number | undefined;
  hasMore?: boolean;
  loadingMore?: boolean;
  onLoadMore?: () => void;
};

export function ShortsFeed({ items, initialItemId, hasMore = false, loadingMore = false, onLoadMore }: ShortsFeedProps) {
  const { t } = useLanguage();
  const feedRef = useRef<HTMLDivElement>(null);
  const initialScrollDoneRef = useRef(false);
  const [activeId, setActiveId] = useState<number | null>(
    initialItemId ?? items[0]?.id ?? null,
  );
  const slides: Array<
    | { type: "short"; item: ContentItem }
    | { type: "anime-vote" }
  > = [{ type: "anime-vote" }];
  items.forEach((item, index) => {
    slides.push({ type: "short", item });
  });

  useEffect(() => {
    const feed = feedRef.current;
    if (!feed) return;
    if (!initialItemId || initialScrollDoneRef.current) return;

    const reel = feed.querySelector<HTMLElement>(
      `[data-content-id="${initialItemId}"]`,
    );
    if (!reel) {
      if (items.length) {
        setActiveId(items[0]?.id ?? null);
        initialScrollDoneRef.current = true;
      }
      return;
    }

    initialScrollDoneRef.current = true;
    setActiveId(initialItemId);
    const top =
      reel.getBoundingClientRect().top -
      feed.getBoundingClientRect().top +
      feed.scrollTop;
    feed.scrollTo({ top, behavior: "auto" });
  }, [initialItemId, items.length]);

  useEffect(() => {
    const feed = feedRef.current;
    const lastItem = items[items.length - 1];
    if (!feed || !lastItem || !hasMore || loadingMore || !onLoadMore || typeof IntersectionObserver === "undefined") return;
    const lastReel = feed.querySelector<HTMLElement>(`[data-content-id="${lastItem.id}"]`);
    if (!lastReel) return;
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        observer.disconnect();
        onLoadMore();
      }
    }, { root: feed, rootMargin: "900px 0px", threshold: 0.01 });
    observer.observe(lastReel);
    return () => observer.disconnect();
  }, [items, hasMore, loadingMore, onLoadMore]);

  useEffect(() => {
    const feed = feedRef.current;
    // Some older Android WebViews do not expose IntersectionObserver.
    // The feed must still render and remain scrollable without autoplay detection.
    if (!feed || typeof IntersectionObserver === "undefined") return;

    let observer: IntersectionObserver;
    try {
      observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
        if (visible) {
          const target = visible.target as HTMLElement;
          if (target.dataset["shortAd"] === "true" || target.dataset["animeVote"] === "true") {
            setActiveId(null);
            return;
          }
          const id = Number(target.dataset["contentId"]);
          if (Number.isFinite(id)) setActiveId(id);
        }
      },
        { root: feed, threshold: [0.55, 0.75, 0.95] },
      );
    } catch (error) {
      console.warn("GENOS Shorts: autoplay observer unavailable; manual playback remains enabled.", error);
      return;
    }

    feed
      .querySelectorAll("[data-short-reel], [data-short-ad], [data-anime-vote]")
      .forEach((reel) => observer.observe(reel));
    return () => observer.disconnect();
  }, [items]);

  return (
    <div
      ref={feedRef}
      className="shorts-reel-feed"
      aria-label={t("shorts.feedLabel")}
    >
      {slides.map((slide) =>
        slide.type === "anime-vote" ? (
          <AnimeVoteShort key="monthly-anime-vote-short" />
        ) : (
          <ShortReel
            key={slide.item.id}
            item={slide.item}
            active={activeId === slide.item.id}
          />
        ),
      )}
    </div>
  );
}

function ShortReel({ item, active }: { item: ContentItem; active: boolean }) {
  const { language, t } = useLanguage();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  useEffect(() => {
    if (!active) return;
    void recordRecommendationEvent(item.id, "shorts", "impression").catch(() => undefined);
    return undefined;
  }, [active, item.id, queryClient]);
  const videoRef = useRef<HTMLVideoElement>(null);
  const lastProgressRef = useRef(0);
  const viewCountSentRef = useRef(false);
  const completionSentRef = useRef(false);

  useEffect(() => {
    if (!active) return;
    return () => {
      const video = videoRef.current;
      if (!video || completionSentRef.current || !Number.isFinite(video.duration) || video.duration <= 0) return;
      const ratio = Math.min(1, video.currentTime / video.duration);
      if (video.currentTime > 1 && ratio < 0.9) {
        void recordRecommendationEvent(item.id, "shorts", "skip", video.currentTime, ratio).catch(() => undefined);
      }
    };
  }, [active, item.id]);

  const [liked, setLiked] = useState(item.likedByMe);
  const [muted, setMuted] = useState(false);
  const [paused, setPaused] = useState(false);
  const [commentsOpen, setCommentsOpen] = useState(false);
  const favorites = useQuery(favoritesQuery(user?.id ?? null));
  const saved = favorites.data?.includes(item.id) ?? false;

  useEffect(() => {
    setLiked(item.likedByMe);
  }, [item.likedByMe]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    if (active && !paused && !commentsOpen) {
      video.muted = muted;
      void video.play().catch(() => {
        if (!muted) {
          video.muted = true;
          setMuted(true);
          return;
        }
        setPaused(true);
      });
    } else {
      video.pause();
    }
  }, [active, paused, commentsOpen, muted, item.playbackUrl]);

  async function onToggleLike() {
    if (!user) return;
    const next = !liked;
    setLiked(next);
    try {
      await toggleLike(item.id, liked);
      if (next) await recordRecommendationEvent(item.id, "shorts", "like").catch(() => undefined);
      await queryClient.invalidateQueries({ queryKey: ["contents"] });
      await queryClient.invalidateQueries({ queryKey: ["personalized-contents"] });
    } catch (error) {
      setLiked(!next);
      toast.error(
        error instanceof Error ? error.message : t("shorts.actionError"),
      );
    }
  }

  async function onToggleSaved() {
    if (!user) return;
    try {
      await toggleFavorite(user.id, item.id, saved);
      if (!saved) await recordRecommendationEvent(item.id, "shorts", "favorite").catch(() => undefined);
      await queryClient.invalidateQueries({ queryKey: ["favorites", user.id] });
      await queryClient.invalidateQueries({ queryKey: ["personalized-contents"] });
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : t("shorts.saveError"),
      );
    }
  }

  async function onShare() {
    try {
      void recordRecommendationEvent(item.id, "shorts", "share").catch(() => undefined);
      const result = await shareUrl(
        `/shorts?contentId=${item.id}`,
        item.title,
      );
      if (result === "copied") toast.success(t("shorts.shareCopied"));
    } catch {
      toast.error(t("shorts.shareUnavailable"));
    }
  }

  return (
    <article className="shorts-reel" data-short-reel data-content-id={item.id}>
      {item.playbackUrl ? (
        <video
          ref={videoRef}
          className="shorts-reel__video"
          src={item.playbackUrl}
          poster={item.posterUrl ?? item.imageUrl ?? undefined}
          loop
          autoPlay={active && !paused}
          muted={muted}
          playsInline
          preload={active ? "metadata" : "none"}
          onClick={() => setPaused((value) => !value)}
          onPlay={() => void recordRecommendationEvent(item.id, "shorts", "watch_start").catch(() => undefined)}
          onTimeUpdate={(event) => {
            const video = event.currentTarget;
            const current = video.currentTime;
            const duration = video.duration;
            if (current >= 3 && !viewCountSentRef.current) {
              viewCountSentRef.current = true;
              void recordContentView(item.id).then((count) => {
                if (count !== null) syncViewCount(queryClient, item.id, count);
                else viewCountSentRef.current = false;
              });
            }
            if (current + 0.75 < lastProgressRef.current) {
              completionSentRef.current = false;
              void recordRecommendationEvent(item.id, "shorts", "replay").catch(() => undefined);
            }
            if (duration > 0 && current >= duration * 0.9 && !completionSentRef.current) {
              completionSentRef.current = true;
              void recordRecommendationEvent(item.id, "shorts", "watch_complete", current, Math.min(1, current / duration)).catch(() => undefined);
            } else if (current - lastProgressRef.current >= 3 && duration > 0) {
              void recordRecommendationEvent(item.id, "shorts", "watch_progress", current, Math.min(1, current / duration)).catch(() => undefined);
            }
            lastProgressRef.current = current;
          }}
          aria-label={`${t("shorts.play")} : ${item.title}`}
        />
      ) : item.posterUrl || item.imageUrl ? (
        <img
          className="shorts-reel__video"
          src={item.posterUrl ?? item.imageUrl ?? ""}
          alt={item.title}
        />
      ) : (
        <div className="shorts-reel__placeholder" aria-label={t("shorts.previewUnavailable")} />
      )}
      <div className="shorts-reel__shade" />


      <aside className="shorts-reel__actions" aria-label={t("shorts.videoActions")}>
        {user ? (
          <button
            type="button"
            className="shorts-reel__action"
            onClick={() => void onToggleLike()}
            aria-label={liked ? t("shorts.removeLike") : t("shorts.like")}
            aria-pressed={liked}
          >
            <Heart className={liked ? "is-liked" : ""} size={30} />
            <span>
              {formatCount(
                Math.max(0, item.likesCount + likeDelta(liked, item.likedByMe)),
                language,
              )}
            </span>
          </button>
        ) : (
          <Link
            className="shorts-reel__action"
            to="/sign-in"
            aria-label={t("shorts.signInLike")}
          >
            <Heart size={30} />
            <span>{formatCount(item.likesCount, language)}</span>
          </Link>
        )}

        <button
          type="button"
          className="shorts-reel__action"
          onClick={() => setCommentsOpen(true)}
          aria-label={t("shorts.comments")}
        >
          <MessageCircle size={29} />
          <span>{formatCount(item.commentsCount, language)}</span>
        </button>

        <button
          type="button"
          className="shorts-reel__action"
          onClick={() => void onShare()}
          aria-label={t("shorts.share")}
        >
          <Share2 size={28} />
          <span>{t("shorts.share")}</span>
        </button>

        {user ? (
          <button
            type="button"
            className="shorts-reel__action"
            onClick={() => void onToggleSaved()}
            aria-label={
              saved ? t("shorts.removeSaved") : t("shorts.save")
            }
            aria-pressed={saved}
          >
            <Bookmark size={27} fill={saved ? "currentColor" : "none"} />
            <span>{saved ? t("shorts.saved") : t("shorts.favorites")}</span>
          </button>
        ) : (
          <Link
            className="shorts-reel__action"
            to="/sign-in"
            aria-label={t("shorts.signInSave")}
          >
            <Bookmark size={27} />
            <span>{t("shorts.favorites")}</span>
          </Link>
        )}

        {user?.id && item.playbackUrl && <OfflineSaveButton item={item} userId={user.id} className="shorts-reel__action" />}
        <div className="shorts-reel__safety">
          <SafetyTools contentId={item.id} />
        </div>
      </aside>

      <div className="shorts-reel__caption">
        <div className="shorts-reel__creator">
          <Link
            to="/@{$username}"
            params={{ username: item.creatorUsername }}
            className="shorts-reel__creator-link"
          >
            <Avatar name={item.creatorName} url={item.creatorAvatar} />
            <span>{item.creatorName}</span>
          </Link>
          <CreatorFollowButton
            profileId={item.creatorId}
            username={item.creatorUsername}
            compact
          />
        </div>
        <h2>{item.title}</h2>
        <div className="shorts-reel__views" aria-live="polite"><Eye size={14} /><span>{formatCount(item.viewsCount, language)} {t("common.views")}</span></div>
        {item.synopsis && <p><TextWithLinks text={item.synopsis} /></p>}
        <div className="shorts-reel__audio">
          <span aria-hidden="true">♫</span>
          <span>GENOS · {item.creatorName}</span>
          {item.playbackUrl && (
            <button
              type="button"
              onClick={() => setMuted((value) => !value)}
              aria-label={muted ? t("shorts.soundOn") : t("shorts.soundOff")}
            >
              {muted ? <VolumeX size={15} /> : <Volume2 size={15} />}
            </button>
          )}
          {item.playbackUrl && paused && active && (
            <Pause size={14} aria-hidden="true" />
          )}
        </div>
      </div>

      <div className="shorts-reel__comment-strip">
        <Comments id={item.id} mode="compact" />
      </div>

      <CommentsDialog
        id={item.id}
        title={item.title}
        open={commentsOpen}
        onOpenChange={setCommentsOpen}
      />
    </article>
  );
}

function formatCount(value: number, language: "fr" | "en") {
  return new Intl.NumberFormat(language === "fr" ? "fr-FR" : "en-US", {
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(value);
}

function likeDelta(liked: boolean, serverLiked: boolean) {
  if (liked === serverLiked) return 0;
  return liked ? 1 : -1;
}

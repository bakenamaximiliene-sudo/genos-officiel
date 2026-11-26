import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Bookmark,
  Heart,
  MessageCircle,
  Pause,
  Play,
  Share2,
  Volume2,
  VolumeX,
} from "lucide-react";
import { toast } from "sonner";
import { Avatar } from "@/components/genos/ui";
import { CommentsDialog } from "@/components/genos/content-tools";
import {
  CreatorFollowButton,
  SafetyTools,
} from "@/components/genos/social-tools";
import { useAuth } from "@/hooks/use-auth";
import {
  favoritesQuery,
  shareUrl,
  toggleFavorite,
  toggleLike,
  type ContentItem,
} from "@/lib/social-api";
import "./shorts-feed.css";

type ShortsFeedProps = {
  items: ContentItem[];
  initialItemId?: number;
};

export function ShortsFeed({ items, initialItemId }: ShortsFeedProps) {
  const feedRef = useRef<HTMLDivElement>(null);
  const [activeId, setActiveId] = useState<number | null>(
    initialItemId ?? items[0]?.id ?? null,
  );

  useEffect(() => {
    const feed = feedRef.current;
    if (!feed) return;
    if (!initialItemId) return;

    const reel = feed.querySelector<HTMLElement>(
      `[data-content-id="${initialItemId}"]`,
    );
    if (!reel) {
      if (items.length) setActiveId(items[0]?.id ?? null);
      return;
    }

    setActiveId(initialItemId);
    const top =
      reel.getBoundingClientRect().top -
      feed.getBoundingClientRect().top +
      feed.scrollTop;
    feed.scrollTo({ top, behavior: "auto" });
  }, [initialItemId, items]);

  useEffect(() => {
    const feed = feedRef.current;
    if (!feed) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
        if (visible) {
          const id = Number((visible.target as HTMLElement).dataset.contentId);
          if (Number.isFinite(id)) setActiveId(id);
        }
      },
      { root: feed, threshold: [0.55, 0.75, 0.95] },
    );

    feed
      .querySelectorAll("[data-short-reel]")
      .forEach((reel) => observer.observe(reel));
    return () => observer.disconnect();
  }, [items]);

  return (
    <div
      ref={feedRef}
      className="shorts-reel-feed"
      aria-label="Fil de vidéos Shorts"
    >
      {items.map((item) => (
        <ShortReel key={item.id} item={item} active={activeId === item.id} />
      ))}
    </div>
  );
}

function ShortReel({ item, active }: { item: ContentItem; active: boolean }) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const videoRef = useRef<HTMLVideoElement>(null);
  const [liked, setLiked] = useState(item.likedByMe);
  const [muted, setMuted] = useState(true);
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
      void video.play().catch(() => setPaused(true));
    } else {
      video.pause();
    }
  }, [active, paused, commentsOpen, item.playbackUrl]);

  async function onToggleLike() {
    if (!user) return;
    const next = !liked;
    setLiked(next);
    try {
      await toggleLike(item.id, liked);
      await queryClient.invalidateQueries({ queryKey: ["contents"] });
    } catch (error) {
      setLiked(!next);
      toast.error(
        error instanceof Error ? error.message : "Action impossible.",
      );
    }
  }

  async function onToggleSaved() {
    if (!user) return;
    try {
      await toggleFavorite(user.id, item.id, saved);
      await queryClient.invalidateQueries({ queryKey: ["favorites", user.id] });
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Enregistrement impossible.",
      );
    }
  }

  async function onShare() {
    try {
      const result = await shareUrl(
        `/shorts?contentId=${item.id}`,
        item.title,
      );
      if (result === "copied") toast.success("Lien de la vidéo copié.");
    } catch {
      toast.error("Partage indisponible.");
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
          aria-label={`Vidéo : ${item.title}`}
        />
      ) : item.posterUrl || item.imageUrl ? (
        <img
          className="shorts-reel__video"
          src={item.posterUrl ?? item.imageUrl ?? ""}
          alt={item.title}
        />
      ) : (
        <div
          className="shorts-reel__placeholder"
          aria-label="Aperçu vidéo indisponible"
        >
          <Play size={36} />
        </div>
      )}
      <div className="shorts-reel__shade" />

      {item.playbackUrl && paused && active && (
        <button
          type="button"
          className="shorts-reel__play"
          onClick={() => setPaused(false)}
          aria-label="Lire la vidéo"
        >
          <Play size={26} fill="white" />
        </button>
      )}

      <aside className="shorts-reel__actions" aria-label="Actions sur la vidéo">
        {user ? (
          <button
            type="button"
            className="shorts-reel__action"
            onClick={() => void onToggleLike()}
            aria-label={liked ? "Retirer le j’aime" : "J’aime"}
            aria-pressed={liked}
          >
            <Heart className={liked ? "is-liked" : ""} size={30} />
            <span>
              {formatCount(
                Math.max(0, item.likesCount + likeDelta(liked, item.likedByMe)),
              )}
            </span>
          </button>
        ) : (
          <Link
            className="shorts-reel__action"
            to="/sign-in"
            aria-label="Se connecter pour aimer"
          >
            <Heart size={30} />
            <span>{formatCount(item.likesCount)}</span>
          </Link>
        )}

        <button
          type="button"
          className="shorts-reel__action"
          onClick={() => setCommentsOpen(true)}
          aria-label="Voir les commentaires"
        >
          <MessageCircle size={29} />
          <span>{formatCount(item.commentsCount)}</span>
        </button>

        <button
          type="button"
          className="shorts-reel__action"
          onClick={() => void onShare()}
          aria-label="Partager"
        >
          <Share2 size={28} />
          <span>Partager</span>
        </button>

        {user ? (
          <button
            type="button"
            className="shorts-reel__action"
            onClick={() => void onToggleSaved()}
            aria-label={
              saved ? "Retirer des favoris" : "Enregistrer dans les favoris"
            }
            aria-pressed={saved}
          >
            <Bookmark size={27} fill={saved ? "currentColor" : "none"} />
            <span>{saved ? "Enregistré" : "Favoris"}</span>
          </button>
        ) : (
          <Link
            className="shorts-reel__action"
            to="/sign-in"
            aria-label="Se connecter pour enregistrer"
          >
            <Bookmark size={27} />
            <span>Favoris</span>
          </Link>
        )}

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
          {active && (
            <CreatorFollowButton
              profileId={item.creatorId}
              username={item.creatorUsername}
              compact
            />
          )}
        </div>
        <h2>{item.title}</h2>
        {item.synopsis && <p>{item.synopsis}</p>}
        <div className="shorts-reel__audio">
          <span aria-hidden="true">♫</span>
          <span>GENOS · {item.creatorName}</span>
          {item.playbackUrl && (
            <button
              type="button"
              onClick={() => setMuted((value) => !value)}
              aria-label={muted ? "Activer le son" : "Couper le son"}
            >
              {muted ? <VolumeX size={15} /> : <Volume2 size={15} />}
            </button>
          )}
          {item.playbackUrl && paused && active && (
            <Pause size={14} aria-hidden="true" />
          )}
        </div>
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

function formatCount(value: number) {
  return new Intl.NumberFormat("fr-FR", {
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(value);
}

function likeDelta(liked: boolean, serverLiked: boolean) {
  if (liked === serverLiked) return 0;
  return liked ? 1 : -1;
}

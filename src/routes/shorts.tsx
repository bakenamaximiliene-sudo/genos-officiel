import { useEffect, useRef, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Heart, MessageCircle, Volume2, VolumeX } from "lucide-react";
import { Avatar, QueryError, Shell, Skeletons, Verified, seo } from "@/components/genos/ui";
import { useAuth } from "@/hooks/use-auth";
import { contentsQuery, toggleLike, type ContentItem } from "@/lib/social-api";
import { ShareButton } from "@/components/genos/social-tools";

export const Route = createFileRoute("/shorts")({
  head: () => seo("Shorts — GENOS", "Découvrez les récits courts des créateurs GENOS."),
  component: Shorts,
});

function Shorts() {
  const { user } = useAuth();
  const shorts = useQuery(
    contentsQuery({ type: "short", sort: "new", limit: 50 }, user?.id ?? null),
  );

  return (
    <Shell>
      <section className="shell py-4 sm:py-5">
        <div className="mx-auto mb-3 flex max-w-[470px] items-end justify-between gap-3">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[.2em] text-violet-300">
              Format vertical
            </p>
            <h1 className="genos-display mt-1 text-2xl font-bold text-foreground">Shorts</h1>
          </div>
          <p className="text-right text-[11px] text-muted-foreground">
            Faites défiler pour découvrir
          </p>
        </div>
        {shorts.isLoading ? (
          <div className="mx-auto max-w-[470px]">
            <div className="soft-card h-[calc(100dvh-170px)] min-h-[440px] animate-pulse rounded-3xl" />
          </div>
        ) : shorts.isError ? (
          <div className="mx-auto max-w-[470px]">
            <QueryError retry={() => void shorts.refetch()} />
          </div>
        ) : shorts.data?.length ? (
          <div className="shorts-scroll mx-auto h-[calc(100dvh-170px)] min-h-[440px] max-w-[470px] snap-y snap-mandatory overflow-y-auto overscroll-contain rounded-3xl">
            {shorts.data.map((item) => (
              <ShortCard key={item.id} item={item} />
            ))}
          </div>
        ) : (
          <div className="soft-card mx-auto max-w-[470px] rounded-2xl px-6 py-9 text-center">
            <p className="text-sm font-medium text-foreground">
              Aucun Short publié pour le moment.
            </p>
            <p className="mt-2 text-xs text-muted-foreground">
              Les vidéos verticales des créateurs apparaîtront dans ce fil.
            </p>
            <Link
              to="/publish"
              className="mt-5 inline-flex text-xs font-semibold text-violet-300 hover:text-violet-200"
            >
              Publier une vidéo
            </Link>
          </div>
        )}
      </section>
    </Shell>
  );
}

function ShortCard({ item }: { item: ContentItem }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const cardRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [muted, setMuted] = useState(true);
  const [liked, setLiked] = useState(item.likedByMe);
  const [likes, setLikes] = useState(item.likesCount);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setLiked(item.likedByMe);
    setLikes(item.likesCount);
  }, [item.likedByMe, item.likesCount]);

  useEffect(() => {
    const card = cardRef.current;
    const video = videoRef.current;
    if (!card || !video) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) void video.play().catch(() => {});
        else video.pause();
      },
      { root: card.parentElement, threshold: 0.65 },
    );
    observer.observe(card);
    return () => {
      observer.disconnect();
      video.pause();
    };
  }, []);

  async function handleLike() {
    if (!user) {
      void navigate({ to: "/sign-in" });
      return;
    }
    const wasLiked = liked;
    setLiked(!wasLiked);
    setLikes((count) => count + (wasLiked ? -1 : 1));
    setBusy(true);
    try {
      await toggleLike(item.id, wasLiked);
      await queryClient.invalidateQueries({ queryKey: ["contents"] });
    } catch {
      setLiked(wasLiked);
      setLikes((count) => count + (wasLiked ? 1 : -1));
    } finally {
      setBusy(false);
    }
  }

  return (
    <article
      ref={cardRef}
      className="short-card relative h-full min-h-[440px] snap-start overflow-hidden bg-black text-white"
    >
      {item.playbackUrl ? (
        <video
          ref={videoRef}
          src={item.playbackUrl}
          poster={item.posterUrl || item.imageUrl || undefined}
          muted={muted}
          loop
          playsInline
          preload="metadata"
          className="absolute inset-0 h-full w-full object-cover"
          onClick={(event) => {
            if (event.currentTarget.paused) void event.currentTarget.play();
            else event.currentTarget.pause();
          }}
        />
      ) : item.posterUrl || item.imageUrl ? (
        <img
          src={item.posterUrl || item.imageUrl || ""}
          alt={item.title}
          className="absolute inset-0 h-full w-full object-cover"
        />
      ) : (
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(139,92,246,.65),rgba(8,8,13,1)_70%)]" />
      )}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/65 via-transparent to-black/80" />

      <header className="absolute inset-x-4 top-4 z-10 flex items-center justify-between gap-3">
        <Link
          to="/@{$username}"
          params={{ username: item.creatorUsername }}
          className="flex min-w-0 items-center gap-3"
        >
          <Avatar name={item.creatorName} url={item.creatorAvatar} />
          <span className="min-w-0 drop-shadow">
            <span className="flex items-center truncate text-sm font-semibold text-white">
              {item.creatorName}
              {item.creatorVerified && <Verified />}
            </span>
            <span className="block truncate text-xs text-white/75">@{item.creatorUsername}</span>
          </span>
        </Link>
        <button
          type="button"
          onClick={() => setMuted((value) => !value)}
          className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-black/45 text-white backdrop-blur"
          aria-label={muted ? "Activer le son" : "Couper le son"}
        >
          {muted ? <VolumeX size={18} /> : <Volume2 size={18} />}
        </button>
      </header>

      <aside className="absolute bottom-28 right-4 z-10 flex flex-col items-center gap-4">
        <button
          type="button"
          disabled={busy}
          onClick={() => void handleLike()}
          className="flex flex-col items-center gap-1 text-white drop-shadow disabled:opacity-60"
          aria-label={liked ? "Retirer mon J’aime" : "J’aime"}
        >
          <span className="grid h-11 w-11 place-items-center rounded-full bg-black/45 backdrop-blur">
            <Heart size={21} className={liked ? "fill-rose-500 text-rose-500" : ""} />
          </span>
          <span className="text-[11px] font-semibold">{likes}</span>
        </button>
        <Link
          to="/content/$id"
          params={{ id: String(item.id) }}
          className="flex flex-col items-center gap-1 text-white drop-shadow"
          aria-label={`${item.commentsCount} commentaires`}
        >
          <span className="grid h-11 w-11 place-items-center rounded-full bg-black/45 backdrop-blur">
            <MessageCircle size={20} />
          </span>
          <span className="text-[11px] font-semibold">{item.commentsCount}</span>
        </Link>
        <ShareButton path={`/content/${item.id}`} title={item.title} />
      </aside>

      <div className="absolute inset-x-4 bottom-5 z-10 max-w-[calc(100%-5rem)]">
        <p className="mb-2 text-[10px] font-semibold uppercase tracking-[.16em] text-violet-200">
          {item.contentType}
        </p>
        <h2 className="genos-display text-xl font-bold text-white drop-shadow">{item.title}</h2>
        {(item.body || item.synopsis) && (
          <p className="mt-2 line-clamp-3 text-sm leading-5 text-white/85 drop-shadow">
            {item.body || item.synopsis}
          </p>
        )}
      </div>
    </article>
  );
}

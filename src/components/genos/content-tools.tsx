import { useState, useRef } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Heart, Bookmark, Play, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/use-auth";
import { Avatar, Verified } from "@/components/genos/ui";
import {
  contentsQuery,
  commentsQuery,
  addComment,
  deleteComment,
  toggleLike,
  toggleFavorite,
  saveProgress,
  favoritesQuery,
  historyQuery,
  type ContentItem,
  typeLabel,
} from "@/lib/social-api";
import { ShareButton, SafetyTools } from "./social-tools";

export function ContentGrid({
  items,
  layout = "grid",
}: {
  items: ContentItem[];
  layout?: "grid" | "feed";
}) {
  const { user } = useAuth();
  const favorites = useQuery(favoritesQuery(user?.id ?? null));
  if (!items.length)
    return <p className="py-10 text-muted-foreground">Aucune création publiée pour le moment.</p>;

  return (
    <div
      className={
        layout === "feed"
          ? "mx-auto grid max-w-3xl gap-5"
          : "grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3"
      }
    >
      {items.map((c) => (
        <article key={c.id} className="soft-card min-w-0 overflow-hidden rounded-3xl">
          <header className="flex items-center justify-between gap-3 px-4 py-4">
            <Link
              to="/@{$username}"
              params={{ username: c.creatorUsername }}
              className="flex min-w-0 items-center gap-3"
            >
              <Avatar name={c.creatorName} url={c.creatorAvatar} />
              <span className="min-w-0">
                <span className="flex items-center truncate text-sm font-semibold text-foreground">
                  {c.creatorName}
                  {c.creatorVerified && <Verified />}
                </span>
                <span className="block truncate text-xs text-muted-foreground">
                  @{c.creatorUsername}
                </span>
              </span>
            </Link>
            <span className="shrink-0 rounded-full border border-border px-2.5 py-1 text-[10px] text-muted-foreground">
              {typeLabel(c.contentType)}
            </span>
          </header>
          {(layout === "feed" || c.body) && (
            <div className="px-4 pb-3">
              <h3 className="text-sm font-semibold text-foreground">{c.title}</h3>
              {(c.body || c.synopsis) && (
                <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-muted-foreground">
                  {c.body || c.synopsis}
                </p>
              )}
            </div>
          )}
          <Link
            to="/content/$id"
            params={{ id: String(c.id) }}
            className="group relative block overflow-hidden bg-muted"
          >
            <div className={layout === "feed" ? "aspect-[4/5] sm:aspect-[16/10]" : "aspect-[4/5]"}>
              {c.posterUrl || c.imageUrl ? (
                <img
                  src={c.posterUrl || c.imageUrl || ""}
                  alt={c.title}
                  className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.02]"
                  loading="lazy"
                />
              ) : c.playbackUrl ? (
                <video
                  src={c.playbackUrl}
                  preload="metadata"
                  muted
                  playsInline
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="grid h-full place-items-center">
                  <Play className="text-primary" />
                </div>
              )}
            </div>
          </Link>
          {layout !== "feed" && (
            <div className="px-4 pt-4">
              <h3 className="truncate text-sm font-semibold text-foreground">{c.title}</h3>
              {c.synopsis && (
                <p className="mt-2 line-clamp-2 text-xs leading-5 text-muted-foreground">
                  {c.synopsis}
                </p>
              )}
            </div>
          )}
          <div className="flex flex-wrap items-center justify-between gap-2 px-4 pb-2 pt-1 text-xs text-muted-foreground">
            <span>
              {c.likesCount} J’aime · {c.commentsCount} commentaire
              {c.commentsCount === 1 ? "" : "s"}
            </span>
            <Link to="/content/$id" params={{ id: String(c.id) }} className="hover:text-primary">
              Voir la publication
            </Link>
          </div>
          <div className="px-4 pb-2">
            <ContentActions
              id={c.id}
              liked={c.likedByMe}
              favorite={favorites.data?.includes(c.id) ?? false}
              likes={c.likesCount}
              title={c.title}
            />
          </div>
        </article>
      ))}
    </div>
  );
}

export function MovieShelf({ items }: { items: ContentItem[] }) {
  if (!items.length) {
    return (
      <div className="soft-card rounded-2xl px-5 py-7 text-sm text-muted-foreground">
        Aucun titre publié dans cette catégorie pour le moment.
      </div>
    );
  }
  return (
    <div className="horizontal-scroll flex gap-4 overflow-x-auto pb-4">
      {items.map((item) => (
        <Link
          key={item.id}
          to="/content/$id"
          params={{ id: String(item.id) }}
          className="group w-[190px] shrink-0 sm:w-[220px]"
        >
          <div className="relative aspect-[3/4] overflow-hidden rounded-2xl border border-border bg-muted">
            {item.posterUrl || item.imageUrl ? (
              <img
                src={item.posterUrl || item.imageUrl || ""}
                alt={item.title}
                loading="lazy"
                className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
              />
            ) : item.playbackUrl ? (
              <video
                src={item.playbackUrl}
                muted
                playsInline
                preload="metadata"
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="grid h-full place-items-center">
                <Play className="text-primary" />
              </div>
            )}
            <span className="absolute left-2 top-2 rounded-full bg-black/70 px-2.5 py-1 text-[10px] font-semibold text-white">
              {typeLabel(item.contentType)}
            </span>
          </div>
          <h3 className="mt-3 truncate text-sm font-semibold text-foreground">{item.title}</h3>
          <p className="mt-1 truncate text-xs text-muted-foreground">Par {item.creatorName}</p>
        </Link>
      ))}
    </div>
  );
}
export function CreatorContents({ id }: { id: number }) {
  const { user } = useAuth();
  const q = useQuery(contentsQuery({ creator: id, limit: 50 }, user?.id ?? null));
  return q.isError ? (
    <p role="alert">Publications indisponibles.</p>
  ) : (
    <ContentGrid items={q.data ?? []} />
  );
}
export function ContentActions({
  id,
  liked,
  favorite,
  likes,
  title,
}: {
  id: number;
  liked: boolean;
  favorite: boolean;
  likes: number;
  title: string;
}) {
  const { user } = useAuth();
  const client = useQueryClient();
  const [busy, setBusy] = useState(false);
  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    try {
      await fn();
      await client.invalidateQueries();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Action impossible.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="flex flex-wrap items-center gap-2 py-4">
      {user ? (
        <>
          <Button
            variant={liked ? "default" : "outline"}
            disabled={busy}
            onClick={() => void run(() => toggleLike(id, liked))}
          >
            <Heart />
            {likes}
          </Button>
          <Button
            variant={favorite ? "default" : "outline"}
            disabled={busy}
            onClick={() => void run(() => toggleFavorite(user.id, id, favorite))}
          >
            <Bookmark />
            {favorite ? "Enregistré" : "Favoris"}
          </Button>
        </>
      ) : (
        <Button asChild variant="outline">
          <Link to="/sign-in">Se connecter pour aimer</Link>
        </Button>
      )}
      <ShareButton path={`/content/${id}`} title={title} />
      <SafetyTools contentId={id} />
    </div>
  );
}
export function Comments({ id }: { id: number }) {
  const q = useQuery(commentsQuery(id));
  const { user } = useAuth();
  const client = useQueryClient();
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <section className="mt-8 border-t pt-6">
      <h2 className="text-xl font-semibold">Commentaires</h2>
      {user ? (
        <form
          className="mt-4 flex flex-wrap gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            setBusy(true);
            void addComment(id, body)
              .then(() => {
                setBody("");
                void client.invalidateQueries({ queryKey: ["comments", id] });
              })
              .catch((e) => toast.error(e.message))
              .finally(() => setBusy(false));
          }}
        >
          <input
            required
            maxLength={2000}
            className="genos-input min-w-0 flex-1"
            aria-label="Votre commentaire"
            placeholder="Votre commentaire…"
            value={body}
            onChange={(e) => setBody(e.target.value)}
          />
          <Button disabled={busy || !body.trim()}>Envoyer</Button>
        </form>
      ) : (
        <Button asChild variant="link">
          <Link to="/sign-in">Se connecter pour commenter</Link>
        </Button>
      )}
      {q.data?.map((c) => (
        <div key={c.id} className="mt-4 border-b py-4">
          <div className="flex justify-between">
            <Link
              to="/@{$username}"
              params={{ username: c.author?.username ?? "" }}
              className="font-medium"
            >
              {c.author?.display_name}
            </Link>
            <Button
              variant="ghost"
              size="icon"
              title="Supprimer mon commentaire"
              aria-label="Supprimer mon commentaire"
              onClick={() =>
                void deleteComment(c.id)
                  .then(() => client.invalidateQueries({ queryKey: ["comments", id] }))
                  .catch(() => toast.error("Vous ne pouvez supprimer que vos commentaires."))
              }
            >
              <Trash2 />
            </Button>
          </div>
          <p className="whitespace-pre-wrap break-words text-sm text-muted-foreground">{c.body}</p>
        </div>
      ))}
      {q.isError && <p role="alert">Commentaires indisponibles.</p>}
    </section>
  );
}
export function Player({
  url,
  id,
  episodeId = null,
  resume = 0,
}: {
  url: string;
  id: number;
  episodeId?: number | null;
  resume?: number;
}) {
  const { user } = useAuth();
  const last = useRef(0);
  return (
    <video
      key={url}
      src={url}
      controls
      playsInline
      preload="metadata"
      className="aspect-video w-full bg-background"
      onLoadedMetadata={(e) => {
        if (resume > 0 && resume < e.currentTarget.duration) e.currentTarget.currentTime = resume;
      }}
      onTimeUpdate={(e) => {
        const v = e.currentTarget;
        if (user && v.currentTime - last.current > 10) {
          last.current = v.currentTime;
          void saveProgress(
            user.id,
            id,
            v.currentTime,
            Number.isFinite(v.duration) ? v.duration : null,
            episodeId,
          );
        }
      }}
      onPause={(e) => {
        const v = e.currentTarget;
        if (user)
          void saveProgress(
            user.id,
            id,
            v.currentTime,
            Number.isFinite(v.duration) ? v.duration : null,
            episodeId,
          );
      }}
    />
  );
}
export function MyLibrary() {
  const { user } = useAuth();
  const fav = useQuery(favoritesQuery(user?.id ?? null));
  const history = useQuery(historyQuery(user?.id ?? null));
  const all = useQuery(contentsQuery({ limit: 50 }, user?.id ?? null));
  const [tab, setTab] = useState("history");
  return (
    <section className="mt-10">
      <div className="flex gap-2 mb-5">
        <Button
          variant={tab === "history" ? "default" : "outline"}
          onClick={() => setTab("history")}
        >
          Reprendre
        </Button>
        <Button
          variant={tab === "favorites" ? "default" : "outline"}
          onClick={() => setTab("favorites")}
        >
          Favoris
        </Button>
      </div>
      {tab === "favorites" ? (
        <ContentGrid items={(all.data ?? []).filter((c) => fav.data?.includes(c.id))} />
      ) : (
        <div className="grid gap-3">
          {history.data?.length ? (
            history.data.map((h) => (
              <Link
                key={h.content_id}
                to="/content/$id"
                params={{ id: String(h.content_id) }}
                className="flex justify-between border-b py-3"
              >
                <span>{h.content?.title}</span>
                <span className="text-muted-foreground">{Math.floor(h.position_seconds)} s</span>
              </Link>
            ))
          ) : (
            <p className="text-muted-foreground">Aucune lecture récente.</p>
          )}
        </div>
      )}
    </section>
  );
}

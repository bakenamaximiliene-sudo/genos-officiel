import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Bookmark, Download, Film, HardDrive, Play, Trash2 } from "lucide-react";
import { Shell, seo } from "@/components/genos/ui";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/use-auth";
import {
  deleteOfflinePost,
  deleteOfflineVideo,
  listOfflinePosts,
  listOfflineVideos,
  type OfflinePost,
  type OfflineVideo,
} from "@/lib/offline-library";
import { useLanguage } from "@/lib/language";

export const Route = createFileRoute("/library")({
  head: () => seo("Ma bibliothèque — GENOS", "Retrouvez vos vidéos et publications disponibles hors ligne."),
  component: Library,
});

function Library() {
  const { user, loading } = useAuth();
  const { t, language } = useLanguage();
  const [videos, setVideos] = useState<OfflineVideo[]>([]);
  const [posts, setPosts] = useState<OfflinePost[]>([]);
  const [urls, setUrls] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");
  const userId = user?.id;

  async function refresh() {
    if (!userId) {
      setVideos([]);
      setPosts([]);
      setBusy(false);
      return;
    }
    setBusy(true);
    setError("");
    try {
      const [savedVideos, savedPosts] = await Promise.all([
        listOfflineVideos(userId),
        listOfflinePosts(userId),
      ]);
      setVideos(savedVideos);
      setPosts(savedPosts);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Bibliothèque inaccessible.");
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    void refresh();
  }, [userId]);

  useEffect(() => {
    const next: Record<string, string> = {};
    for (const item of videos) next[`video:${item.contentId}`] = URL.createObjectURL(item.blob);
    for (const item of posts) {
      if (item.imageBlob) next[`post:${item.contentId}`] = URL.createObjectURL(item.imageBlob);
    }
    setUrls(next);
    return () => Object.values(next).forEach((url) => URL.revokeObjectURL(url));
  }, [videos, posts]);

  async function removeVideo(item: OfflineVideo) {
    try {
      await deleteOfflineVideo(item.userId, item.contentId);
      setVideos((current) => current.filter((row) => row.key !== item.key));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Suppression impossible.");
    }
  }

  async function removePost(item: OfflinePost) {
    try {
      await deleteOfflinePost(item.userId, item.contentId);
      setPosts((current) => current.filter((row) => row.key !== item.key));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Suppression impossible.");
    }
  }

  return (
    <Shell reference>
      <main className="shell min-h-[calc(100dvh-7rem)] py-7 sm:py-10">
        <Link to="/profile" className="mb-6 inline-flex items-center gap-2 text-sm text-zinc-400 hover:text-white">← {t("library.back")}</Link>
        <header className="mb-8 overflow-hidden rounded-3xl border border-amber-300/15 bg-gradient-to-br from-[#211039] via-[#100d1a] to-[#08080d] p-6 sm:p-9">
          <div className="flex items-center gap-3 text-amber-200">
            <div className="grid h-12 w-12 place-items-center rounded-2xl border border-amber-300/20 bg-amber-400/10"><Bookmark size={24} /></div>
            <span className="text-xs font-bold uppercase tracking-[.2em]">GENOS · HORS LIGNE</span>
          </div>
          <h1 className="mt-5 text-3xl font-black text-white sm:text-4xl">Ma bibliothèque hors ligne</h1>
          <p className="mt-2 max-w-xl text-sm leading-6 text-zinc-400">Gardez vos contenus essentiels sur cet appareil, même sans connexion Internet.</p>
          <div className="mt-5 flex flex-wrap gap-2">
            <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-black/20 px-3 py-2 text-xs text-zinc-300"><HardDrive size={15} />{videos.length}/10 vidéos</span>
            <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-black/20 px-3 py-2 text-xs text-zinc-300"><Bookmark size={15} />{posts.length}/30 publications</span>
          </div>
        </header>
        {!user && !loading ? (
          <div className="rounded-2xl border border-white/10 bg-white/[.03] p-7 text-center">
            <Bookmark className="mx-auto mb-3 text-amber-300" />
            <h2 className="font-bold text-white">Connectez-vous une première fois pour accéder à votre bibliothèque.</h2>
            <Button asChild className="mt-4"><Link to="/sign-in">Se connecter</Link></Button>
          </div>
        ) : busy ? (
          <p className="py-12 text-center text-sm text-zinc-400">Ouverture de votre bibliothèque…</p>
        ) : error ? (
          <p role="alert" className="rounded-xl border border-red-400/20 p-4 text-sm text-red-200">{error}</p>
        ) : (
          <>
            <section className="mb-10">
              <div className="mb-4 flex items-center justify-between"><h2 className="text-xl font-bold text-white">Vidéos ({videos.length}/10)</h2><Film className="text-amber-300" /></div>
              {videos.length ? (
                <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                  {videos.map((item) => (
                    <article key={item.key} className="overflow-hidden rounded-2xl border border-white/10 bg-[#111019]">
                      <div className="aspect-video bg-black">
                        {urls[`video:${item.contentId}`] ? <video src={urls[`video:${item.contentId}`]} poster={item.posterUrl ?? undefined} controls playsInline preload="metadata" className="h-full w-full" /> : <div className="grid h-full place-items-center text-amber-300"><Film /></div>}
                      </div>
                      <div className="p-4">
                        <h3 className="truncate font-bold text-white">{item.title}</h3>
                        <p className="mt-1 text-xs text-zinc-500">{new Date(item.savedAt).toLocaleDateString(language === "fr" ? "fr-FR" : "en-US")} · {formatSize(item.size)}</p>
                        <div className="mt-4 flex items-center justify-between gap-3">
                          <Link to="/content/$id" params={{ id: String(item.contentId) }} className="inline-flex items-center gap-2 text-xs font-semibold text-amber-300"><Play size={14} />Ouvrir la fiche</Link>
                          <Button variant="ghost" size="sm" onClick={() => void removeVideo(item)} className="text-zinc-400 hover:text-red-300"><Trash2 size={15} />Supprimer</Button>
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              ) : <div className="rounded-2xl border border-dashed border-white/15 px-6 py-8 text-center text-sm text-zinc-400">Aucune vidéo enregistrée. Utilisez l’icône de téléchargement sur une vidéo.</div>}
            </section>
            <section>
              <div className="mb-4 flex items-center justify-between"><h2 className="text-xl font-bold text-white">Publications ({posts.length}/30)</h2><Bookmark className="text-amber-300" /></div>
              {posts.length ? (
                <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                  {posts.map((item) => (
                    <article key={item.key} className="overflow-hidden rounded-2xl border border-white/10 bg-[#111019]">
                      {urls[`post:${item.contentId}`] ? <img src={urls[`post:${item.contentId}`]} alt={item.title} className="aspect-video w-full object-cover" /> : <div className="grid aspect-video place-items-center bg-black text-amber-300"><Download /></div>}
                      <div className="p-4">
                        <h3 className="font-bold text-white">{item.title}</h3>
                        {item.snapshot.synopsis && <p className="mt-2 line-clamp-3 text-sm text-zinc-400">{item.snapshot.synopsis}</p>}
                        {item.snapshot.creatorName && <p className="mt-2 text-xs text-zinc-500">{item.snapshot.creatorName}</p>}
                        <div className="mt-4 flex justify-end"><Button variant="ghost" size="sm" onClick={() => void removePost(item)} className="text-zinc-400 hover:text-red-300"><Trash2 size={15} />Supprimer</Button></div>
                      </div>
                    </article>
                  ))}
                </div>
              ) : <div className="rounded-2xl border border-dashed border-white/15 px-6 py-8 text-center text-sm text-zinc-400">Aucune publication enregistrée. Utilisez l’icône de téléchargement sur une publication.</div>}
            </section>
          </>
        )}
      </main>
    </Shell>
  );
}

function formatSize(bytes: number) {
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} Ko`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} Mo`;
}

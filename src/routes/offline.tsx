import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, Trash2 } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { Shell } from "@/components/genos/ui";
import {
  deleteOfflinePost,
  deleteOfflineVideo,
  listOfflinePosts,
  listOfflineVideos,
  type OfflinePost,
  type OfflineVideo,
} from "@/lib/offline-library";

export const Route = createFileRoute("/offline")({
  head: () => ({ meta: [{ title: "Bibliothèque hors ligne — GENOS" }] }),
  component: OfflineLibraryPage,
});

function OfflineLibraryPage() {
  const { user } = useAuth();
  const [videos, setVideos] = useState<OfflineVideo[]>([]);
  const [posts, setPosts] = useState<OfflinePost[]>([]);
  const [urls, setUrls] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);

  async function refresh() {
    if (!user?.id) { setVideos([]); setPosts([]); setLoading(false); return; }
    setLoading(true);
    try {
      const [nextVideos, nextPosts] = await Promise.all([listOfflineVideos(user.id), listOfflinePosts(user.id)]);
      setVideos(nextVideos);
      setPosts(nextPosts);
      const nextUrls: Record<string, string> = {};
      for (const item of nextVideos) nextUrls[`video:${item.contentId}`] = URL.createObjectURL(item.blob);
      for (const item of nextPosts) if (item.imageBlob) nextUrls[`post:${item.contentId}`] = URL.createObjectURL(item.imageBlob);
      setUrls((previous) => {
        Object.values(previous).forEach((url) => URL.revokeObjectURL(url));
        return nextUrls;
      });
    } catch {
      setVideos([]);
      setPosts([]);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void refresh();
    return () => { Object.values(urls).forEach((url) => URL.revokeObjectURL(url)); };
  }, [user?.id]);

  async function removeVideo(id: number) {
    if (!user?.id) return;
    await deleteOfflineVideo(user.id, id);
    await refresh();
  }
  async function removePost(id: number) {
    if (!user?.id) return;
    await deleteOfflinePost(user.id, id);
    await refresh();
  }

  return (
    <Shell reference>
      <section className="shell reference-content">
        <div className="reference-section-heading">
          <div><h2>Bibliothèque hors ligne</h2><p>10 vidéos maximum · 30 publications maximum</p></div>
          <Link to="/" className="reference-tab"><ArrowLeft size={16} /> Accueil</Link>
        </div>
        {!user ? <div className="reference-empty">Connectez-vous une première fois pour accéder à votre bibliothèque locale.</div> : loading ? <div className="reference-empty">Chargement de votre bibliothèque…</div> : (
          <>
            <section className="reference-section">
              <div className="reference-section-heading"><h2>Vidéos ({videos.length}/10)</h2></div>
              {videos.length ? <div className="reference-rail reference-rail--wide">{videos.map((video) => (
                <article key={video.key} className="reference-card">
                  <div className="reference-card-media"><video src={urls[`video:${video.contentId}`]} poster={video.posterUrl ?? undefined} controls playsInline preload="metadata" /></div>
                  <h3>{video.title}</h3>
                  <button type="button" className="reference-feed-action" onClick={() => void removeVideo(video.contentId)} aria-label="Supprimer de la bibliothèque hors ligne"><Trash2 size={18} /> Supprimer</button>
                </article>
              ))}</div> : <div className="reference-empty">Aucune vidéo enregistrée.</div>}
            </section>
            <section className="reference-section">
              <div className="reference-section-heading"><h2>Publications ({posts.length}/30)</h2></div>
              {posts.length ? <div className="reference-rail reference-rail--wide">{posts.map((post) => (
                <article key={post.key} className="reference-card">
                  {urls[`post:${post.contentId}`] && <div className="reference-card-media"><img src={urls[`post:${post.contentId}`]} alt={post.title} /></div>}
                  <h3>{post.title}</h3>
                  {post.snapshot.synopsis && <p>{post.snapshot.synopsis}</p>}
                  {post.snapshot.creatorName && <p>{post.snapshot.creatorName}</p>}
                  <button type="button" className="reference-feed-action" onClick={() => void removePost(post.contentId)} aria-label="Supprimer de la bibliothèque hors ligne"><Trash2 size={18} /> Supprimer</button>
                </article>
              ))}</div> : <div className="reference-empty">Aucune publication enregistrée.</div>}
            </section>
          </>
        )}
      </section>
    </Shell>
  );
}

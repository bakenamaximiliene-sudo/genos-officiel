import { useQuery } from "@tanstack/react-query";
import { Rocket } from "lucide-react";
import { Avatar, QueryError, Verified } from "@/components/genos/ui";
import { ContentLink } from "@/components/genos/content-tools";
import { supabase } from "@/integrations/supabase/client";

type SponsoredRow = {
  id: number; slug: string; title: string; synopsis: string; content_type: string;
  genre: string | null; poster_url: string | null; image_url: string | null;
  playback_url: string | null; published_at: string | null; views_count: number;
  creator_id: number; creator_username: string; creator_name: string;
  creator_avatar: string | null; creator_verified: boolean; boost_ends_at: string;
};

export function SponsoredMovieBoxShelf() {
  const db = supabase as any;
  const sponsored = useQuery({
    queryKey: ["sponsored-moviebox-feed"],
    queryFn: async () => {
      const { data, error } = await db.rpc("list_sponsored_moviebox", { p_limit: 6 });
      if (error) throw error;
      return (data ?? []) as SponsoredRow[];
    },
    staleTime: 60 * 1000,
  });

  if (sponsored.isLoading) return null;
  if (sponsored.isError) return <section className="reference-section"><QueryError retry={() => void sponsored.refetch()} /></section>;
  if (!sponsored.data?.length) return null;

  return (
    <section className="reference-section" aria-label="Publications Movie Box sponsorisées">
      <div className="reference-section-heading"><h2><Rocket />Movie Box sponsorisé</h2><span className="text-[10px] font-semibold uppercase tracking-wider text-violet-300">Sponsorisé</span></div>
      <div className="reference-rail reference-rail--wide">
        {sponsored.data.map(row => {
          const item = {
            id: row.id, slug: row.slug, title: row.title, synopsis: row.synopsis ?? "",
            contentType: row.content_type, genre: row.genre, posterUrl: row.poster_url,
            imageUrl: row.image_url, playbackUrl: row.playback_url, body: null,
            publishedAt: row.published_at, creatorId: row.creator_id,
            creatorUsername: row.creator_username, creatorName: row.creator_name,
            creatorAvatar: row.creator_avatar, creatorVerified: row.creator_verified,
            likesCount: 0, commentsCount: 0, viewsCount: Number(row.views_count ?? 0),
            episodesCount: 0, likedByMe: false,
          };
          return (
            <article key={row.id} className="reference-card min-w-[250px]">
              <ContentLink item={item} className="block">
                <div className="reference-card-media">
                  {item.posterUrl || item.imageUrl ? <img src={item.posterUrl || item.imageUrl || ""} alt={item.title} loading="lazy" /> : item.playbackUrl ? <video src={item.playbackUrl} preload="metadata" muted playsInline /> : <div className="reference-media-placeholder" />}
                  <span className="absolute left-2 top-2 rounded-full bg-violet-600/90 px-2 py-1 text-[9px] font-bold text-white">Sponsorisé</span>
                </div>
                <h3>{item.title}</h3>
                <p>{item.viewsCount.toLocaleString("fr-FR")} vues · {item.contentType}</p>
              </ContentLink>
              <div className="mt-2 flex items-center gap-2"><Avatar name={item.creatorName} url={item.creatorAvatar} /><span className="truncate text-xs text-zinc-300">{item.creatorName}{item.creatorVerified && <Verified />}</span></div>
            </article>
          );
        })}
      </div>
    </section>
  );
}

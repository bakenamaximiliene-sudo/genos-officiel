import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, ArrowRight, Clapperboard, Heart, MessageCircle, Play, Users } from "lucide-react";
import { Avatar, QueryError, Shell, Verified, seo } from "@/components/genos/ui";
import { useAuth } from "@/hooks/use-auth";
import { publicProfileQuery } from "@/lib/genos-api";
import { contentsQuery, type ContentItem, typeLabel } from "@/lib/social-api";
import { ContentLink } from "@/components/genos/content-tools";
import { CreatorFollowButton, FollowList, SafetyTools, ShareButton } from "@/components/genos/social-tools";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/@{$username}")({
  head: ({ params }) => seo("@" + params.username + " — GENOS", "Profil public du créateur sur GENOS."),
  component: PublicCreator,
});

function PublicCreator() {
  const { username } = Route.useParams();
  const { user } = useAuth();
  const viewer = user?.id ?? null;
  const profile = useQuery(publicProfileQuery(username, viewer));
  const data = profile.data;
  const works = useQuery({ ...contentsQuery({ creator: data?.id ?? null, limit: 50 }, viewer), enabled: Boolean(data) });
  const [filter, setFilter] = useState("all");
  const items = works.data ?? [];
  const visible = filter === "all" ? items : items.filter((item) => item.contentType === filter);

  return (
    <Shell reference>
      <section className="shell reference-content">
        {profile.isLoading ? <div className="animate-pulse"><div className="h-36 rounded-lg bg-white/[.05]" /><div className="mt-5 h-20 rounded bg-white/[.04]" /></div> : profile.isError || !data ? (
          <div className="max-w-xl"><Link to="/search" className="mb-6 inline-flex items-center gap-2 text-xs text-zinc-400"><ArrowLeft size={14} />Retour à la découverte</Link><div className="reference-empty"><h1 className="text-xl font-bold text-white">Ce profil n’est pas disponible.</h1><p className="mt-2">Il a peut-être été déplacé ou n’existe pas encore.</p><Link to="/search" className="reference-cta mt-5 inline-flex items-center gap-2 px-5 py-2.5 text-xs font-bold">Rechercher un créateur <ArrowRight size={14} /></Link></div></div>
        ) : (
          <div className="fade-up">
            <div className="reference-banner reference-profile-banner">
              {data.bannerUrl ? <img src={data.bannerUrl} alt={"Bannière de " + data.displayName} /> : <div className="absolute inset-0 bg-gradient-to-r from-[#11071d] via-[#35145f] to-[#08080d]" />}
              <div className="reference-banner-copy"><h2>GENOS</h2><p>Créateur officiel sur GENOS</p></div>
            </div>
            <div className="reference-profile-identity">
              <div className="reference-profile-avatar"><Avatar name={data.displayName} url={data.avatarUrl} size="lg" /></div>
              <div className="reference-profile-text">
                <h1>{data.displayName}{data.isVerified && <Verified />}</h1>
                <p>@{data.username}</p>
                <div className="reference-stats"><span>{data.followersCount.toLocaleString("fr-FR")} abonnés</span><span>{data.followingCount.toLocaleString("fr-FR")} abonnements</span><span>{data.publicationCount.toLocaleString("fr-FR")} contenus</span></div>
                <p className="reference-profile-bio">{data.bio || "Ce créateur n’a pas encore ajouté de présentation."}</p>
              </div>
            </div>

            <div className="reference-profile-actions">
              {data.isMine ? <Button asChild><Link to="/onboarding">Modifier mon profil</Link></Button> : <CreatorFollowButton profileId={data.id} username={data.username} />}
              <ShareButton path={"/@" + data.username} title={data.displayName} />
              {!data.isMine && <SafetyTools profileId={data.id} />}
            </div>

            <nav className="reference-profile-menu" aria-label="Sections du profil public">
              <a href="#publications" className="reference-menu-item" data-active="true"><Clapperboard /><span>Publications</span></a>
              <a href="#about" className="reference-menu-item"><Users /><span>À propos</span></a>
              <a href="#followers" className="reference-menu-item"><Heart /><span>Abonnés</span></a>
              <a href="#following" className="reference-menu-item"><Users /><span>Abonnements</span></a>
              {data.isMine ? <Link to="/profile" className="reference-menu-item"><Play /><span>Mon profil</span></Link> : <Link to="/search" className="reference-menu-item"><ArrowRight /><span>Découvrir</span></Link>}
            </nav>

            <div className="grid gap-7 lg:grid-cols-[minmax(0,1fr)_260px]">
              <section id="publications" className="reference-section">
                <div className="reference-section-heading"><h2><Clapperboard />Publications</h2><Link to="/search">Découvrir <ArrowRight size={14} /></Link></div>
                <div className="reference-tabs" aria-label="Filtrer les publications">
                  {[{ id: "all", label: "Tous" }, { id: "video", label: "Vidéos" }, { id: "short", label: "Shorts" }, { id: "manga", label: "Mangas" }, { id: "anime", label: "Animés" }].map((item) => <button key={item.id} type="button" data-active={filter === item.id} className="reference-tab" onClick={() => setFilter(item.id)}>{item.label}</button>)}
                </div>
                <PublicWorkList items={visible} loading={works.isLoading} error={works.isError} retry={() => void works.refetch()} />
              </section>
              <aside className="reference-section">
                <section id="about" className="soft-card rounded-xl p-4"><h2 className="text-sm font-bold">À propos</h2><p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-zinc-300">{data.bio || "Aucune présentation pour le moment."}</p></section>
                <section id="followers" className="mt-4"><FollowList id={data.id} mode="followers" count={data.followersCount} /></section>
                <section id="following" className="mt-4"><FollowList id={data.id} mode="following" count={data.followingCount} /></section>
              </aside>
            </div>
          </div>
        )}
      </section>
    </Shell>
  );
}

function PublicWorkList({ items, loading, error, retry }: { items: ContentItem[]; loading: boolean; error: boolean; retry: () => void }) {
  if (loading) return <div className="space-y-3"><div className="h-28 animate-pulse rounded-lg bg-white/[.05]" /><div className="h-28 animate-pulse rounded-lg bg-white/[.05]" /></div>;
  if (error) return <QueryError retry={retry} />;
  if (!items.length) return <div className="reference-empty">Aucune publication publique pour le moment.</div>;
  return <div className="reference-profile-list">{items.map((item) => <article key={item.id} className="reference-profile-row">
    <ContentLink item={item} className="reference-card-media relative block">{item.posterUrl || item.imageUrl ? <img src={item.posterUrl || item.imageUrl || ""} alt={item.title} loading="lazy" /> : item.playbackUrl ? <video src={item.playbackUrl} preload="metadata" muted playsInline /> : <div className="grid h-full place-items-center"><Play size={28} /></div>}<span className="absolute bottom-2 right-2 rounded bg-black/75 px-2 py-1 text-[10px] font-bold">{typeLabel(item.contentType)}</span></ContentLink>
    <div className="min-w-0"><h3><ContentLink item={item}>{item.title}</ContentLink></h3><p>{item.viewsCount.toLocaleString("fr-FR")} vues · {publishedLabel(item.publishedAt)}</p>{item.synopsis && <p className="line-clamp-2">{item.synopsis}</p>}<div className="reference-row-metrics"><span><Heart size={15} />{item.likesCount.toLocaleString("fr-FR")}</span><span><MessageCircle size={15} />{item.commentsCount.toLocaleString("fr-FR")}</span></div></div>
  </article>)}</div>;
}

function publishedLabel(value: string | null) {
  if (!value) return "Publication récente";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Publication récente" : new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short" }).format(date);
}

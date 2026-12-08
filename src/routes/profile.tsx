import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Bookmark, Camera, Clapperboard, Heart, MessageCircle, Pencil, Play, Sparkles, UserRound, Megaphone, Crown, Tags, Rocket } from "lucide-react";
import { Avatar, QueryError, Shell, Verified, seo } from "@/components/genos/ui";
import { useAuth } from "@/hooks/use-auth";
import { myProfileQuery } from "@/lib/genos-api";
import { contentsQuery, type ContentItem, typeLabel } from "@/lib/social-api";
import { supabase } from "@/integrations/supabase/client";
import { ContentLink, MyLibrary } from "@/components/genos/content-tools";
import { ShareButton } from "@/components/genos/social-tools";

export const Route = createFileRoute("/profile")({
  head: () => seo("Votre profil — GENOS", "Votre espace créateur sur GENOS."),
  component: Profile,
});

function Profile() {
  const { user, loading } = useAuth();
  const mine = useQuery(myProfileQuery(user?.id ?? null));
  const profile = mine.data;
  const profileId = profile?.id ?? 0;
  const viewer = user?.id ?? null;
  const stats = useQuery({
    queryKey: ["my-profile-reference-stats", profileId],
    enabled: Boolean(profile),
    queryFn: async () => {
      const [following, published] = await Promise.all([
        supabase.from("follows").select("id", { count: "exact", head: true }).eq("follower_profile_id", profileId),
        supabase.from("published_contents").select("id", { count: "exact", head: true }).eq("creator_profile_id", profileId).eq("status", "published"),
      ]);
      if (following.error) throw following.error;
      if (published.error) throw published.error;
      return { followingCount: following.count ?? 0, publicationCount: published.count ?? 0 };
    },
  });
  const works = useQuery({ ...contentsQuery({ creator: profile?.id ?? null, limit: 50 }, viewer), enabled: Boolean(profile) });
  const [filter, setFilter] = useState("all");
  const items = works.data ?? [];
  const visible = filter === "all" ? items : items.filter((item) => item.contentType === filter);

  return (
    <Shell reference>
      <section className="shell reference-content">
        {loading || (user && mine.isLoading) ? <div className="animate-pulse"><div className="h-36 rounded-lg bg-white/[.05]" /><div className="mt-5 h-24 rounded bg-white/[.04]" /></div> : !user ? (
          <div className="reference-empty"><h1 className="text-xl font-bold text-white">Connectez-vous pour ouvrir votre profil.</h1><Link to="/sign-in" className="reference-cta mt-5 inline-flex px-5 py-2.5 text-xs font-bold">Se connecter</Link></div>
        ) : mine.isError ? <QueryError retry={() => void mine.refetch()} /> : profile ? (
          <>
            <div className="reference-banner reference-profile-banner">
              {profile.bannerUrl ? <img src={profile.bannerUrl} alt="" /> : <div className="absolute inset-0 bg-gradient-to-r from-[#11071d] via-[#35145f] to-[#08080d]" />}
              <div className="reference-banner-copy"><h2>GENOS</h2><p>Créer · Publier · Regarder · Gagner</p></div>
            </div>
            <div className="reference-profile-identity">
              <div className="reference-profile-avatar">
                <Avatar name={profile.displayName} url={profile.avatarUrl} size="lg" />
                <Link to="/onboarding" className="reference-camera grid h-9 w-9 place-items-center text-white" aria-label="Modifier la photo de profil"><Camera size={17} /></Link>
              </div>
              <div className="reference-profile-text">
                <h1>{profile.displayName}{profile.isVerified && <Verified />}</h1>
                <p>@{profile.username}</p>
                <div className="reference-stats"><span>{profile.followersCount.toLocaleString("fr-FR")} abonnés</span><span>{(stats.data?.followingCount ?? 0).toLocaleString("fr-FR")} abonnements</span><span>{(stats.data?.publicationCount ?? 0).toLocaleString("fr-FR")} contenus</span></div>
                <p className="reference-profile-bio">{profile.bio || "Ajoutez une présentation pour aider les autres à découvrir votre univers."}</p>
              </div>
            </div>

            <div className="reference-profile-actions">
              <Link to="/onboarding" className="reference-cta inline-flex items-center gap-2 px-5 py-2.5 text-xs font-bold"><Pencil size={15} />Modifier le profil</Link>
              <Link to="/ads" className="group relative inline-flex items-center gap-2 overflow-hidden rounded-full border border-violet-300/40 bg-gradient-to-r from-violet-700 via-fuchsia-600 to-violet-600 px-5 py-2.5 text-xs font-extrabold text-white shadow-[0_8px_28px_rgba(139,92,246,0.28)] transition duration-200 hover:-translate-y-0.5 hover:border-violet-200 hover:shadow-[0_12px_34px_rgba(168,85,247,0.42)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-300 focus-visible:ring-offset-2 focus-visible:ring-offset-[#08080d]"><span className="absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/20 to-transparent transition-transform duration-700 group-hover:translate-x-full" /><Megaphone size={16} className="relative" /><span className="relative">Faire de la publicité</span><span className="relative rounded-full bg-white/20 px-1.5 py-0.5 text-[9px] tracking-wide">AD</span></Link>
              <ShareButton path={"/@" + profile.username} title={profile.displayName} />
              <Link to="/@{$username}" params={{ username: profile.username }} className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[.04] px-4 py-2.5 text-xs font-semibold text-white"><UserRound size={15} />Profil public</Link>
            </div>

            <nav className="reference-profile-menu" aria-label="Sections de votre profil">
              <a href="#profile-contents" className="reference-menu-item" data-active="true"><Clapperboard /><span>Publications</span></a>
              <a href="#profile-library" className="reference-menu-item"><Bookmark /><span>Bibliothèque</span></a>
              <Link to="/onboarding" className="reference-menu-item"><Pencil /><span>Modifier</span></Link>
              <Link to="/studio" className="reference-menu-item"><Sparkles /><span>Studio</span></Link>
              <Link to="/tarifs" className="reference-menu-item"><Tags /><span>Tarifs</span></Link>
              <Link to="/premium" className="reference-menu-item"><Crown /><span>Premium</span></Link>
              <Link to="/club" className="reference-menu-item"><Crown /><span>Mon Club</span></Link>
              <Link to="/ads" className="reference-menu-item group relative overflow-hidden !border-violet-400/35 !bg-gradient-to-r !from-violet-500/20 !via-fuchsia-500/15 !to-violet-500/10 !text-violet-100 shadow-[inset_0_0_18px_rgba(139,92,246,0.08)] transition hover:!border-violet-300/60 hover:!from-violet-500/30 hover:!to-fuchsia-500/20"><Megaphone className="text-violet-300 transition-transform group-hover:-rotate-12" /><span className="font-bold">Faire de la publicité</span><span className="ml-auto rounded-full border border-violet-300/30 bg-violet-400/15 px-2 py-0.5 text-[9px] font-black tracking-wider text-violet-200">AD</span></Link>
              <Link to="/@{$username}" params={{ username: profile.username }} className="reference-menu-item"><UserRound /><span>Profil public</span></Link>
            </nav>

            <section id="profile-contents" className="reference-section">
              <div className="reference-section-heading"><h2><Clapperboard />Mes contenus</h2><Link to="/publish">Publier <Play size={14} /></Link></div>
              <div className="reference-tabs" aria-label="Filtrer mes contenus">
                {[{ id: "all", label: "Tous" }, { id: "video", label: "Vidéos" }, { id: "short", label: "Shorts" }, { id: "manga", label: "Mangas" }, { id: "anime", label: "Animés" }].map((item) => <button key={item.id} type="button" data-active={filter === item.id} className="reference-tab" onClick={() => setFilter(item.id)}>{item.label}</button>)}
              </div>
              <ProfileWorkList items={visible} loading={works.isLoading} error={works.isError} retry={() => void works.refetch()} empty="Vos publications apparaîtront ici." />
            </section>

            <section id="profile-library" className="reference-section"><div className="reference-section-heading"><h2><Heart />Ma bibliothèque</h2></div><MyLibrary /></section>
          </>
        ) : (
          <div className="reference-empty"><div className="mx-auto mb-4 grid h-14 w-14 place-items-center rounded-full bg-violet-500/15 text-violet-300"><UserRound size={26} /></div><h1 className="text-xl font-bold text-white">Votre profil commence ici.</h1><p className="mt-2">Choisissez votre nom public et présentez votre univers.</p><Link to="/onboarding" className="reference-cta mt-5 inline-flex px-5 py-2.5 text-xs font-bold">Configurer mon profil</Link></div>
        )}
      </section>
    </Shell>
  );
}

function ProfileWorkList({ items, loading, error, retry, empty }: { items: ContentItem[]; loading: boolean; error: boolean; retry: () => void; empty: string }) {
  if (loading) return <div className="space-y-3"><SkeletonsProfileRow /><SkeletonsProfileRow /></div>;
  if (error) return <QueryError retry={retry} />;
  if (!items.length) return <div className="reference-empty">{empty} <Link to="/studio" className="text-violet-300">Créer dans le Studio</Link></div>;
  return <div className="reference-profile-list">{items.map((item) => <WorkRow key={item.id} item={item} />)}</div>;
}

function SkeletonsProfileRow() { return <div className="grid grid-cols-[42%_1fr] gap-4 border-b border-white/10 py-4"><div className="aspect-video animate-pulse rounded-lg bg-white/[.05]" /><div className="space-y-3"><div className="h-4 animate-pulse rounded bg-white/[.05]" /><div className="h-3 animate-pulse rounded bg-white/[.04]" /></div></div>; }

function WorkRow({ item }: { item: ContentItem }) {
  return (
    <article className="reference-profile-row">
      <ContentLink item={item} className="reference-card-media relative block">
        {item.posterUrl || item.imageUrl ? <img src={item.posterUrl || item.imageUrl || ""} alt={item.title} loading="lazy" /> : item.playbackUrl ? <video src={item.playbackUrl} preload="metadata" muted playsInline /> : <div className="grid h-full place-items-center"><Play size={28} /></div>}
        <span className="absolute bottom-2 right-2 rounded bg-black/75 px-2 py-1 text-[10px] font-bold">{typeLabel(item.contentType)}</span>
      </ContentLink>
      <div className="min-w-0">
        <h3><ContentLink item={item}>{item.title}</ContentLink></h3>
        <p>{item.viewsCount.toLocaleString("fr-FR")} vues · {publishedLabel(item.publishedAt)}</p>
        {item.synopsis && <p className="line-clamp-2">{item.synopsis}</p>}
        <div className="reference-row-metrics"><span><Heart size={15} />{item.likesCount.toLocaleString("fr-FR")}</span><span><MessageCircle size={15} />{item.commentsCount.toLocaleString("fr-FR")}</span></div>{item.playbackUrl && item.contentType !== "post" && <Link to="/boost/$contentId" params={{ contentId: String(item.id) }} className="mt-3 inline-flex h-9 items-center gap-2 rounded-full border border-violet-400/40 bg-violet-500/15 px-4 text-xs font-bold text-violet-200 transition hover:border-violet-300 hover:bg-violet-500/25"><Rocket size={14} />Booster cette vidéo</Link>}
      </div>
    </article>
  );
}

function publishedLabel(value: string | null) {
  if (!value) return "Publication récente";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Publication récente" : new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short" }).format(date);
}

import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, Clapperboard, Film, Flame, Play, Sparkles, Users } from "lucide-react";
import { Avatar, CreatorTile, QueryError, Shell, Skeletons, Verified, seo } from "@/components/genos/ui";
import { homeOverviewQuery, myProfileQuery } from "@/lib/genos-api";
import { useAuth } from "@/hooks/use-auth";
import { contentsQuery, homeFeedQuery, type ContentItem, type HomeFeedItem, typeLabel } from "@/lib/social-api";
import { CreatorFollowButton } from "@/components/genos/social-tools";
import { ContentLink } from "@/components/genos/content-tools";

export const Route = createFileRoute("/")({
  head: () => seo("Accueil — GENOS", "Découvrez les films, séries, animés et créateurs de GENOS."),
  component: Home,
});

const categories = ["Accueil", "Abonnements", "Manga", "Animé", "Drama", "Shorts"];
const categoryTypes: Record<string, string | null> = { Manga: "manga", Animé: "anime", Drama: "drama", Shorts: "short" };

function Home() {
  const { user, loading: authLoading } = useAuth();
  const viewer = user?.id ?? null;
  const overview = useQuery(homeOverviewQuery());
  const mine = useQuery(myProfileQuery(viewer));
  const following = useQuery({
    ...homeFeedQuery(mine.data?.id ?? null, viewer),
    enabled: !authLoading && (!user || mine.isSuccess),
  });
  const trending = useQuery(contentsQuery({ sort: "trending", limit: 24 }, viewer));
  const shorts = useQuery(contentsQuery({ type: "short", sort: "new", limit: 12 }, viewer));
  const [category, setCategory] = useState("Accueil");
  const type = categoryTypes[category] ?? null;
  const source = type === "short" ? shorts.data ?? [] : trending.data ?? [];
  const visible = type ? source.filter((item) => item.contentType === type) : source;
  const feature = category === "Abonnements" ? null : visible[0] ?? null;
  const showFollowing = category === "Accueil" || category === "Abonnements";
  const showShorts = category === "Accueil" || category === "Shorts";
  const showForYou = category !== "Abonnements" && category !== "Shorts";

  return (
    <Shell reference>
      <section className="shell reference-content">
        <nav className="reference-tabs" aria-label="Catégories d’accueil" role="tablist">
          {categories.map((item) => <button key={item} type="button" role="tab" aria-selected={category === item} data-active={category === item} className="reference-tab" onClick={() => setCategory(item)}>{item}</button>)}
        </nav>

        {category !== "Abonnements" && (trending.isLoading || (category === "Shorts" && shorts.isLoading)) ? (
          <div className="reference-feature"><Skeletons count={1} /></div>
        ) : category !== "Abonnements" && feature ? <FeaturedContent item={feature} /> : category !== "Abonnements" ? (
          <div className="reference-banner">
            <div className="absolute inset-0 bg-gradient-to-r from-[#100b1f] via-[#23104a] to-[#09080e]" />
            <div className="reference-banner-copy"><h1>GENOS<br /><span>Les histoires n’ont pas de frontières.</span></h1><p>Films, séries, animés et créations indépendantes.</p><Link to="/movie-box" className="reference-cta mt-4 inline-flex items-center gap-2 px-5 py-2.5 text-xs font-bold">Explorer <ArrowRight size={15} /></Link></div>
          </div>
        ) : null}

        {showShorts && <ContentShelf title="Shorts" items={shorts.data ?? []} loading={shorts.isLoading} error={shorts.isError} retry={() => void shorts.refetch()} kind="short" href="/shorts" />}
        {showForYou && <ContentShelf title="Pour vous sur GENOS" items={visible} loading={trending.isLoading} error={trending.isError} retry={() => void trending.refetch()} kind="wide" href="/movie-box" />}
        {showFollowing && (
          <section className="reference-section">
            <div className="reference-section-heading"><h2><Users />Abonnements</h2><Link to="/search">Trouver des créateurs <ArrowRight size={14} /></Link></div>
            {authLoading || (user && mine.isLoading) || following.isLoading ? <Skeletons count={2} /> : user && mine.isError ? <QueryError retry={() => void mine.refetch()} /> : following.isError ? <QueryError retry={() => void following.refetch()} /> : following.data?.followedCreatorCount && following.data.items.length ? <FollowingShelf items={following.data.items} /> : <div className="reference-empty">Suis des créateurs pour retrouver leurs nouveautés ici.</div>}
          </section>
        )}
        {overview.isLoading ? <section className="reference-section"><Skeletons /></section> : overview.isError ? <section className="reference-section"><QueryError retry={() => void overview.refetch()} /></section> : overview.data?.recentlyJoined.length ? (
          <section className="reference-section"><div className="reference-section-heading"><h2><Sparkles />Créateurs à découvrir</h2><Link to="/search">Tout voir <ArrowRight size={14} /></Link></div><div className="reference-rail reference-rail--wide">{overview.data.recentlyJoined.map((person) => <CreatorTile key={person.id} person={person} />)}</div></section>
        ) : null}
      </section>
    </Shell>
  );
}

function FeaturedContent({ item }: { item: ContentItem }) {
  return (
    <article className="reference-feature">
      <ContentLink item={item} className="block">
        <div className="reference-card-media">
          {item.posterUrl || item.imageUrl ? <img src={item.posterUrl || item.imageUrl || ""} alt={item.title} loading="eager" /> : item.playbackUrl ? <video src={item.playbackUrl} preload="metadata" muted playsInline /> : <div className="grid h-full place-items-center"><Play size={40} /></div>}
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/5 to-black/20" />
          <span className="absolute bottom-3 left-3 rounded-full bg-violet-700/90 px-3 py-1 text-[10px] font-semibold">{typeLabel(item.contentType)}</span>
          <Play className="reference-play" size={38} />
        </div>
        <h1>{item.title}</h1>
        <p>{item.synopsis}</p>
      </ContentLink>
      <div className="reference-feature-author">
        <Link to="/@{$username}" params={{ username: item.creatorUsername }}><Avatar name={item.creatorName} url={item.creatorAvatar} /></Link>
        <div><p><Link to="/@{$username}" params={{ username: item.creatorUsername }}>{item.creatorName}</Link>{item.creatorVerified && <Verified />}</p><small>{item.viewsCount.toLocaleString("fr-FR")} vues · {item.likesCount.toLocaleString("fr-FR")} j’aime</small></div>
        <CreatorFollowButton profileId={item.creatorId} username={item.creatorUsername} compact />
      </div>
    </article>
  );
}

function ContentShelf({ title, items, loading, error, retry, kind, href }: { title: string; items: ContentItem[]; loading: boolean; error: boolean; retry: () => void; kind: "short" | "wide"; href: "/shorts" | "/movie-box" }) {
  return (
    <section className="reference-section">
      <div className="reference-section-heading"><h2>{kind === "short" ? <Clapperboard /> : <Flame />}{title}</h2><Link to={href}>Tout voir <ArrowRight size={14} /></Link></div>
      {loading ? <Skeletons count={3} /> : error ? <QueryError retry={retry} /> : items.length ? (
        <div className={kind === "short" ? "reference-rail" : "reference-rail reference-rail--wide"}>
          {items.slice(0, 12).map((item) => <ContentLink key={item.id} item={item} className={kind === "short" ? "reference-card reference-card--short" : "reference-card"}>
            <div className="reference-card-media">{item.posterUrl || item.imageUrl ? <img src={item.posterUrl || item.imageUrl || ""} alt={item.title} loading="lazy" /> : item.playbackUrl ? <video src={item.playbackUrl} preload="metadata" muted playsInline /> : <div className="grid h-full place-items-center"><Play size={26} /></div>}<Play className="reference-play" size={24} /></div>
            <h3>{item.title}</h3><p>{item.viewsCount.toLocaleString("fr-FR")} vues · {typeLabel(item.contentType)}</p>
          </ContentLink>)}
        </div>
      ) : <div className="reference-empty">Aucun contenu dans ce rayon pour le moment.</div>}
    </section>
  );
}

function FollowingShelf({ items }: { items: HomeFeedItem[] }) {
  return <div className="reference-rail reference-rail--wide">{items.slice(0, 12).map((item) => <ContentLink key={item.id} item={item} className="reference-card"><div className="reference-card-media">{item.posterUrl || item.imageUrl ? <img src={item.posterUrl || item.imageUrl || ""} alt={item.title} loading="lazy" /> : item.playbackUrl ? <video src={item.playbackUrl} preload="metadata" muted playsInline /> : <div className="grid h-full place-items-center"><Play size={24} /></div>}<Play className="reference-play" size={24} /></div><h3>{item.title}</h3><p>{item.creatorName}</p></ContentLink>)}</div>;
}

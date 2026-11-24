import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowDownRight, ArrowRight, Play } from "lucide-react";
import { Avatar, CreatorTile, QueryError, Shell, Skeletons, Verified, seo } from "@/components/genos/ui";
import { homeOverviewQuery, myProfileQuery } from "@/lib/genos-api";
import { useAuth } from "@/hooks/use-auth";
import { homeFeedQuery, type HomeFeedItem, typeLabel } from "@/lib/social-api";
import { CreatorFollowButton } from "@/components/genos/social-tools";

export const Route = createFileRoute("/")({
  head: () => seo("GENOS — Les histoires n’ont pas de frontières", "La maison des images indépendantes : découvrez les créateurs d’aujourd’hui et préparez les histoires de demain."),
  component: Home,
});

const categories = ["Tout", "Films", "Dramas", "Animés", "Dessins animés", "Mangas", "Shorts"];

function Home() {
  const { user, loading: authLoading } = useAuth();
  const overview = useQuery(homeOverviewQuery());
  const mine = useQuery(myProfileQuery(user?.id ?? null));
  const feed = useQuery({
    ...homeFeedQuery(mine.data?.id ?? null, user?.id ?? null),
    enabled: !authLoading && (!user || mine.isSuccess),
  });
  const [category, setCategory] = useState("Tout");
  return (
    <Shell>
      <section className="hero-glow relative overflow-hidden">
        <div className="hero-art absolute inset-0 opacity-90" />
        <div className="shell relative flex min-h-[520px] items-end pb-14 pt-20 sm:min-h-[590px] sm:pb-20">
          <div className="max-w-[650px] fade-up">
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-violet-300/20 bg-[#120e1c]/80 px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[.2em] text-violet-200"><span className="h-1.5 w-1.5 rounded-full bg-violet-400" />Le cinéma commence ici</div>
            <h1 className="genos-display max-w-[600px] text-[clamp(3.4rem,9vw,6.8rem)] font-extrabold leading-[.91] text-white">Les histoires<br /><span className="text-violet-300">n’ont pas</span><br />de frontières.</h1>
            <p className="mt-6 max-w-[440px] text-sm leading-7 text-zinc-300 sm:text-base">GENOS est la maison des images indépendantes — découvrez les créateurs d’aujourd’hui, et préparez les histoires de demain.</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/search" className="purple-button inline-flex h-11 items-center gap-2 rounded-full px-5 text-sm font-semibold">Découvrir les créateurs <ArrowRight size={16} /></Link>
              <Link to="/studio" className="inline-flex h-11 items-center gap-2 rounded-full border border-white/15 bg-white/[.04] px-5 text-sm font-medium text-white hover:bg-white/[.08]">Entrer dans le studio <ArrowDownRight size={16} /></Link>
            </div>
          </div>
        </div>
        <div className="shell relative grid grid-cols-2 gap-3 pb-8 sm:gap-5 md:grid-cols-3">
          <div className="border-l border-violet-400/50 pl-4"><p className="genos-display text-2xl font-bold text-white sm:text-3xl">{overview.data?.creatorCount ?? "—"}</p><p className="mt-1 text-[11px] text-zinc-500">créateurs dans la communauté</p></div>
          <div className="border-l border-violet-400/50 pl-4"><p className="genos-display text-2xl font-bold text-white sm:text-3xl">{overview.data?.publishedContentCount ?? "—"}</p><p className="mt-1 text-[11px] text-zinc-500">publications disponibles</p></div>
          <div className="col-span-2 flex items-center gap-2 pt-1 text-[11px] text-zinc-600 md:col-span-1 md:justify-end"><span className="h-1.5 w-1.5 rounded-full bg-violet-400/70" />Données de la communauté, en direct</div>
        </div>
      </section>
      <section className="shell pt-11 sm:pt-16">
        <div className="mb-5 flex items-end justify-between gap-3"><div><p className="mb-2 text-[10px] font-semibold uppercase tracking-[.2em] text-zinc-500">Choisir un univers</p><h2 className="genos-display text-xl font-bold text-white sm:text-2xl">À explorer sur GENOS</h2></div><Link to="/movie-box" className="hidden items-center gap-1 text-xs text-zinc-400 hover:text-violet-300 sm:flex">Movie Box <ArrowRight size={14} /></Link></div>
        <div className="horizontal-scroll flex gap-2 overflow-x-auto pb-2" aria-label="Catégories de découverte">
          {categories.map((item) => <button key={item} onClick={() => setCategory(item)} aria-pressed={category === item} className={`pill shrink-0 rounded-full px-4 py-2 text-xs transition ${category === item ? "border-[#8B5CF6] bg-[#8B5CF6] text-white" : "text-zinc-400 hover:text-white"}`}>{item}</button>)}
        </div>
        <p className="mt-3 text-[11px] text-zinc-600">Les rayons se rempliront à mesure que les créateurs publieront leurs œuvres.</p>
      </section>
      <section className="shell pt-12 sm:pt-16">
        <div className="mb-6 flex items-end justify-between gap-3">
          <div>
            <p className="mb-2 text-[10px] font-semibold uppercase tracking-[.2em] text-violet-300">Publications récentes</p>
            <h2 className="genos-display text-2xl font-bold sm:text-3xl">{feed.data?.followedCreatorCount ? "Le fil de tes abonnements" : "À découvrir"}</h2>
            <p className="mt-2 text-xs text-zinc-500">{feed.data?.followedCreatorCount ? "Les nouvelles publications des créateurs que tu suis." : "Suis un créateur pour retrouver ses publications dans ton fil."}</p>
          </div>
          <Link to="/search" className="shrink-0 text-xs text-zinc-400 hover:text-white">Trouver des créateurs <ArrowRight size={14} className="ml-1 inline" /></Link>
        </div>
        {authLoading || (user && mine.isLoading) || feed.isLoading ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">{Array.from({ length: 9 }, (_, i) => <div key={i} className="soft-card h-56 animate-pulse rounded-2xl" />)}</div>
        ) : user && mine.isError ? <QueryError retry={() => void mine.refetch()} /> : feed.isError ? <QueryError retry={() => void feed.refetch()} /> : feed.data?.items.length ? (
          <HomeFeedGrid items={feed.data.items} />
        ) : (
          <div className="soft-card rounded-2xl px-6 py-9 text-center">
            <p className="text-sm font-medium text-white">{feed.data?.followedCreatorCount ? "Les comptes suivis n’ont rien publié récemment." : "Aucune publication n’est encore disponible."}</p>
            <p className="mt-2 text-xs text-zinc-500">Explore les profils GENOS et suis les créateurs dont tu veux voir les prochaines publications.</p>
            <Link to="/search" className="mt-5 inline-flex text-xs font-semibold text-violet-300 hover:text-violet-200">Explorer les créateurs <ArrowRight size={14} className="ml-1" /></Link>
          </div>
        )}
      </section>
      <section className="shell pt-14 sm:pt-20">
        <div className="mb-6 flex items-end justify-between"><div><p className="mb-2 text-[10px] font-semibold uppercase tracking-[.2em] text-violet-300">Nouveaux regards</p><h2 className="genos-display text-2xl font-bold sm:text-3xl">Créateurs récemment arrivés</h2></div><Link to="/search" className="flex items-center gap-1 text-xs text-zinc-400 hover:text-white">Tous les créateurs <ArrowRight size={14} /></Link></div>
        {overview.isLoading ? <Skeletons /> : overview.isError ? <QueryError retry={() => void overview.refetch()} /> : overview.data?.recentlyJoined.length ? (
          <div className="horizontal-scroll flex gap-3 overflow-x-auto pb-4">{overview.data.recentlyJoined.map((p) => <CreatorTile key={p.id} person={p} />)}</div>
        ) : (
          <div className="soft-card rounded-2xl px-6 py-9 text-center"><p className="text-sm font-medium text-white">Les premiers créateurs arrivent bientôt.</p><p className="mt-2 text-xs text-zinc-500">Aucun profil public n’a encore été publié. Vous pouvez être parmi les premiers.</p><Link to="/onboarding" className="mt-5 inline-flex text-xs font-semibold text-violet-300 hover:text-violet-200">Créer mon profil <ArrowRight size={14} className="ml-1" /></Link></div>
        )}
      </section>
      <section className="shell pt-12 sm:pt-16">
        <div className="soft-card relative overflow-hidden rounded-3xl p-6 sm:p-10">
          <div className="absolute -right-12 -top-28 h-64 w-64 rounded-full bg-violet-700/10 blur-3xl" />
          <div className="relative max-w-2xl">
            <span className="mb-4 inline-flex rounded-full border border-violet-300/15 bg-violet-300/[.06] px-3 py-1 text-[10px] uppercase tracking-[.18em] text-violet-200">À vous de jouer</span>
            <h2 className="genos-display text-3xl font-bold sm:text-4xl">Votre prochaine histoire<br className="hidden sm:block" /> a besoin d’un point de départ.</h2>
            <p className="mt-4 max-w-lg text-sm leading-6 text-zinc-400">Présentez votre regard au monde. Créez un profil de créateur et rejoignez une communauté qui croit aux histoires indépendantes.</p>
            <Link to="/onboarding" className="purple-button mt-6 inline-flex h-11 items-center gap-2 rounded-full px-5 text-sm font-semibold">Créer mon profil <ArrowRight size={16} /></Link>
          </div>
        </div>
      </section>
    </Shell>
  );
}

function HomeFeedGrid({ items }: { items: HomeFeedItem[] }) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {items.map((item) => (
        <article key={item.id} className="soft-card overflow-hidden rounded-2xl">
          <Link to="/content/$id" params={{ id: String(item.id) }} className="block">
            <div className="relative aspect-video overflow-hidden bg-white/[.04]">
              {item.posterUrl || item.imageUrl ? (
                <img src={item.posterUrl || item.imageUrl || ""} alt={item.title} className="h-full w-full object-cover" loading="lazy" />
              ) : item.playbackUrl ? (
                <video src={item.playbackUrl} preload="metadata" muted playsInline className="h-full w-full object-cover" />
              ) : <div className="grid h-full place-items-center"><Play size={24} className="text-violet-300" /></div>}
              {item.playbackUrl && <span className="absolute bottom-3 right-3 rounded-full bg-black/70 px-2.5 py-1 text-[10px] font-semibold text-white">{typeLabel(item.contentType)}</span>}
            </div>
            <h3 className="truncate px-4 pt-4 text-sm font-semibold text-white">{item.title}</h3>
          </Link>
          <div className="flex items-center justify-between gap-2 px-4 pb-4 pt-3">
            <Link to="/@{$username}" params={{ username: item.creatorUsername }} className="flex min-w-0 items-center gap-2">
              <Avatar name={item.creatorName} url={item.creatorAvatar} />
              <span className="min-w-0">
                <span className="flex items-center text-xs font-medium text-zinc-200">{item.creatorName}{item.creatorVerified && <Verified />}</span>
                <span className="block truncate text-[11px] text-zinc-500">@{item.creatorUsername}</span>
              </span>
            </Link>
            <CreatorFollowButton profileId={item.creatorId} username={item.creatorUsername} compact />
          </div>
        </article>
      ))}
    </div>
  );
}

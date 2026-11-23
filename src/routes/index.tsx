import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowDownRight, ArrowRight } from "lucide-react";
import { CreatorTile, QueryError, Shell, Skeletons, seo } from "@/components/genos/ui";
import { ContentGrid, MovieShelf } from "@/components/genos/content-tools";
import { homeOverviewQuery } from "@/lib/genos-api";
import { useAuth } from "@/hooks/use-auth";
import { contentsQuery } from "@/lib/social-api";

export const Route = createFileRoute("/")({
  head: () =>
    seo(
      "GENOS — Les histoires n’ont pas de frontières",
      "La maison des images indépendantes : découvrez les créateurs d’aujourd’hui et préparez les histoires de demain.",
    ),
  component: Home,
});

const categories = [
  { label: "Films", type: "film" },
  { label: "Dramas", type: "drama" },
  { label: "Animés", type: "anime" },
  { label: "Dessins animés", type: "cartoon" },
  { label: "Mangas", type: "manga" },
];

function Home() {
  const { user, loading: authLoading } = useAuth();
  const overview = useQuery(homeOverviewQuery());
  const [category, setCategory] = useState("film");
  const movieBox = useQuery({
    ...contentsQuery({ type: category, sort: "trending", limit: 12 }, user?.id ?? null),
    enabled: !authLoading,
  });
  const feed = useQuery({
    ...contentsQuery({ sort: "new", limit: 20 }, user?.id ?? null),
    enabled: !authLoading,
  });
  return (
    <Shell>
      <section className="hero-glow relative overflow-hidden">
        <div className="hero-art absolute inset-0 opacity-90" />
        <div className="shell relative flex min-h-[520px] items-end pb-14 pt-20 sm:min-h-[590px] sm:pb-20">
          <div className="max-w-[650px] fade-up">
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-violet-300/20 bg-[#120e1c]/80 px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[.2em] text-violet-200">
              <span className="h-1.5 w-1.5 rounded-full bg-violet-400" />
              Le cinéma commence ici
            </div>
            <h1 className="genos-display max-w-[600px] text-[clamp(3.4rem,9vw,6.8rem)] font-extrabold leading-[.91] text-white">
              Les histoires
              <br />
              <span className="text-violet-300">n’ont pas</span>
              <br />
              de frontières.
            </h1>
            <p className="mt-6 max-w-[440px] text-sm leading-7 text-zinc-300 sm:text-base">
              GENOS est la maison des images indépendantes — découvrez les créateurs d’aujourd’hui,
              et préparez les histoires de demain.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                to="/search"
                className="purple-button inline-flex h-11 items-center gap-2 rounded-full px-5 text-sm font-semibold"
              >
                Découvrir les créateurs <ArrowRight size={16} />
              </Link>
              <Link
                to="/studio"
                className="inline-flex h-11 items-center gap-2 rounded-full border border-white/15 bg-white/[.04] px-5 text-sm font-medium text-white hover:bg-white/[.08]"
              >
                Entrer dans le studio <ArrowDownRight size={16} />
              </Link>
            </div>
          </div>
        </div>
        <div className="shell relative grid grid-cols-2 gap-3 pb-8 sm:gap-5 md:grid-cols-3">
          <div className="border-l border-violet-400/50 pl-4">
            <p className="genos-display text-2xl font-bold text-white sm:text-3xl">
              {overview.data?.creatorCount ?? "—"}
            </p>
            <p className="mt-1 text-[11px] text-zinc-500">créateurs dans la communauté</p>
          </div>
          <div className="border-l border-violet-400/50 pl-4">
            <p className="genos-display text-2xl font-bold text-white sm:text-3xl">
              {overview.data?.publishedContentCount ?? "—"}
            </p>
            <p className="mt-1 text-[11px] text-zinc-500">publications disponibles</p>
          </div>
          <div className="col-span-2 flex items-center gap-2 pt-1 text-[11px] text-zinc-600 md:col-span-1 md:justify-end">
            <span className="h-1.5 w-1.5 rounded-full bg-violet-400/70" />
            Données de la communauté, en direct
          </div>
        </div>
      </section>
      <section className="shell pt-11 sm:pt-16">
        <div className="mb-5 flex items-end justify-between gap-3">
          <div>
            <p className="mb-2 text-[10px] font-semibold uppercase tracking-[.2em] text-violet-300">
              Le catalogue GENOS
            </p>
            <h2 className="genos-display text-xl font-bold text-white sm:text-2xl">Movie Box</h2>
          </div>
          <Link
            to="/movie-box"
            className="inline-flex shrink-0 items-center gap-1 text-xs text-zinc-400 hover:text-violet-300"
          >
            Tout le catalogue <ArrowRight size={14} />
          </Link>
        </div>
        <div
          className="horizontal-scroll flex gap-2 overflow-x-auto pb-2"
          aria-label="Catégories Movie Box"
        >
          {categories.map((item) => (
            <button
              key={item.type}
              onClick={() => setCategory(item.type)}
              aria-pressed={category === item.type}
              className={`pill shrink-0 rounded-full px-4 py-2 text-xs transition ${category === item.type ? "border-[#8B5CF6] bg-[#8B5CF6] text-white" : "text-zinc-400 hover:text-white"}`}
            >
              {item.label}
            </button>
          ))}
        </div>
        <div className="mt-5">
          {authLoading || movieBox.isLoading ? (
            <Skeletons count={4} />
          ) : movieBox.isError ? (
            <QueryError retry={() => void movieBox.refetch()} />
          ) : (
            <MovieShelf items={movieBox.data ?? []} />
          )}
        </div>
      </section>
      <section className="shell pt-12 sm:pt-16">
        <div className="mb-6 flex items-end justify-between gap-3">
          <div>
            <p className="mb-2 text-[10px] font-semibold uppercase tracking-[.2em] text-violet-300">
              Publications récentes
            </p>
            <h2 className="genos-display text-2xl font-bold sm:text-3xl">
              Le fil des publications
            </h2>
            <p className="mt-2 text-xs text-zinc-500">
              Les œuvres et les nouvelles des créateurs, réunies au même endroit.
            </p>
          </div>
          <Link to="/search" className="shrink-0 text-xs text-zinc-400 hover:text-white">
            Trouver des créateurs <ArrowRight size={14} className="ml-1 inline" />
          </Link>
        </div>
        {authLoading || feed.isLoading ? (
          <div className="mx-auto grid max-w-3xl gap-4">
            {Array.from({ length: 3 }, (_, i) => (
              <div key={i} className="soft-card h-[420px] animate-pulse rounded-3xl" />
            ))}
          </div>
        ) : feed.isError ? (
          <QueryError retry={() => void feed.refetch()} />
        ) : feed.data?.length ? (
          <ContentGrid items={feed.data} layout="feed" />
        ) : (
          <div className="soft-card rounded-2xl px-6 py-9 text-center">
            <p className="text-sm font-medium text-white">
              Aucune publication n’est encore disponible.
            </p>
            <p className="mt-2 text-xs text-zinc-500">
              Les publications et les œuvres des créateurs apparaîtront ici.
            </p>
            <Link
              to="/search"
              className="mt-5 inline-flex text-xs font-semibold text-violet-300 hover:text-violet-200"
            >
              Explorer les créateurs <ArrowRight size={14} className="ml-1" />
            </Link>
          </div>
        )}
      </section>
      <section className="shell pt-14 sm:pt-20">
        <div className="mb-6 flex items-end justify-between">
          <div>
            <p className="mb-2 text-[10px] font-semibold uppercase tracking-[.2em] text-violet-300">
              Nouveaux regards
            </p>
            <h2 className="genos-display text-2xl font-bold sm:text-3xl">
              Créateurs récemment arrivés
            </h2>
          </div>
          <Link
            to="/search"
            className="flex items-center gap-1 text-xs text-zinc-400 hover:text-white"
          >
            Tous les créateurs <ArrowRight size={14} />
          </Link>
        </div>
        {overview.isLoading ? (
          <Skeletons />
        ) : overview.isError ? (
          <QueryError retry={() => void overview.refetch()} />
        ) : overview.data?.recentlyJoined.length ? (
          <div className="horizontal-scroll flex gap-3 overflow-x-auto pb-4">
            {overview.data.recentlyJoined.map((p) => (
              <CreatorTile key={p.id} person={p} />
            ))}
          </div>
        ) : (
          <div className="soft-card rounded-2xl px-6 py-9 text-center">
            <p className="text-sm font-medium text-white">
              Les premiers créateurs arrivent bientôt.
            </p>
            <p className="mt-2 text-xs text-zinc-500">
              Aucun profil public n’a encore été publié. Vous pouvez être parmi les premiers.
            </p>
            <Link
              to="/onboarding"
              className="mt-5 inline-flex text-xs font-semibold text-violet-300 hover:text-violet-200"
            >
              Créer mon profil <ArrowRight size={14} className="ml-1" />
            </Link>
          </div>
        )}
      </section>
      <section className="shell pt-12 sm:pt-16">
        <div className="soft-card relative overflow-hidden rounded-3xl p-6 sm:p-10">
          <div className="absolute -right-12 -top-28 h-64 w-64 rounded-full bg-violet-700/10 blur-3xl" />
          <div className="relative max-w-2xl">
            <span className="mb-4 inline-flex rounded-full border border-violet-300/15 bg-violet-300/[.06] px-3 py-1 text-[10px] uppercase tracking-[.18em] text-violet-200">
              À vous de jouer
            </span>
            <h2 className="genos-display text-3xl font-bold sm:text-4xl">
              Votre prochaine histoire
              <br className="hidden sm:block" /> a besoin d’un point de départ.
            </h2>
            <p className="mt-4 max-w-lg text-sm leading-6 text-zinc-400">
              Présentez votre regard au monde. Créez un profil de créateur et rejoignez une
              communauté qui croit aux histoires indépendantes.
            </p>
            <Link
              to="/onboarding"
              className="purple-button mt-6 inline-flex h-11 items-center gap-2 rounded-full px-5 text-sm font-semibold"
            >
              Créer mon profil <ArrowRight size={16} />
            </Link>
          </div>
        </div>
      </section>
    </Shell>
  );
}

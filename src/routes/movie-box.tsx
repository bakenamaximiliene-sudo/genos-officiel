import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, Search } from "lucide-react";
import { ContentGrid } from "@/components/genos/content-tools";
import { PageHeading, QueryError, Shell, Skeletons, seo } from "@/components/genos/ui";
import { useAuth } from "@/hooks/use-auth";
import { contentsQuery } from "@/lib/social-api";

const categories = [
  { label: "Films", type: "film" },
  { label: "Dramas", type: "drama" },
  { label: "Animés", type: "anime" },
  { label: "Dessins animés", type: "cartoon" },
  { label: "Mangas", type: "manga" },
];

export const Route = createFileRoute("/movie-box")({
  head: () => seo("Movie Box — GENOS", "Les films et œuvres publiés par les créateurs GENOS."),
  component: MovieBox,
});

function MovieBox() {
  const { user } = useAuth();
  const [category, setCategory] = useState("film");
  const catalog = useQuery(
    contentsQuery({ type: category, sort: "trending", limit: 50 }, user?.id ?? null),
  );

  return (
    <Shell>
      <section className="shell py-10 sm:py-14">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <PageHeading
            eyebrow="Movie Box"
            title="Les œuvres GENOS, réunies."
            description="Parcourez les films, dramas, animés et créations publiés par la communauté."
          />
          <Link
            to="/search"
            className="purple-button mb-9 inline-flex h-11 items-center gap-2 rounded-full px-5 text-sm font-semibold"
          >
            <Search size={16} />
            Rechercher œuvres et créateurs
            <ArrowRight size={15} />
          </Link>
        </div>
        <div
          className="horizontal-scroll mb-7 flex gap-2 overflow-x-auto pb-2"
          aria-label="Catégories Movie Box"
        >
          {categories.map((item) => (
            <button
              key={item.type}
              type="button"
              onClick={() => setCategory(item.type)}
              aria-pressed={category === item.type}
              className={`pill shrink-0 rounded-full px-4 py-2 text-xs transition ${category === item.type ? "border-[#8B5CF6] bg-[#8B5CF6] text-white" : "text-zinc-400 hover:text-white"}`}
            >
              {item.label}
            </button>
          ))}
        </div>
        {catalog.isLoading ? (
          <Skeletons count={6} />
        ) : catalog.isError ? (
          <QueryError retry={() => void catalog.refetch()} />
        ) : catalog.data?.length ? (
          <ContentGrid items={catalog.data} />
        ) : (
          <div className="soft-card rounded-2xl px-6 py-9 text-center">
            <p className="text-sm font-medium text-foreground">
              Aucun titre dans cette catégorie pour le moment.
            </p>
            <p className="mt-2 text-xs text-muted-foreground">
              Les nouveaux films et œuvres publiés apparaîtront ici.
            </p>
          </div>
        )}
      </section>
    </Shell>
  );
}

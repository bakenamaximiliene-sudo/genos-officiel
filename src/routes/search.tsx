import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Search } from "lucide-react";
import { CreatorTile, PageHeading, QueryError, Shell, Skeletons, seo } from "@/components/genos/ui";
import { searchProfilesQuery } from "@/lib/genos-api";
import { ContentGrid } from "@/components/genos/content-tools";
import { useAuth } from "@/hooks/use-auth";
import { contentsQuery } from "@/lib/social-api";

export const Route = createFileRoute("/search")({
  head: () =>
    seo(
      "Rechercher un créateur — GENOS",
      "Recherchez les profils publics des créateurs GENOS par nom ou identifiant.",
    ),
  component: SearchPage,
});

function SearchPage() {
  const { user } = useAuth();
  const [term, setTerm] = useState("");
  const [query, setQuery] = useState("");
  useEffect(() => {
    const timer = window.setTimeout(() => setQuery(term.trim()), 280);
    return () => window.clearTimeout(timer);
  }, [term]);
  const creators = useQuery(searchProfilesQuery(query));
  const content = useQuery({
    ...contentsQuery({ query, sort: "trending", limit: 24 }, user?.id ?? null),
    enabled: query.length > 0,
  });
  return (
    <Shell>
      <section className="shell py-12 sm:py-16">
        <PageHeading
          eyebrow="Recherche GENOS"
          title="Trouvez une œuvre ou un créateur."
          description="Une seule recherche parcourt Movie Box, les publications et les profils publics."
        />
        <label className="relative mb-10 block max-w-3xl">
          <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-zinc-500" />
          <input
            type="search"
            value={term}
            onChange={(event) => setTerm(event.target.value)}
            placeholder="Titre, film, publication ou créateur…"
            className="h-14 w-full rounded-2xl border border-white/10 bg-[#11111B] pl-12 pr-4 text-sm text-white outline-none transition placeholder:text-zinc-600 focus:border-violet-400/50"
            aria-label="Rechercher dans Movie Box, les publications et les créateurs"
          />
        </label>
        {!query && (
          <div className="soft-card max-w-3xl rounded-2xl px-5 py-6 text-sm text-zinc-400">
            Saisissez un titre ou un nom : les œuvres et les profils correspondants apparaîtront
            ensemble.
          </div>
        )}
        {query && (creators.isLoading || content.isLoading) && <Skeletons count={4} />}
        {query && creators.isError && <QueryError retry={() => void creators.refetch()} />}
        {query && content.isError && <QueryError retry={() => void content.refetch()} />}
        {query && creators.data && content.data && (
          <div className="grid items-start gap-10 xl:grid-cols-[minmax(0,1.5fr)_minmax(280px,.8fr)]">
            <section>
              <div className="mb-4 flex items-baseline justify-between gap-3">
                <h2 className="genos-display text-xl font-bold text-foreground">
                  Movie Box et publications
                </h2>
                <span className="text-xs text-muted-foreground">
                  {content.data.length} résultat{content.data.length === 1 ? "" : "s"}
                </span>
              </div>
              {content.data.length ? (
                <ContentGrid items={content.data} />
              ) : (
                <div className="soft-card rounded-2xl px-5 py-6 text-sm text-muted-foreground">
                  Aucune œuvre ou publication ne correspond à « {query} ».
                </div>
              )}
            </section>
            <section>
              <div className="mb-4 flex items-baseline justify-between gap-3">
                <h2 className="genos-display text-xl font-bold text-foreground">Créateurs</h2>
                <span className="text-xs text-muted-foreground">
                  {creators.data.total} profil{creators.data.total === 1 ? "" : "s"}
                </span>
              </div>
              {creators.data.results.length ? (
                <div className="grid gap-3">
                  {creators.data.results.map((person) => (
                    <CreatorTile key={person.id} person={person} />
                  ))}
                </div>
              ) : (
                <div className="soft-card rounded-2xl px-5 py-6 text-sm text-muted-foreground">
                  Aucun créateur ne correspond à « {query} ».
                </div>
              )}
            </section>
          </div>
        )}
      </section>
    </Shell>
  );
}

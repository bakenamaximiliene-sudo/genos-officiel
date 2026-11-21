import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Search } from "lucide-react";
import { CreatorTile, PageHeading, QueryError, Shell, Skeletons, seo } from "@/components/genos/ui";
import { searchProfilesQuery } from "@/lib/genos-api";

export const Route = createFileRoute("/search")({
  head: () => seo("Rechercher un créateur — GENOS", "Recherchez les profils publics des créateurs GENOS par nom ou identifiant."),
  component: SearchPage,
});

function SearchPage() {
  const [term, setTerm] = useState("");
  const [query, setQuery] = useState("");
  useEffect(() => {
    const timer = window.setTimeout(() => setQuery(term.trim()), 280);
    return () => window.clearTimeout(timer);
  }, [term]);
  const results = useQuery(searchProfilesQuery(query));
  return (
    <Shell>
      <section className="shell py-12 sm:py-16">
        <PageHeading eyebrow="Rencontres créatives" title="Trouvez votre prochain regard." description="Recherchez les profils publics des créateurs GENOS par nom ou nom d’utilisateur." />
        <label className="relative mb-8 block max-w-2xl"><Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-zinc-500" /><input type="search" value={term} onChange={(e) => setTerm(e.target.value)} placeholder="Nom ou @identifiant…" className="h-14 w-full rounded-2xl border border-white/10 bg-[#11111B] pl-12 pr-4 text-sm text-white outline-none transition placeholder:text-zinc-600 focus:border-violet-400/50" aria-label="Rechercher un créateur" /></label>
        {!query && <div className="soft-card max-w-2xl rounded-2xl px-5 py-6 text-sm text-zinc-400">Commencez à saisir un nom ou un identifiant pour rechercher les profils publics.</div>}
        {query && results.isLoading && <Skeletons count={4} />}
        {query && results.isError && <QueryError retry={() => void results.refetch()} />}
        {query && results.data && (
          <div>
            <p className="mb-4 text-xs text-zinc-500">{results.data.total} profil{results.data.total > 1 ? "s" : ""} trouvé{results.data.total > 1 ? "s" : ""}</p>
            {results.data.results.length ? <div className="grid gap-3 sm:grid-cols-2">{results.data.results.map((p) => <CreatorTile key={p.id} person={p} />)}</div> : (
              <div className="soft-card max-w-2xl rounded-2xl px-6 py-9"><p className="text-sm font-medium text-white">Aucun créateur ne correspond à « {query} ».</p><p className="mt-2 text-xs text-zinc-500">Essayez un autre nom ou revenez plus tard : la communauté se construit.</p></div>
            )}
          </div>
        )}
      </section>
    </Shell>
  );
}

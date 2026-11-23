import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight } from "lucide-react";
import { ContentGrid } from "@/components/genos/content-tools";
import { PageHeading, QueryError, Shell, Skeletons, seo } from "@/components/genos/ui";
import { useAuth } from "@/hooks/use-auth";
import { contentsQuery } from "@/lib/social-api";

export const Route = createFileRoute("/shorts")({
  head: () => seo("Shorts — GENOS", "Les récits courts des créateurs GENOS."),
  component: Shorts,
});

function Shorts() {
  const { user } = useAuth();
  const shorts = useQuery(contentsQuery({ type: "short", sort: "new", limit: 50 }, user?.id ?? null));

  return (
    <Shell>
      <section className="shell py-12 sm:py-16">
        <PageHeading eyebrow="Shorts" title="Des histoires en format court." description="Les vidéos que les créateurs ont marquées comme Shorts apparaissent ici." />
        {shorts.isLoading ? <Skeletons count={6} /> : shorts.isError ? (
          <QueryError retry={() => void shorts.refetch()} />
        ) : shorts.data?.length ? (
          <ContentGrid items={shorts.data} />
        ) : (
          <div className="soft-card rounded-2xl px-6 py-9 text-center">
            <p className="text-sm font-medium text-white">Aucun Short publié pour le moment.</p>
            <p className="mt-2 text-xs text-zinc-500">Lors de la publication d’une vidéo, coche « Publier dans Shorts » pour la faire apparaître ici.</p>
            <Link to="/publish" className="mt-5 inline-flex items-center text-xs font-semibold text-violet-300 hover:text-violet-200">Publier une vidéo <ArrowRight size={14} className="ml-1" /></Link>
          </div>
        )}
      </section>
    </Shell>
  );
}

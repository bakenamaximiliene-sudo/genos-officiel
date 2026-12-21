import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { PageHeading, QueryError, Shell, Skeletons, seo } from "@/components/genos/ui";
import { ContentGrid } from "@/components/genos/content-tools";
import { fetchContents } from "@/lib/social-api";

export const Route = createFileRoute("/hashtag/$tag")({
  head: ({ params }) => seo(`#${params.tag} — GENOS`, `Publications GENOS avec le hashtag #${params.tag}.`),
  component: HashtagPage,
});

function HashtagPage() {
  const { tag } = Route.useParams();
  const query = useQuery({
    queryKey: ["hashtag-content", tag.toLocaleLowerCase()],
    queryFn: () => fetchContents({ query: `#${tag}`, sort: "new", limit: 50 }),
  });

  return (
    <Shell>
      <section className="shell py-10 sm:py-14">
        <Link to="/" className="mb-5 inline-flex text-sm text-violet-400 hover:text-violet-300">← Retour au fil</Link>
        <PageHeading eyebrow="Découverte GENOS" title={`#${tag}`} description="Publications et créations associées à ce hashtag." />
        {query.isLoading ? <Skeletons count={4} /> : query.isError ? <QueryError retry={() => void query.refetch()} /> : <ContentGrid items={query.data ?? []} />}
        {!query.isLoading && !query.isError && !query.data?.length && <p className="mt-8 text-sm text-zinc-400">Aucune publication trouvée pour ce hashtag.</p>}
      </section>
    </Shell>
  );
}

import { createFileRoute } from "@tanstack/react-router";
import { StudioWorkspace } from "@/components/genos/studio-workspace";
import { PageHeading, Shell, seo } from "@/components/genos/ui";

export const Route = createFileRoute("/studio")({
  head: () => seo("Studio — GENOS", "Concevez un projet, générez des vidéos et publiez vos créations sur GENOS."),
  component: Studio,
});

function Studio() {
  return (
    <Shell>
      <section className="studio-route-shell py-8 sm:py-12">
        <PageHeading
          eyebrow="GENOS Studio"
          title="Créez votre prochaine histoire."
          description="Imaginez votre projet, écrivez son scénario, développez ses scènes et créez vos vidéos avant de les publier."
        />
        <StudioWorkspace />
      </section>
    </Shell>
  );
}

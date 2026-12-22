import { createFileRoute } from "@tanstack/react-router";
import { StudioWorkspace } from "@/components/genos/studio-workspace";
import { Shell, seo } from "@/components/genos/ui";

export const Route = createFileRoute("/studio")({
  head: () => seo("Studio — GENOS", "Concevez un projet, générez des vidéos et publiez vos créations sur GENOS."),
  component: Studio,
});

function Studio() {
  return (
    <Shell>
      <section className="studio-route-shell py-8 sm:py-12">
        <StudioWorkspace />
      </section>
    </Shell>
  );
}

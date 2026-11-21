import { createFileRoute } from "@tanstack/react-router";
import { EmptyScreen, Shell, seo } from "@/components/genos/ui";

export const Route = createFileRoute("/movie-box")({
  head: () => seo("Movie Box — GENOS", "Les films et œuvres publiés par les créateurs GENOS."),
  component: () => <Shell><EmptyScreen type="catalog" /></Shell>,
});

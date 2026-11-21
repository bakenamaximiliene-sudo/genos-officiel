import { createFileRoute } from "@tanstack/react-router";
import { EmptyScreen, Shell, seo } from "@/components/genos/ui";

export const Route = createFileRoute("/studio")({
  head: () => seo("Studio — GENOS", "Les outils de création GENOS arrivent bientôt."),
  component: () => <Shell><EmptyScreen type="studio" /></Shell>,
});

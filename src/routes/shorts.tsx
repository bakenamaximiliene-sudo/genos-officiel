import { createFileRoute } from "@tanstack/react-router";
import { EmptyScreen, Shell, seo } from "@/components/genos/ui";

export const Route = createFileRoute("/shorts")({
  head: () => seo("Shorts — GENOS", "Les récits courts des créateurs GENOS."),
  component: () => <Shell><EmptyScreen type="shorts" /></Shell>,
});

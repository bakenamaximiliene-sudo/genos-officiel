import { createFileRoute, Navigate } from "@tanstack/react-router";
import { seo } from "@/components/genos/ui";

export const Route = createFileRoute("/box-officiel")({
  head: () => seo("Movie Box — GENOS", "Le catalogue GENOS est désormais regroupé dans Movie Box."),
  component: () => <Navigate to="/movie-box" replace />,
});

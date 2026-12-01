import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import {
  Camera,
  Clapperboard,
  House,
  LoaderCircle,
  Search,
  UserRound,
} from "lucide-react";
import { Shell, seo } from "@/components/genos/ui";
import { ShortsFeed } from "@/components/genos/shorts-feed";
import { useAuth } from "@/hooks/use-auth";
import { contentsQuery } from "@/lib/social-api";

export const Route = createFileRoute("/shorts")({
  validateSearch: (search: Record<string, unknown>) => {
    const contentId = Number(search['contentId']);
    return {
      contentId:
        Number.isSafeInteger(contentId) && contentId > 0
          ? contentId
          : undefined,
    };
  },
  head: () =>
    seo(
      "Shorts — GENOS",
      "Des vidéos courtes à découvrir en faisant défiler le fil GENOS.",
    ),
  component: Shorts,
});

function Shorts() {
  const { user } = useAuth();
  const { contentId } = Route.useSearch();
  const shorts = useQuery(
    contentsQuery({ type: "short", sort: "new", limit: 50 }, user?.id ?? null),
  );

  return (
    <Shell immersive>
      <section className="shorts-feed-page">
        <header className="shorts-feed-toolbar">
          <h1>
            <Clapperboard size={20} />
            Shorts
          </h1>
          <nav
            className="shorts-feed-toolbar__actions"
            aria-label="Actions Shorts"
          >
            <Link to="/" aria-label="Retour à l'accueil">
              <House size={19} />
            </Link>
            <Link to="/publish" aria-label="Publier une vidéo">
              <Camera size={19} />
            </Link>
            <Link to="/search" aria-label="Rechercher">
              <Search size={19} />
            </Link>
            <Link to="/profile" aria-label="Mon profil">
              <UserRound size={19} />
            </Link>
          </nav>
        </header>

        {shorts.isLoading ? (
          <div className="shorts-feed-state" role="status">
            <LoaderCircle className="animate-spin text-violet-300" size={28} />
            <p>Chargement des Shorts…</p>
          </div>
        ) : shorts.isError ? (
          <div className="shorts-feed-state" role="alert">
            <p>Impossible de charger les Shorts pour le moment.</p>
            <button
              className="text-violet-300 underline underline-offset-4"
              onClick={() => void shorts.refetch()}
            >
              Réessayer
            </button>
          </div>
        ) : shorts.data?.length ? (
          <ShortsFeed items={shorts.data} initialItemId={contentId} />
        ) : (
          <div className="shorts-feed-state">
            <Clapperboard className="text-violet-300" size={30} />
            <h2>Aucun Short pour le moment</h2>
            <p>
              Les vidéos courtes publiées par les créateurs GENOS apparaîtront
              ici.
            </p>
            <Link
              to="/publish"
              className="purple-button rounded-full px-5 py-2.5 text-sm font-semibold"
            >
              Publier une vidéo
            </Link>
          </div>
        )}
      </section>
    </Shell>
  );
}

import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, UserRound } from "lucide-react";
import { Avatar, PageHeading, QueryError, Shell, Verified, seo } from "@/components/genos/ui";
import { useAuth } from "@/hooks/use-auth";
import { myProfileQuery } from "@/lib/genos-api";
import { Button } from "@/components/ui/button";
import { Plus } from "lucide-react";
import { MyLibrary } from "@/components/genos/content-tools";
import { ProfileMediaPicker } from "@/components/genos/profile-media";

export const Route = createFileRoute("/profile")({
  head: () => seo("Votre profil — GENOS", "Votre espace créateur sur GENOS."),
  component: Profile,
});

function Profile() {
  const { user, loading } = useAuth();
  const mine = useQuery(myProfileQuery(user?.id ?? null));
  const p = mine.data;
  return (
    <Shell>
      <section className="shell py-12 sm:py-16">
        <PageHeading
          eyebrow="Votre espace"
          title="Votre profil GENOS."
          description="Un profil public donne un visage à votre travail et permet aux autres de découvrir votre univers."
        />
        {loading || (user && mine.isLoading) ? (
          <div className="soft-card h-36 animate-pulse rounded-2xl" />
        ) : !user ? (
          <div className="soft-card max-w-xl rounded-2xl p-6">
            <h2 className="font-semibold">Connectez-vous pour accéder à votre profil.</h2>
            <p className="mt-2 text-sm text-zinc-500">
              Votre profil GENOS est lié à votre compte sécurisé.
            </p>
            <Link
              to="/sign-in"
              className="purple-button mt-5 inline-flex rounded-full px-5 py-2.5 text-xs font-semibold"
            >
              Se connecter
            </Link>
          </div>
        ) : mine.isError ? (
          <QueryError retry={() => void mine.refetch()} />
        ) : p ? (
          <div className="soft-card max-w-2xl rounded-3xl p-6 sm:p-8">
            {user && (
              <ProfileMediaPicker
                kind="banner"
                profileId={p.id}
                className="mb-6 block h-32 w-full overflow-hidden rounded-2xl border border-border bg-muted text-left"
              >
                <div className="grid h-full w-full place-items-center bg-[radial-gradient(ellipse_at_top,rgba(139,92,246,.25),rgba(20,16,32,.8))]">
                  {p.bannerUrl ? (
                    <img
                      src={p.bannerUrl}
                      alt="Ma bannière"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <span className="text-sm text-white/75">Ajouter une bannière</span>
                  )}
                </div>
              </ProfileMediaPicker>
            )}
            <div className="flex items-center gap-4">
              {user ? (
                <ProfileMediaPicker kind="avatar" profileId={p.id} className="block rounded-full">
                  <Avatar name={p.displayName} url={p.avatarUrl} size="lg" />
                </ProfileMediaPicker>
              ) : (
                <Avatar name={p.displayName} url={p.avatarUrl} size="lg" />
              )}
              <div>
                <h2 className="flex items-center text-xl font-semibold">
                  {p.displayName}
                  {p.isVerified && <Verified />}
                </h2>
                <p className="mt-1 text-sm text-zinc-500">@{p.username}</p>
              </div>
            </div>
            <p className="mt-6 text-sm leading-6 text-zinc-400">
              {p.bio || "Aucune présentation pour le moment."}
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Button asChild>
                <Link to="/publish">
                  <Plus />
                  Publier
                </Link>
              </Button>
              <Link
                to="/@{$username}"
                params={{ username: p.username }}
                className="purple-button inline-flex rounded-full px-4 py-2.5 text-xs font-semibold"
              >
                Voir mon profil public
              </Link>
              <Link
                to="/onboarding"
                className="inline-flex rounded-full border border-white/10 px-4 py-2.5 text-xs font-medium text-zinc-300 hover:text-white"
              >
                Modifier mon profil
              </Link>
            </div>
          </div>
        ) : (
          <div className="soft-card max-w-2xl rounded-3xl p-7 sm:p-9">
            <div className="mb-5 grid h-12 w-12 place-items-center rounded-2xl bg-violet-500/10 text-violet-300">
              <UserRound size={22} />
            </div>
            <h2 className="genos-display text-2xl font-bold">Votre page commence par un nom.</h2>
            <p className="mt-3 max-w-lg text-sm leading-6 text-zinc-400">
              Créez votre profil public. Vous pourrez y présenter votre regard et publier vos œuvres
              quand les outils seront disponibles.
            </p>
            <Link
              to="/onboarding"
              className="purple-button mt-6 inline-flex items-center gap-2 rounded-full px-5 py-3 text-xs font-semibold"
            >
              Configurer mon profil <ArrowRight size={15} />
            </Link>
          </div>
        )}
        {user && p && <MyLibrary />}
      </section>
    </Shell>
  );
}

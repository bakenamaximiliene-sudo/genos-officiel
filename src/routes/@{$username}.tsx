import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { Avatar, Shell, Verified, seo } from "@/components/genos/ui";
import { useAuth } from "@/hooks/use-auth";
import { publicProfileQuery } from "@/lib/genos-api";
import { CreatorContents } from "@/components/genos/content-tools";
import { CreatorFollowButton, ShareButton, SafetyTools, FollowList } from "@/components/genos/social-tools";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/@{$username}")({
  head: ({ params }) => seo(`@${params.username} — GENOS`, `Profil public du créateur @${params.username} sur GENOS.`),
  component: PublicCreator,
});

function PublicCreator() {
  const { username } = Route.useParams();
  const { user } = useAuth();
  const profile = useQuery(publicProfileQuery(username, user?.id ?? null));
  const data = profile.data;

  return (
    <Shell>
      <section className="shell py-12 sm:py-16">
        {profile.isLoading ? (
          <div className="animate-pulse"><div className="mb-5 h-24 w-24 rounded-full bg-white/[.05]" /><div className="h-8 w-52 rounded bg-white/[.05]" /><div className="mt-4 h-4 w-72 rounded bg-white/[.04]" /></div>
        ) : profile.isError || !data ? (
          <div className="max-w-xl">
            <Link to="/search" className="mb-8 inline-flex items-center gap-2 text-xs text-zinc-500 hover:text-white"><ArrowLeft size={14} /> Retour à la recherche</Link>
            <div className="soft-card rounded-2xl p-7"><h1 className="genos-display text-2xl font-bold">Ce profil n’est pas disponible.</h1><p className="mt-2 text-sm text-zinc-500">Il a peut-être été déplacé ou n’existe pas encore.</p><Link to="/search" className="mt-5 inline-flex text-sm text-violet-300">Rechercher un créateur <ArrowRight size={14} className="ml-2" /></Link></div>
          </div>
        ) : (
          <div className="fade-up">
            <div className="mb-8 h-36 overflow-hidden rounded-3xl border bg-muted sm:h-48">{data.bannerUrl && <img src={data.bannerUrl} alt={`Bannière de ${data.displayName}`} className="h-full w-full object-cover" />}</div>
            <div className="-mt-16 flex flex-col gap-5 px-4 sm:-mt-20 sm:flex-row sm:items-end sm:justify-between sm:px-8">
              <div className="flex items-end gap-4">
                <div className="rounded-full border-4 border-[#08080D]"><Avatar name={data.displayName} url={data.avatarUrl} size="lg" /></div>
                <div className="pb-1"><div className="flex items-center"><h1 className="genos-display text-2xl font-bold sm:text-3xl">{data.displayName}</h1>{data.isVerified && <Verified />}</div><p className="mt-1 text-sm text-zinc-500">@{data.username}</p></div>
              </div>
              {data.isMine ? (
                <div className="flex flex-wrap gap-2"><Button asChild><Link to="/publish">Publier</Link></Button><Link to="/onboarding" className="inline-flex h-10 items-center justify-center self-start rounded-full border border-white/15 bg-white/[.04] px-5 text-xs font-semibold text-white sm:self-auto">Modifier mon profil</Link></div>
              ) : <CreatorFollowButton profileId={data.id} username={data.username} />}
            </div>
            <div className="mt-4 flex justify-end"><ShareButton path={`/@${data.username}`} title={data.displayName} />{!data.isMine && <SafetyTools profileId={data.id} />}</div>
            <div className="mt-8 grid gap-8 border-t border-white/[.08] pt-7 sm:grid-cols-[minmax(0,1fr)_260px]">
              <div>
                <p className="max-w-2xl whitespace-pre-wrap text-sm leading-7 text-zinc-300">{data.bio || "Ce créateur n’a pas encore ajouté de présentation."}</p>
                <div className="mt-8"><h2 className="genos-display text-lg font-semibold">Publications</h2>
                  <div className="mt-4"><CreatorContents id={data.id} /></div>
                </div>
              </div>
              <aside className="grid h-fit grid-cols-2 gap-3 sm:grid-cols-1">
                <FollowList id={data.id} mode="followers" count={data.followersCount} />
                <FollowList id={data.id} mode="following" count={data.followingCount} />
              </aside>
            </div>
          </div>
        )}
      </section>
    </Shell>
  );
}

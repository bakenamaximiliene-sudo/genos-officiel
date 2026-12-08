import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Rocket, Clock, LoaderCircle, ShieldCheck } from "lucide-react";
import { PageHeading, QueryError, Shell, seo } from "@/components/genos/ui";
import { useAuth } from "@/hooks/use-auth";
import { myProfileQuery } from "@/lib/genos-api";
import { supabase } from "@/integrations/supabase/client";
import { createOfficialTestBoost } from "@/lib/official-access.functions";
import { toast } from "sonner";

export const Route = createFileRoute("/boost/$contentId")({
  validateSearch: (search: Record<string, unknown>) => ({ episodeId: Number.isSafeInteger(Number(search.episodeId)) && Number(search.episodeId) > 0 ? Number(search.episodeId) : undefined }),
  head: () => seo("GENOS Boost — Vidéos", "Mettez en avant une vidéo publiée sur GENOS."),
  component: BoostPage,
});

type OwnedContent = { id: number; title: string; content_type: string; poster_path: string | null; image_url: string | null; playback_url: string | null; status: string; rights_confirmed: boolean };
type Boost = { id: string; duration_days: number; amount: number; currency: string; status: string; created_at: string };

function BoostPage() {
  const { contentId } = Route.useParams();
  const { episodeId } = Route.useSearch();
  const id = Number(contentId);
  const { user, loading } = useAuth();
  const client = useQueryClient();
  const officialBoostFn = useServerFn(createOfficialTestBoost);
  const profile = useQuery(myProfileQuery(user?.id ?? null));
  const [duration, setDuration] = useState(14);
  const [amount, setAmount] = useState(10);
  const [saving, setSaving] = useState(false);
  const minimumAmount = profile.data?.isOfficial ? 0 : duration >= 7 ? 10 : 5;
  function updateDuration(value: number) {
    const next = Math.min(38, Math.max(2, Math.round(value)));
    setDuration(next);
    if (next >= 7 && amount < 10) setAmount(10);
  }
  function updateAmount(value: number) {
    if (!Number.isFinite(value)) return;
    setAmount(Math.min(450, Math.max(minimumAmount, Math.round(value * 100) / 100)));
  }
  const db = supabase as any;
  const content = useQuery({
    queryKey: ["boost-owned-content", id, profile.data?.id],
    enabled: Boolean(profile.data?.id && Number.isSafeInteger(id) && id > 0),
    queryFn: async () => {
      const { data, error } = await db.from("published_contents")
        .select("id,title,content_type,poster_path,image_url,playback_url,status,rights_confirmed")
        .eq("id", id).eq("creator_profile_id", profile.data!.id)
        .eq("status", "published").eq("rights_confirmed", true).not("playback_url", "is", null).neq("content_type", "post").maybeSingle();
      if (error) throw error;
      return data as OwnedContent | null;
    },
  });
  const episode = useQuery({
    queryKey: ["boost-owned-episode", id, episodeId, profile.data?.id],
    enabled: Boolean(content.data && episodeId),
    queryFn: async () => {
      const { data, error } = await db.from("episodes").select("id,number,title").eq("id", episodeId).eq("content_id", id).maybeSingle();
      if (error) throw error;
      return data as { id: number; number: number; title: string } | null;
    },
  });
  const boosts = useQuery({
    queryKey: ["my-content-boosts", user?.id, id],
    enabled: Boolean(user && id > 0),
    queryFn: async () => {
      const { data, error } = await db.from("movie_box_boosts").select("id,duration_days,amount,currency,status,created_at")
        .eq("owner_user_id", user!.id).eq("content_id", id).order("created_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as Boost[];
    },
  });
  async function requestBoost() {
    if (!user || !content.data) return;
    if (duration < 2 || duration > 38 || (!profile.data?.isOfficial && amount < (duration >= 7 ? 10 : 5)) || amount > 450) {
      toast.error("Vérifiez la durée et le budget de votre Boost.");
      return;
    }
    setSaving(true);
    if (profile.data?.isOfficial) {
      try {
        await officialBoostFn({ data: { contentId: content.data.id, durationDays: duration, episodeId: episodeId ?? null } });
      } catch (error) {
        setSaving(false);
        toast.error(error instanceof Error ? error.message : "Boost de test impossible à activer.");
        return;
      }
      setSaving(false);
      toast.success("Boost de test GENOS Official activé gratuitement.");
      await client.invalidateQueries({ queryKey: ["my-content-boosts", user.id, id] });
      return;
    }
    const { error } = await db.from("movie_box_boosts").insert({
      owner_user_id: user.id, content_id: content.data.id, episode_id: episodeId ?? null, duration_days: duration,
      currency: "USD", amount, status: "pending_payment",
    });
    setSaving(false);
    if (error) { toast.error("La demande de Boost n'a pas pu être enregistrée. Vérifiez que la migration GENOS Ads est appliquée."); return; }
    toast.success("Demande de Boost enregistrée. Elle reste inactive jusqu'à la confirmation du paiement.");
    await client.invalidateQueries({ queryKey: ["my-content-boosts", user.id, id] });
  }

  return (
    <Shell reference>
      <section className="shell reference-content">
        <div className="mb-5"><Link to="/movie-box" className="text-xs text-zinc-400 hover:text-white">← Retour à Movie Box</Link></div>
        <PageHeading eyebrow="GENOS · BOOST" title="Mettez votre vidéo en avant." description="Le Boost permet de mettre en avant toutes vos vidéos publiées sur GENOS : films, dramas, animés, mangas vidéo, dessins animés, vidéos et Shorts." />
        {!loading && !user ? <div className="reference-empty"><p>Connectez-vous avec le compte qui a publié ce contenu.</p><Link to="/sign-in" className="reference-cta mt-4 inline-flex px-5 py-2.5 text-xs font-bold">Se connecter</Link></div> :
          content.isLoading || profile.isLoading ? <div className="h-32 animate-pulse rounded-2xl bg-white/[.04]" /> :
          content.isError ? <QueryError retry={() => void content.refetch()} /> :
          !content.data ? <div className="reference-empty">Cette publication n'est pas éligible au Boost. Seules vos vidéos publiées, avec un fichier vidéo et les droits confirmés, peuvent être sponsorisées.</div> : (
            <>
              <article className="soft-card mb-6 overflow-hidden rounded-2xl">
                {content.data.poster_path || content.data.image_url ? <img src={content.data.poster_path || content.data.image_url || ""} alt="" className="aspect-video w-full object-cover" /> : content.data.playback_url ? <video src={content.data.playback_url} className="aspect-video w-full object-cover" muted playsInline preload="metadata" /> : null}
                <div className="p-4"><p className="text-[10px] uppercase tracking-wider text-violet-300">Votre vidéo GENOS</p><h2 className="mt-1 text-lg font-semibold text-white">{content.data.title}</h2>{episodeId && <p className="mt-1 text-xs text-violet-200">{episode.data?.title || `Épisode ${episode.data?.number ?? ""}`}</p>}</div>
              </article>
              <div className="soft-card space-y-5 rounded-2xl p-5 sm:p-7">
                <div><h3 className="text-sm font-semibold text-white">Personnalisez votre Boost</h3><p className="mt-1 text-xs text-zinc-400">Choisissez librement la durée et le budget de votre campagne.</p></div>
                <div className="space-y-3 rounded-xl border border-white/10 p-4">
                  <div className="flex items-center justify-between gap-3"><label htmlFor="boost-duration" className="text-sm font-semibold text-white">Durée</label><strong className="text-lg text-violet-200">{duration} jours</strong></div>
                  <input id="boost-duration" type="range" min={2} max={38} step={1} value={duration} onChange={(event) => updateDuration(Number(event.target.value))} className="w-full accent-violet-500" />
                  <div className="flex items-center justify-between text-[11px] text-zinc-500"><span>Minimum : 2 jours</span><span>Maximum : 38 jours</span></div>
                </div>
                <div className="space-y-3 rounded-xl border border-white/10 p-4">
                  <div className="flex items-center justify-between gap-3"><label htmlFor="boost-budget" className="text-sm font-semibold text-white">Budget du Boost (USD)</label><strong className="text-lg text-violet-200">${amount.toFixed(2)}</strong></div>
                  <input id="boost-budget" type="number" min={minimumAmount} max={450} step="0.01" value={amount} onChange={(event) => updateAmount(Number(event.target.value))} className="genos-input w-full" />
                  <div className="flex items-center justify-between text-[11px] text-zinc-500"><span>Minimum : ${minimumAmount}</span><span>Maximum : 450 $</span></div>
                  {duration >= 7 && <p className="text-xs text-amber-200/90">À partir de 7 jours, un budget minimum de 10 $ est obligatoire.</p>}
                  <p className="text-[11px] text-zinc-500">Vous pouvez augmenter votre budget jusqu'à 450 $. Une augmentation ne retire ni ne réduit la durée choisie.</p>
                </div>
                <div className="rounded-xl border border-white/10 p-4"><div className="flex items-center justify-between"><span className="text-xs text-zinc-400">Budget total demandé</span><strong className="text-xl text-white">${amount.toFixed(2)} USD</strong></div><p className="mt-2 text-[11px] text-zinc-500">Durée : {duration} jours. {profile.data?.isOfficial ? "Accès de test GENOS Official : ce Boost sera activé gratuitement." : "Aucun paiement n'est débité à cette étape."}</p></div>
                <button type="button" disabled={saving || boosts.isLoading || Boolean(episodeId && (episode.isLoading || !episode.data))} onClick={() => void requestBoost()} className="purple-button flex h-11 w-full items-center justify-center gap-2 rounded-xl text-sm font-semibold disabled:opacity-60">{saving ? <LoaderCircle size={15} className="animate-spin" /> : <Rocket size={16} />}Demander le Boost</button>
                <p className="flex items-start gap-2 text-[11px] leading-5 text-amber-200/80"><ShieldCheck size={15} className="mt-0.5 shrink-0" />Le Boost ne sera pas affiché comme sponsorisé avant la validation du paiement par le serveur. Le prestataire et son webhook restent à connecter.</p>
              </div>
              <section className="reference-section"><div className="reference-section-heading"><h2><Clock />Historique des Boosts</h2></div>{boosts.isLoading ? <div className="h-16 animate-pulse rounded-xl bg-white/[.04]" /> : boosts.isError ? <QueryError retry={() => void boosts.refetch()} /> : boosts.data?.length ? <div className="space-y-2">{boosts.data.map(b => <div key={b.id} className="soft-card flex items-center justify-between gap-3 rounded-xl p-4"><span className="text-xs text-zinc-300">{b.duration_days} jours · {Number(b.amount).toFixed(2)} {b.currency}</span><span className="text-[10px] font-semibold text-amber-200">{b.status === "active" ? "Actif" : "En attente de paiement"}</span></div>)}</div> : <p className="text-xs text-zinc-500">Aucune demande pour cette publication.</p>}</section>
            </>
          )}
      </section>
    </Shell>
  );
}

import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, CheckCircle2, Clock3, Crown, LockKeyhole, RefreshCw, Users } from "lucide-react";
import { Shell, seo } from "@/components/genos/ui";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";

type ClubStatus = {
  hasProfile: boolean;
  eligible: boolean;
  followers: number;
  requiredFollowers: number;
  club: null | { id: number; title: string; description: string; status: "pending_payment" | "active" | "expired" | "suspended"; activatedAt: string | null; periodEnd: string | null };
  pendingPayment: null | { id: string; kind: "creation" | "renewal"; amountUsd: number; status: "pending" };
};

export const Route = createFileRoute("/club")({
  head: () => seo("Mon Club — GENOS", "Créez et gérez votre Club de créateur GENOS."),
  component: CreatorClub,
});

function CreatorClub() {
  const { user, loading } = useAuth();
  const client = useQueryClient();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const status = useQuery({
    queryKey: ["my-creator-club", user?.id],
    enabled: Boolean(user),
    queryFn: async () => {
      const { data, error } = await (supabase as import("@supabase/supabase-js").SupabaseClient).rpc("get_my_club_status");
      if (error) throw error;
      return data as unknown as ClubStatus;
    },
  });
  const create = useMutation({
    mutationFn: async () => {
      const { data, error } = await (supabase as import("@supabase/supabase-js").SupabaseClient).rpc("request_club_activation", { p_title: title, p_description: description });
      if (error) throw error;
      const result = data as { clubId?: string };
      if (!result?.clubId) throw new Error("Identifiant du Club manquant.");
      const payment = await supabase.functions.invoke("genos-product-checkout", { body: { productType: "club_creation", clubId: result.clubId } });
      if (payment.error || !payment.data?.checkoutUrl) throw new Error(payment.data?.error || payment.error?.message || "Paiement ViaziPay indisponible.");
      window.location.assign(payment.data.checkoutUrl);
      return result;
    },
    onSuccess: () => { void client.invalidateQueries({ queryKey: ["my-creator-club"] }); },
  });
  const renew = useMutation({
    mutationFn: async () => {
      const { data, error } = await (supabase as import("@supabase/supabase-js").SupabaseClient).rpc("request_club_renewal");
      if (error) throw error;
      const result = data as { clubId?: string };
      if (!result?.clubId) throw new Error("Identifiant du Club manquant.");
      const payment = await supabase.functions.invoke("genos-product-checkout", { body: { productType: "club_renewal", clubId: result.clubId } });
      if (payment.error || !payment.data?.checkoutUrl) throw new Error(payment.data?.error || payment.error?.message || "Paiement ViaziPay indisponible.");
      window.location.assign(payment.data.checkoutUrl);
      return result;
    },
    onSuccess: () => { void client.invalidateQueries({ queryKey: ["my-creator-club"] }); },
  });
  const data = status.data;
  const errorMessage = (error: unknown) => error instanceof Error ? error.message : "Une erreur est survenue. Réessayez.";

  return (
    <Shell reference>
      <main className="shell reference-content max-w-3xl">
        <Link to="/profile" className="mb-5 inline-flex items-center gap-2 text-sm text-zinc-400 hover:text-white"><ArrowLeft size={16} />Retour au profil</Link>
        <header className="mb-6 rounded-2xl border border-amber-400/20 bg-gradient-to-br from-[#4a3100] to-[#09090e] p-6">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-amber-500/20 text-amber-300"><Crown size={25} /></div>
          <p className="text-xs font-bold uppercase tracking-[.2em] text-amber-300">Espace créateur</p>
          <h1 className="mt-2 text-3xl font-black text-white">Votre Club GENOS</h1>
          <p className="mt-2 max-w-xl text-sm leading-6 text-zinc-300">Rassemblez votre communauté autour de vos publications, sondages et actualités. Le Club reste distinct des abonnements payants de vos fans.</p>
        </header>

        {loading || status.isLoading ? <div className="animate-pulse rounded-xl bg-white/[.05] p-8" /> : !user ? (
          <div className="reference-empty"><p>Connectez-vous pour créer ou gérer votre Club.</p><Link to="/sign-in" className="reference-cta mt-4 inline-flex px-5 py-2.5">Se connecter</Link></div>
        ) : status.isError ? (
          <div className="reference-empty"><p>Impossible de charger votre espace Club.</p><button className="reference-cta mt-4 px-5 py-2" onClick={() => void status.refetch()}>Réessayer</button></div>
        ) : !data?.hasProfile ? (
          <div className="reference-empty"><p>Configurez d’abord votre profil de créateur.</p><Link to="/onboarding" className="reference-cta mt-4 inline-flex px-5 py-2.5">Créer mon profil</Link></div>
        ) : data.club ? (
          <section className="rounded-2xl border border-white/10 bg-white/[.03] p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div><p className="text-xs text-zinc-400">Votre Club</p><h2 className="mt-1 text-2xl font-bold text-white">{data.club.title}</h2></div>
              <span className={"rounded-full px-3 py-1 text-xs font-bold " + (data.club.status === "active" ? "bg-emerald-500/15 text-emerald-300" : "bg-amber-500/15 text-amber-300")}>{data.club.status === "active" ? "Actif" : data.club.status === "pending_payment" ? "Paiement en attente" : data.club.status === "expired" ? "Expiré" : "Suspendu"}</span>
            </div>
            <p className="mt-3 text-sm text-zinc-300">{data.club.description || "Votre espace communautaire GENOS."}</p>
            {data.club.periodEnd && <p className="mt-3 text-xs text-zinc-400">Fin de période : {new Date(data.club.periodEnd).toLocaleDateString("fr-FR")}</p>}
            {data.pendingPayment && <div className="mt-5 rounded-xl border border-amber-400/20 bg-amber-400/5 p-4 text-sm text-amber-100"><Clock3 className="mb-2" />Demande de paiement {data.pendingPayment.kind === "creation" ? "de création" : "de renouvellement"} en attente : {data.pendingPayment.amountUsd.toFixed(2)} USD. Le Club ne sera activé qu'après confirmation sécurisée du paiement.</div>}
            {data.club.status === "active" || data.club.status === "expired" ? <button disabled={renew.isPending || Boolean(data.pendingPayment)} onClick={() => renew.mutate()} className="reference-cta mt-5 inline-flex items-center gap-2 px-5 py-3 disabled:opacity-50"><RefreshCw size={16} />Demander le renouvellement — 3 $ / 2 mois</button> : null}
            {renew.isError && <p role="alert" className="mt-3 text-sm text-red-300">{errorMessage(renew.error)}</p>}
          </section>
        ) : (
          <section className="rounded-2xl border border-white/10 bg-white/[.03] p-5">
            <div className="mb-5 flex items-center justify-between gap-4"><h2 className="text-xl font-bold text-white">Conditions d’activation</h2><span className="text-xs text-zinc-400">Votre progression</span></div>
            <div className="mb-5 rounded-xl bg-black/30 p-4">
              <div className="mb-2 flex items-center justify-between text-sm"><span className="flex items-center gap-2 text-zinc-200"><Users size={16} />Abonnés</span><strong className="text-white">{data.followers.toLocaleString("fr-FR")} / 1 000</strong></div>
              <div className="h-2 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full bg-amber-500" style={{ width: Math.min(100, data.followers / 10) + "%" }} /></div>
              <p className="mt-2 text-xs text-zinc-400">{data.eligible ? "Vous remplissez la condition d’abonnés." : "Il vous manque " + (1000 - data.followers).toLocaleString("fr-FR") + " abonnés."}</p>
            </div>
            <div className="mb-5 grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-white/10 p-4"><p className="text-xs text-zinc-400">Création du Club</p><p className="mt-1 text-2xl font-black text-white">5 $</p><p className="mt-1 text-xs text-zinc-400">Paiement unique</p></div>
              <div className="rounded-xl border border-white/10 p-4"><p className="text-xs text-zinc-400">Renouvellement</p><p className="mt-1 text-2xl font-black text-white">3 $</p><p className="mt-1 text-xs text-zinc-400">Tous les deux mois</p></div>
            </div>
            {data.eligible ? (
              <form onSubmit={(event) => { event.preventDefault(); create.mutate(); }} className="space-y-3">
                <label className="block text-sm font-medium text-zinc-200">Nom du Club<input value={title} onChange={(event) => setTitle(event.target.value)} maxLength={80} minLength={3} required placeholder="Ex. La communauté de..." className="mt-2 w-full rounded-xl border border-white/10 bg-black/30 px-4 py-3 text-white outline-none focus:border-amber-400" /></label>
                <label className="block text-sm font-medium text-zinc-200">Présentation<textarea value={description} onChange={(event) => setDescription(event.target.value)} maxLength={500} rows={3} placeholder="Présentez votre Club..." className="mt-2 w-full rounded-xl border border-white/10 bg-black/30 px-4 py-3 text-white outline-none focus:border-amber-400" /></label>
                <button type="submit" disabled={create.isPending || title.trim().length < 3} className="reference-cta inline-flex items-center gap-2 px-5 py-3 disabled:opacity-50"><LockKeyhole size={16} />Continuer — 5 $</button>
              </form>
            ) : <div className="rounded-xl border border-white/10 bg-black/20 p-4 text-sm text-zinc-300">Vous pourrez créer votre Club dès que vous aurez atteint 1 000 abonnés.</div>}
            {create.isError && <p role="alert" className="mt-3 text-sm text-red-300">{errorMessage(create.error)}</p>}
            {create.isSuccess && <p className="mt-3 flex items-center gap-2 text-sm text-emerald-300"><CheckCircle2 size={16} />Demande enregistrée. L’activation attend la confirmation du paiement.</p>}
            <p className="mt-4 text-xs leading-5 text-zinc-500">Vous serez redirigé vers ViaziPay. Le Club ne sera activé qu’après confirmation sécurisée du paiement. </p>
          </section>
        )}
      </main>
    </Shell>
  );
}

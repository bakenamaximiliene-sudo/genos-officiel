import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import type { ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BadgeCheck, Eye, HeartHandshake, ShieldCheck, Users, Wallet, Clock3, AlertTriangle } from "lucide-react";
import { Shell, PageHeading, seo } from "@/components/genos/ui";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";

type MonetizationStatus = {
  eligible: boolean;
  reasons: string[];
  followers: number;
  qualifiedViews: number;
  engagedUsers: number;
  engagementRate: number;
  recentFollowersRatio: number;
  premiumActive: boolean;
  accountAgeMet: boolean;
  status: "not_applied" | "pending_review" | "active" | "suspended";
  appliedAt?: string | null;
  activatedAt?: string | null;
  reviewReason?: string | null;
};

export const Route = createFileRoute("/genos-pro")({
  head: () => seo("GENOS Pro — Monétisation", "Conditions et activation de la monétisation des créateurs GENOS."),
  component: GenosProPage,
});

function GenosProPage() {
  const { user, loading } = useAuth();
  const queryClient = useQueryClient();
  const [showCommissionTerms, setShowCommissionTerms] = useState(false);
  const status = useQuery({
    queryKey: ["genos-pro-status", user?.id],
    enabled: Boolean(user),
    queryFn: async () => {
      const { data, error } = await (supabase as import("@supabase/supabase-js").SupabaseClient).rpc("get_creator_monetization_status");
      if (error) throw error;
      return data as MonetizationStatus;
    },
  });
  const activate = useMutation({
    mutationFn: async () => {
      const { error: termsError } = await (supabase as import("@supabase/supabase-js").SupabaseClient).rpc("accept_creator_monetization_terms");
      if (termsError) throw termsError;
      const { data, error } = await (supabase as import("@supabase/supabase-js").SupabaseClient).rpc("activate_genos_pro");
      if (error) throw error;
      return data as { success: boolean; status: string; message: string; details?: string[] };
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["genos-pro-status", user?.id] });
    },
  });
  const data = status.data;
  const number = (value: number | undefined) => (value ?? 0).toLocaleString("fr-FR");
  const active = data?.status === "active";
  const pending = data?.status === "pending_review";

  return (
    <Shell reference>
      <section className="shell reference-content max-w-4xl">
        <PageHeading eyebrow="Programme créateur" title="GENOS Pro" description="Un programme de monétisation réservé aux créateurs qui construisent une audience authentique et une communauté réellement active." />
        {!user && !loading ? (
          <div className="reference-empty">Connectez-vous pour consulter votre éligibilité GENOS Pro.</div>
        ) : loading || status.isLoading ? (
          <div className="h-64 animate-pulse rounded-2xl bg-white/[.04]" />
        ) : status.isError ? (
          <div className="reference-empty" role="alert">Impossible de charger votre éligibilité. <button className="text-amber-300 underline" onClick={() => void status.refetch()}>Réessayer</button></div>
        ) : data ? (
          <>
            <div className="mb-5 rounded-2xl border border-amber-400/25 bg-gradient-to-br from-amber-950/60 to-[#111018] p-5 sm:p-7">
              <div className="flex items-center gap-3"><div className="grid h-12 w-12 place-items-center rounded-xl bg-amber-400/15 text-amber-200"><Wallet size={24} /></div><div><h2 className="text-xl font-bold text-white">Votre espace GENOS Pro</h2><p className="text-sm text-zinc-400">Éligibilité, contrôle anti-fraude et activation</p></div></div>
              <div className="mt-5 flex flex-wrap items-center gap-2">
                <span className={`rounded-full px-3 py-1 text-xs font-bold ${active ? "bg-emerald-400/15 text-emerald-300" : pending ? "bg-amber-400/15 text-amber-200" : "bg-white/10 text-zinc-300"}`}>{active ? "GENOS Pro activé" : pending ? "Vérification en cours" : data.status === "suspended" ? "Accès suspendu" : "Non activé"}</span>
                {data.premiumActive && <span className="rounded-full bg-amber-400/15 px-3 py-1 text-xs text-amber-200">Premium actif</span>}
              </div>
              {active ? <p className="mt-4 text-sm text-zinc-300">Votre accès au programme GENOS Pro est activé. Les revenus ne sont comptabilisés que sur les vues et interactions admissibles et les recettes effectivement générées.</p> : pending ? <p className="mt-4 text-sm text-amber-100">Votre compte a été transmis à une vérification anti-fraude manuelle. L'activation sera confirmée après contrôle.</p> : <p className="mt-4 text-sm text-zinc-300">Remplissez les critères ci-dessous pour demander l'activation.</p>}
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <Metric icon={<Users />} label="Abonnés authentiques" value={number(data.followers)} target="5 000 minimum" ok={data.followers >= 5000} />
              <Metric icon={<Eye />} label="Vues cumulées admissibles" value={number(data.qualifiedViews)} target="15 000 minimum" ok={data.qualifiedViews >= 15000} />
              <Metric icon={<HeartHandshake />} label="Personnes engagées (30 jours)" value={number(data.engagedUsers)} target="100 minimum" ok={data.engagedUsers >= 100} />
              <Metric icon={<BadgeCheck />} label="Taux d'engagement" value={`${number(data.engagementRate)} %`} target="3 % minimum" ok={data.engagementRate >= 3} />
              <Metric icon={<Clock3 />} label="Ancienneté du compte" value={data.accountAgeMet ? "2 mois ou plus" : "Moins de 2 mois"} target="2 mois minimum" ok={data.accountAgeMet} />
              <Metric icon={<ShieldCheck />} label="Abonnement Premium" value={data.premiumActive ? "Actif" : "Inactif"} target="Hebdomadaire ou mensuel" ok={data.premiumActive} />
            </div>

            <div className="mt-6 rounded-2xl border border-white/10 bg-white/[.025] p-5">
              <h2 className="font-bold text-white">Critères et protection contre la fraude</h2>
              <ul className="mt-3 space-y-2 text-sm text-zinc-300">
                <li>• Les abonnés et vues artificiels ne sont pas comptabilisés.</li>
                <li>• Les interactions répétitives, automatisées ou coordonnées sont écartées.</li>
                <li>• Les engagements sont calculés à partir des comptes uniques ayant réellement regardé, aimé, commenté, partagé ou enregistré un contenu.</li>
                <li>• Une proportion anormalement élevée de comptes récemment créés déclenche un contrôle manuel.</li>
                <li>• Les vues qualifiées sont distinctes des simples impressions et ne garantissent pas un paiement à elles seules.</li>
              </ul>
              <p className="mt-3 text-xs text-zinc-500">Engagement communautaire : au moins 100 personnes distinctes et 3 % des abonnés actifs sur les 30 derniers jours.</p>
              {data.recentFollowersRatio > 20 && <p className="mt-3 flex items-center gap-2 text-sm text-amber-200"><AlertTriangle size={16} />{number(data.recentFollowersRatio)} % des abonnés ont rejoint le réseau au cours des 7 derniers jours : contrôle manuel requis.</p>}
            </div>

            {showCommissionTerms && !active && !pending && (
              <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 p-4">
                <section role="dialog" aria-modal="true" aria-labelledby="commission-title" className="w-full max-w-lg rounded-2xl border border-amber-400/40 bg-[#111018] p-6 shadow-2xl">
                  <h2 id="commission-title" className="text-xl font-extrabold text-white">Commission de GENOS</h2>
                  <p className="mt-3 text-sm leading-6 text-zinc-300">En activant la monétisation, vous acceptez que GENOS prélève une commission de <strong className="text-amber-200">15 %</strong> sur vos revenus au moment du transfert de paiement. Vous recevez les <strong className="text-white">85 % restants</strong>.</p>
                  <div className="mt-4 rounded-xl bg-white/[.04] p-4 text-sm text-zinc-300"><div className="flex justify-between"><span>Revenus générés</span><strong>10 000 FCFA</strong></div><div className="mt-2 flex justify-between"><span>Commission GENOS (15 %)</span><strong>1 500 FCFA</strong></div><div className="mt-2 flex justify-between border-t border-white/10 pt-2 text-white"><span>Votre montant net (85 %)</span><strong>8 500 FCFA</strong></div></div>
                  <p className="mt-3 text-xs text-zinc-500">Votre tableau de bord affichera les montants nets. La commission ne sera pas retirée une deuxième fois.</p>
                  <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end"><button type="button" onClick={() => setShowCommissionTerms(false)} className="rounded-xl border border-white/15 px-4 py-3 text-sm font-semibold text-zinc-300">Annuler</button><button type="button" disabled={activate.isPending} onClick={() => { setShowCommissionTerms(false); activate.mutate(); }} className="rounded-xl bg-amber-600 px-4 py-3 text-sm font-bold text-white hover:bg-amber-500 disabled:opacity-50">{activate.isPending ? "Activation…" : "J’accepte et je continue"}</button></div>
                </section>
              </div>
            )}
            {!active && !pending && (
              <div className="mt-6">
                {data.reasons?.length > 0 && <div className="mb-4 rounded-xl border border-white/10 bg-white/[.025] p-4"><h3 className="font-semibold text-white">Critères restant à remplir</h3><ul className="mt-2 space-y-2 text-sm text-zinc-400">{data.reasons.map((reason) => <li key={reason}>• {reason}</li>)}</ul></div>}
                <button type="button" disabled={activate.isPending || !data.eligible || data.status === "suspended"} onClick={() => setShowCommissionTerms(true)} className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-amber-600 px-5 py-3 text-sm font-bold text-white transition hover:bg-amber-500 disabled:cursor-not-allowed disabled:opacity-40 sm:w-auto">
                  <Wallet size={17} />{activate.isPending ? "Vérification…" : "Activer GENOS Pro"}
                </button>
                {activate.isError && <p className="mt-3 text-sm text-red-300">L'activation n'a pas abouti. Réessayez plus tard.</p>}
                {activate.data && <p className="mt-3 text-sm text-zinc-300">{activate.data.message}</p>}
              </div>
            )}
          </>
        ) : null}
      </section>
    </Shell>
  );
}

function Metric({ icon, label, value, target, ok }: { icon: ReactNode; label: string; value: string; target: string; ok: boolean }) {
  return <div className="rounded-xl border border-white/10 bg-white/[.025] p-4">
    <div className="flex items-center gap-2 text-zinc-400">{icon}<span className="text-xs">{label}</span></div>
    <div className="mt-2 text-2xl font-bold text-white">{value}</div>
    <div className={`mt-1 text-xs ${ok ? "text-emerald-300" : "text-zinc-500"}`}>{ok ? "Critère atteint" : target}</div>
  </div>;
}

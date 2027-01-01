import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Wallet, TrendingUp, Clock3, CheckCircle2, Info } from "lucide-react";
import { Shell, PageHeading, seo } from "@/components/genos/ui";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";

type Earnings = { currency:string; grossAmount:number; commissionAmount:number; netAmount:number; commissionRate:number; availableNet:number; processingNet:number; paidNet:number };

export const Route = createFileRoute("/creator-dashboard")({
  head: () => seo("Tableau de bord créateur — GENOS", "Suivez vos revenus nets et vos paiements GENOS."),
  component: CreatorDashboard,
});

function CreatorDashboard() {
  const { user, loading } = useAuth();
  const earnings = useQuery({
    queryKey: ["creator-net-earnings", user?.id],
    enabled: Boolean(user),
    queryFn: async () => {
      const { data, error } = await (supabase as import("@supabase/supabase-js").SupabaseClient).rpc("get_creator_earnings_summary");
      if (error) throw error;
      return data as Earnings;
    },
    refetchInterval: 60000,
  });
  const money = (value:number,currency:string) => new Intl.NumberFormat("fr-FR",{style:"currency",currency,maximumFractionDigits:2}).format(Number(value||0));
  return <Shell reference><section className="shell reference-content max-w-4xl">
    <Link to="/profile" className="mb-5 inline-flex items-center gap-2 text-sm text-amber-300"><ArrowLeft size={16}/>Retour au profil</Link>
    <PageHeading eyebrow="Espace créateur" title="Tableau de bord" description="Vos revenus affichés après déduction automatique de la commission GENOS."/>
    {!user && !loading ? <div className="reference-empty">Connectez-vous pour accéder à votre tableau de bord créateur.</div>
    : loading || earnings.isLoading ? <div className="h-48 animate-pulse rounded-2xl bg-white/[.04]"/>
    : earnings.isError ? <div className="reference-empty" role="alert">Impossible de charger vos revenus. <button className="text-amber-300 underline" onClick={()=>void earnings.refetch()}>Réessayer</button></div>
    : earnings.data ? <>
      <div className="rounded-2xl border border-amber-400/30 bg-gradient-to-br from-amber-950/50 to-[#111018] p-5 sm:p-7">
        <div className="flex items-center gap-2 text-sm text-amber-200"><Wallet size={18}/>Solde net total</div>
        <p className="mt-3 text-3xl font-black text-white sm:text-4xl">{money(earnings.data.netAmount,earnings.data.currency)}</p>
        <p className="mt-2 text-xs text-zinc-400">Montant après déduction des 15 % de commission GENOS.</p>
      </div>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <Amount icon={<TrendingUp/>} label="Disponible (net)" value={money(earnings.data.availableNet,earnings.data.currency)}/>
        <Amount icon={<Clock3/>} label="En cours de transfert (net)" value={money(earnings.data.processingNet,earnings.data.currency)}/>
        <Amount icon={<CheckCircle2/>} label="Déjà transféré (net)" value={money(earnings.data.paidNet,earnings.data.currency)}/>
        <Amount icon={<Wallet/>} label="Commission GENOS (15 %)" value={money(earnings.data.commissionAmount,earnings.data.currency)}/>
      </div>
      <div className="mt-5 rounded-xl border border-white/10 bg-white/[.025] p-4">
        <div className="flex items-start gap-2 text-sm text-zinc-300"><Info size={17} className="mt-0.5 shrink-0 text-amber-300"/>Le montant principal affiché est toujours votre montant net. La commission est calculée une seule fois sur chaque recette enregistrée. Les revenus apparaissent lorsqu'une source de paiement validée les transmet à GENOS.</div>
        <p className="mt-3 text-xs text-zinc-500">Montant brut généré : {money(earnings.data.grossAmount,earnings.data.currency)} · Commission : {earnings.data.commissionRate} %</p>
      </div>
    </> : null}
  </section></Shell>;
}
function Amount({icon,label,value}:{icon:React.ReactNode;label:string;value:string}) {
 return <div className="rounded-xl border border-white/10 bg-white/[.025] p-4"><div className="flex items-center gap-2 text-xs text-zinc-400">{icon}{label}</div><p className="mt-2 text-xl font-bold text-white">{value}</p></div>;
}

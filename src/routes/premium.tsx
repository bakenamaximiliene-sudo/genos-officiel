import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, BadgeCheck, Check, Crown, Film, Infinity, LockKeyhole, Sparkles, WandSparkles } from "lucide-react";
import { Shell, seo } from "@/components/genos/ui";
import { useAuth } from "@/hooks/use-auth";
import { useQuery } from "@tanstack/react-query";
import { myProfileQuery } from "@/lib/genos-api";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { translateText, useLanguage } from "@/lib/language";

export const Route = createFileRoute("/premium")({
  head: () => seo("GENOS Premium — Créez sans limites", "Découvrez les abonnements GENOS Premium."),
  component: PremiumPage,
});

const plans = [
  {
    id: "africa-14d",
    name: tr("Premium Afrique"),
    price: "3 $",
    period: tr("pour 14 jours"),
    description: tr("L'offre pensée pour les créateurs en Afrique."),
    featured: true,
    benefits: [
      tr("Jusqu'à 5 épisodes IA par semaine"),
      tr("Jusqu'à 10 épisodes sur 14 jours"),
      tr("Badge noir « Créateur vérifié » pendant l'abonnement"),
      tr("Accès au programme de monétisation, sous réserve des critères"),
    ],
  },
  {
    id: "weekly",
    name: tr("Premium Hebdomadaire"),
    price: "10 $",
    period: tr("par semaine"),
    description: tr("Pour accélérer vos créations au quotidien."),
    featured: false,
    benefits: [
      tr("Jusqu'à 30 épisodes créés par jour"),
      tr("Accès aux outils de création Premium"),
      tr("Conservation de vos contenus après expiration"),
      tr("Accès au programme de monétisation, sous réserve des critères"),
    ],
  },
  {
    id: "monthly",
    name: tr("Premium Mensuel"),
    price: "15 $",
    period: tr("par mois"),
    description: tr("L'expérience complète pour développer votre univers."),
    featured: false,
    benefits: [
      tr("Création en fair use"),
      tr("Dessins animés jusqu'à 1 h 25"),
      tr("Dramas, chapitres manga illimités et saisons complètes"),
      tr("Continuité des personnages entre les épisodes"),
      tr("Streaming sans publicité et contenus exclusifs"),
      tr("Téléchargement jusqu'à 20 saisons"),
      tr("Conservation de vos contenus après expiration"),
    ],
  },
];

function PremiumPage() {
  const [buying, setBuying] = useState<string | null>(null);
  const { user, loading } = useAuth();
  const { language } = useLanguage();
  const tr = (value: string) => translateText(language, value);
  const profile = useQuery(myProfileQuery(user?.id ?? null));
  const officialTestAccess = profile.data?.isOfficial === true;
  async function buyPremium(planId: string) {
    if (!user) { toast.error(tr("Connectez-vous pour souscrire à Premium.")); return; }
    setBuying(planId);
    try {
      const { data, error } = await (supabase as any).functions.invoke("genos-premium-checkout", { body: { plan: planId } });
      if (error) throw new Error(error.message || "Impossible de démarrer le paiement.");
      if (data?.error) throw new Error(data.error);
      if (typeof data?.checkoutUrl !== "string") throw new Error("Lien de paiement ViaziPay manquant.");
      window.location.assign(data.checkoutUrl);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : tr("Le paiement Premium n'a pas pu démarrer."));
      setBuying(null);
    }
  }

  return (
    <Shell reference>
      <main className="shell reference-content mx-auto max-w-6xl pb-16">
        <div className="mb-7 flex items-center justify-between gap-3">
          <Link to="/profile" className="inline-flex items-center gap-2 text-sm text-zinc-400 transition hover:text-white"><ArrowLeft size={16} />Retour au profil</Link>
          <span className="inline-flex items-center gap-2 rounded-full border border-violet-400/20 bg-violet-500/10 px-3 py-1.5 text-xs font-semibold text-violet-200"><Crown size={14} />GENOS Premium</span>
        </div>

        <section className="relative overflow-hidden rounded-3xl border border-violet-400/20 bg-[#100d1b] px-5 py-10 text-center sm:px-10 sm:py-14">
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(139,92,246,.22),transparent_60%)]" />
          <div className="relative mx-auto max-w-2xl">
            <div className="mx-auto mb-5 grid h-14 w-14 place-items-center rounded-2xl border border-violet-300/20 bg-violet-400/10 text-violet-200"><Sparkles size={27} /></div>
            <p className="text-xs font-bold uppercase tracking-[.24em] text-violet-300">Passez au niveau supérieur</p>
            <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-white sm:text-5xl">Vos histoires. Votre univers. <span className="text-violet-300">Sans compromis.</span></h1>
            <p className="mx-auto mt-4 max-w-xl text-sm leading-6 text-zinc-300 sm:text-base">Créez davantage, développez votre audience et préparez votre accès à la monétisation avec GENOS Premium.</p>
            <div className="mt-6 flex flex-wrap justify-center gap-3 text-xs text-zinc-300">
              <span className="inline-flex items-center gap-2 rounded-full bg-white/[.06] px-3 py-2"><WandSparkles size={14} />Création IA</span>
              <span className="inline-flex items-center gap-2 rounded-full bg-white/[.06] px-3 py-2"><Film size={14} />Séries et épisodes</span>
              <span className="inline-flex items-center gap-2 rounded-full bg-white/[.06] px-3 py-2"><BadgeCheck size={14} />Statut créateur</span>
            </div>
          </div>
        </section>

        {officialTestAccess && <section className="mt-6 rounded-2xl border border-violet-400/30 bg-violet-500/10 p-5 text-center"><p className="font-semibold text-violet-100">Accès de test GENOS Official activé</p><p className="mt-1 text-sm text-violet-200/80">Les outils Premium sont mis à disposition gratuitement pour tester la plateforme avec le compte officiel.</p></section>}

        <section className="mt-10">
          <div className="mb-5 text-center">
            <h2 className="text-2xl font-bold text-white">Choisissez votre formule</h2>
            <p className="mt-2 text-sm text-zinc-400">Des offres adaptées à votre rythme de création.</p>
          </div>
          <div className="grid gap-4 lg:grid-cols-3">
            {plans.map((plan) => (
              <article key={plan.id} className={`relative flex flex-col rounded-2xl border p-5 sm:p-6 ${plan.featured ? "border-violet-400/60 bg-gradient-to-b from-violet-500/15 to-[#11111a] shadow-[0_0_35px_rgba(139,92,246,.10)]" : "border-white/10 bg-[#111118]"}`}>
                {plan.featured && <span className="absolute -top-3 left-5 rounded-full bg-violet-500 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-white">Offre Afrique</span>}
                <div className="mt-2">
                  <h3 className="text-lg font-bold text-white">{plan.name}</h3>
                  <p className="mt-1 min-h-10 text-xs leading-5 text-zinc-400">{plan.description}</p>
                  <div className="mt-5 flex flex-wrap items-baseline gap-x-2 gap-y-1">
                    <span className="text-4xl font-extrabold tracking-tight text-white">{plan.price}</span>
                    <span className="text-xs text-zinc-400">{plan.period}</span>
                  </div>
                </div>
                <div className="my-5 h-px bg-white/10" />
                <ul className="flex-1 space-y-3">
                  {plan.benefits.map((benefit) => <li key={benefit} className="flex items-start gap-2.5 text-sm leading-5 text-zinc-300"><Check size={16} className="mt-0.5 shrink-0 text-violet-300" />{benefit}</li>)}
                </ul>
                {officialTestAccess ? <div className="mt-7 flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-violet-400/30 bg-violet-500/10 px-4 text-sm font-semibold text-violet-100"><Check size={16} />Accès test gratuit activé</div> : <button type="button" disabled={buying !== null || !user || loading} onClick={() => void buyPremium(plan.id)} className="mt-7 flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-violet-600 px-4 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50">{buying === plan.id ? tr("Préparation du paiement…") : tr("Payer avec ViaziPay")}</button>}
              </article>
            ))}
          </div>
          <p className="mx-auto mt-4 max-w-3xl text-center text-xs leading-5 text-zinc-500">Le paiement est effectué sur la page sécurisée ViaziPay. Les avantages Premium sont activés uniquement après confirmation serveur du paiement.</p>
        </section>

        <section className="mt-10 grid gap-4 md:grid-cols-2">
          <div className="rounded-2xl border border-white/10 bg-[#111118] p-5">
            <div className="mb-3 flex items-center gap-2 text-violet-200"><BadgeCheck size={18} /><h2 className="font-semibold text-white">Monétisation des créateurs</h2></div>
            <p className="text-sm leading-6 text-zinc-400">Un abonnement Premium actif ouvre l'accès au programme de monétisation. Les seuils d'éligibilité restent obligatoires : l'abonnement ne garantit pas de revenus.</p>
          </div>
          <div className="rounded-2xl border border-white/10 bg-[#111118] p-5">
            <div className="mb-3 flex items-center gap-2 text-violet-200"><Infinity size={18} /><h2 className="font-semibold text-white">Vos créations restent à vous</h2></div>
            <p className="text-sm leading-6 text-zinc-400">À l'expiration, votre compte revient aux limites du forfait gratuit. Vos créations et publications ne sont pas supprimées.</p>
          </div>
        </section>

        <section className="mt-8 rounded-2xl border border-white/10 bg-white/[.025] p-5">
          <h2 className="font-semibold text-white">À propos des badges</h2>
          <p className="mt-2 text-sm leading-6 text-zinc-400">Le badge noir « Créateur vérifié » est un avantage Premium lorsqu'il est inclus dans la formule. Le badge bleu reste exclusivement réservé aux comptes officiels GENOS et ne peut pas être acheté avec un abonnement.</p>
        </section>

        {!loading && !user && <p className="mt-6 text-center text-sm text-zinc-400">Connectez-vous pour retrouver votre espace créateur. <Link to="/sign-in" className="font-semibold text-violet-300 hover:text-violet-200">Se connecter</Link></p>}
      </main>
    </Shell>
  );
}

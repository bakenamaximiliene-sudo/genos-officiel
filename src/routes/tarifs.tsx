import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, Crown, Users, Check, Info } from "lucide-react";
import { Shell, seo } from "@/components/genos/ui";

export const Route = createFileRoute("/tarifs")({
  head: () => seo("Tarifs GENOS", "Consultez les tarifs des abonnements et services GENOS."),
  component: TariffsPage,
});

const premiumPlans = [
  { name: "Premium Afrique", price: "3 $", period: "14 jours", detail: "Jusqu'à 5 épisodes IA par semaine, maximum 10 épisodes sur la période et badge noir Créateur vérifié." },
  { name: "Premium Hebdomadaire", price: "4 $", period: "7 jours", detail: "Jusqu'à 30 épisodes créés par jour et accès aux outils Premium." },
  { name: "Premium Mensuel", price: "15 $", period: "par mois", detail: "Création en fair use, séries complètes, continuité des personnages, streaming sans publicité et téléchargements jusqu'à 20 saisons." },
];

function TariffsPage() {
  return (
    <Shell reference>
      <main className="shell reference-content mx-auto max-w-4xl pb-16">
        <div className="mb-6"><Link to="/profile" className="inline-flex items-center gap-2 text-sm text-zinc-400 hover:text-white"><ArrowLeft size={16} />Retour au profil</Link></div>
        <header className="mb-8">
          <p className="text-xs font-bold uppercase tracking-[.2em] text-violet-300">GENOS · TARIFS</p>
          <h1 className="mt-2 text-3xl font-black text-white">Tous les tarifs</h1>
          <p className="mt-2 text-sm text-zinc-400">Retrouvez les prix des abonnements et des services communautaires GENOS.</p>
        </header>

        <section className="mb-8">
          <div className="mb-4 flex items-center gap-2"><Crown className="text-violet-300" size={19} /><h2 className="text-xl font-bold text-white">Abonnements Premium</h2></div>
          <div className="grid gap-3 md:grid-cols-3">
            {premiumPlans.map((plan) => <article key={plan.name} className="rounded-2xl border border-white/10 bg-[#111118] p-5">
              <h3 className="text-sm font-bold text-white">{plan.name}</h3>
              <p className="mt-4 text-3xl font-black text-white">{plan.price}</p>
              <p className="mt-1 text-xs text-violet-300">{plan.period}</p>
              <div className="my-4 h-px bg-white/10" />
              <p className="text-xs leading-5 text-zinc-400">{plan.detail}</p>
              <Link to="/premium" className="mt-5 inline-flex items-center gap-2 text-xs font-bold text-violet-300">Voir l'offre <Check size={14} /></Link>
            </article>)}
          </div>
        </section>

        <section className="rounded-2xl border border-white/10 bg-[#111118] p-5 sm:p-6">
          <div className="mb-4 flex items-center gap-2"><Users className="text-violet-300" size={19} /><h2 className="text-xl font-bold text-white">Clubs de créateurs</h2></div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-white/10 bg-black/20 p-4"><p className="text-xs text-zinc-400">Création du Club</p><p className="mt-1 text-2xl font-black text-white">3 $</p><p className="mt-1 text-xs text-zinc-500">Paiement unique</p></div>
            <div className="rounded-xl border border-white/10 bg-black/20 p-4"><p className="text-xs text-zinc-400">Renouvellement du Club</p><p className="mt-1 text-2xl font-black text-white">7,99 $</p><p className="mt-1 text-xs text-zinc-500">Tous les 2 mois</p></div>
          </div>
          <Link to="/club" className="mt-5 inline-flex text-xs font-bold text-violet-300">Gérer mon Club →</Link>
        </section>

        <p className="mt-6 flex items-start gap-2 text-xs leading-5 text-zinc-500"><Info size={15} className="mt-0.5 shrink-0" />Prix catalogue affichés en dollars américains. Les prix du Boost et des campagnes publicitaires ne figurent volontairement pas dans cette page et restent consultables dans leurs espaces dédiés. La conversion automatique selon le pays du profil doit encore être raccordée à une grille tarifaire locale validée.</p>
      </main>
    </Shell>
  );
}

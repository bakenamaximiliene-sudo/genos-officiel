import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";

export const Route = createFileRoute("/confidentialite")({
  head: () => ({ meta: [
    { title: "Politique de confidentialité — GENOS" },
    { name: "description", content: "Comment GENOS collecte, utilise, protège et partage les données personnelles de ses utilisateurs." },
  ] }),
  component: PrivacyPage,
});

function PrivacyPage() {
  return (
    <main className="min-h-screen bg-[#08080D] px-4 py-8 text-zinc-200">
      <article className="mx-auto max-w-3xl space-y-6">
        <Link to="/sign-up" className="inline-flex items-center gap-2 text-sm text-violet-300"><ArrowLeft size={16} /> Retour à l’inscription</Link>
        <header>
          <p className="text-xs uppercase tracking-widest text-violet-300">GENOS · Données personnelles</p>
          <h1 className="mt-2 text-3xl font-bold text-white">Politique de confidentialité</h1>
          <p className="mt-2 text-xs text-zinc-500">Version 1.2 · 21 décembre 2026 · Dernière mise à jour</p>
          <p className="mt-3 text-sm text-zinc-400">Cette politique explique quelles données sont traitées lorsque vous utilisez GENOS, pourquoi elles le sont, avec qui elles peuvent être partagées et quels choix vous pouvez exercer. Elle s’applique au site, à l’application, au Studio, aux fonctions communautaires, publicitaires et de paiement.</p>
        </header>

        <section className="space-y-2">
          <h2 className="text-lg font-semibold text-white">1. Responsable du traitement et contact</h2>
          <p>Le service GENOS détermine les finalités et les moyens essentiels des traitements décrits dans cette politique. Les coordonnées complètes de l’entité juridique qui exploite GENOS (dénomination, adresse et contact confidentialité) doivent être publiées dans cette rubrique avant la mise en conformité définitive du service. Pour toute demande relative à vos données, utilisez le canal d’assistance ou de contact officiellement affiché dans l’application GENOS. Ne transmettez jamais votre mot de passe ni vos codes de paiement dans une demande.</p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-semibold text-white">2. Données que nous traitons</h2>
          <ul className="list-disc space-y-1 pl-6">
            <li><strong>Compte et connexion :</strong> adresse e-mail, identifiant de compte, données d’authentification et de sécurité. Si vous choisissez Google ou Apple, le fournisseur transmet les informations de compte nécessaires à l’authentification, selon les autorisations accordées.</li>
            <li><strong>Profil :</strong> nom ou pseudonyme, photo, biographie, pays et autres informations que vous choisissez d’ajouter.</li>
            <li><strong>Âge et données démographiques :</strong> âge, pays et genre renseignés à l’inscription peuvent être associés au compte. Ils ne sont pas destinés à être affichés publiquement sur votre profil.</li>
            <li><strong>Contenus et activité :</strong> vidéos, images, fichiers, projets Studio, publications, commentaires, votes, favoris, abonnements, interactions, signalements et paramètres.</li>
            <li><strong>Recommandations personnalisées :</strong> impressions de contenus, temps de visionnage, progression, lectures terminées, relectures, abandons, likes, commentaires, favoris, partages, abonnements et choix « Pas intéressé » ou masquages.</li>
            <li><strong>Publicité :</strong> choix de personnalisation, campagnes créées par les annonceurs, paramètres de ciblage, impressions et clics comptabilisés.</li>
            <li><strong>Paiements :</strong> offre ou achat concerné, montant, devise, référence de transaction et état du paiement. Les informations de carte ou de portefeuille sont traitées par le prestataire de paiement lorsqu’il les collecte ; GENOS ne prétend pas stocker ces données bancaires complètes.</li>
            <li><strong>Données techniques :</strong> adresse IP, informations sur le navigateur et l’appareil, journaux de sécurité, dates de connexion et données nécessaires au diagnostic et à la disponibilité du service.</li>
            <li><strong>Demandes adressées aux outils :</strong> textes saisis dans les fonctions d’IA ou de recherche du Studio, ainsi que les fichiers que vous choisissez de leur transmettre.</li>
          </ul>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-semibold text-white">3. Pourquoi nous utilisons ces données</h2>
          <p>Nous les utilisons pour créer et gérer votre compte, vous authentifier, afficher votre profil et vos contenus, faire fonctionner les fonctions sociales et le Studio, stocker et diffuser les médias, exécuter les votes et les récompenses, traiter les achats et activer les avantages correspondants après confirmation, gérer les campagnes publicitaires, personnaliser les recommandations, prévenir la fraude et les abus, assurer la sécurité, corriger les erreurs et respecter les obligations légales.</p>
          <p>Pour les recommandations, GENOS utilise les signaux d’interaction afin de classer les publications du fil d’accueil, les Shorts et les dramas du Movie Box selon leur pertinence probable. Le système peut notamment tenir compte du temps de visionnage, de la fin ou de la relecture d’une vidéo, des likes, commentaires, favoris, partages, abonnements et retours négatifs. Les recommandations évoluent avec votre activité ; le choix « Pas intéressé » ou le masquage d’un contenu réduit sa recommandation. Les nouveaux comptes peuvent recevoir des contenus récents ou populaires en attendant que leurs préférences se dessinent. Ces signaux ne sont pas communiqués aux annonceurs sous forme de journal individuel de visionnage.</p>
          <p>Selon le traitement et la loi applicable, la base juridique peut être l’exécution du service demandé, votre consentement, le respect d’une obligation légale ou un intérêt légitime proportionné (par exemple la sécurité, la prévention de la fraude et la personnalisation du service). Lorsque le consentement est requis, vous pouvez le refuser ou le retirer sans perdre l’accès aux fonctions qui n’en dépendent pas.</p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-semibold text-white">4. Personnalisation publicitaire et choix</h2>
          <p>L’utilisation de l’âge, du pays et du genre pour sélectionner des publicités en fonction de caractéristiques démographiques est facultative et repose sur un choix distinct lorsque la loi l’exige. Refuser cette personnalisation ne doit pas empêcher la création du compte ; des publicités non personnalisées peuvent néanmoins être affichées.</p>
          <p>Vous pouvez retirer votre accord depuis l’espace publicitaire ou les paramètres lorsqu’ils sont proposés. Le retrait met fin aux utilisations futures fondées sur ce consentement. Lorsque vous désactivez cette personnalisation dans GENOS, les données démographiques enregistrées pour ce ciblage sont supprimées de la table dédiée et les informations correspondantes du profil d’authentification sont effacées, sous réserve des sauvegardes techniques temporaires et obligations légales.</p>
          <p>Les annonceurs peuvent choisir des critères d’audience et consulter des statistiques de campagne, telles que les impressions et les clics. GENOS ne leur communique pas votre adresse e-mail ni votre fiche démographique individuelle au moyen de cet outil de ciblage. Les rapports sont conçus pour être agrégés ; de petits groupes peuvent toutefois présenter un risque de ré-identification selon le contexte.</p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-semibold text-white">5. Publicités et services tiers</h2>
          <p>GENOS utilise des emplacements publicitaires pouvant charger le réseau A-ADS lorsqu’ils sont activés. Le chargement d’un contenu tiers peut transmettre à ce prestataire des informations techniques telles que l’adresse IP, le navigateur, l’appareil et la requête réseau. Le prestataire peut appliquer ses propres règles de confidentialité et technologies. Consultez sa politique avant d’interagir avec une publicité. Les publicités sont identifiées comme telles dans GENOS.</p>
          <p>Les liens vers des sites externes et les contenus intégrés sont soumis aux politiques de leurs exploitants. GENOS ne contrôle pas leurs pratiques de confidentialité. L’ouverture d’un lien externe peut entraîner la collecte de données par ce site.</p>
          <p>Le CPM affiché aux annonceurs est un prix de campagne pour mille impressions, et non une somme payée par le spectateur : le tarif présenté peut être de 1 000 FCFA en Afrique ou de 2 USD à l’international, selon les paramètres affichés lors de la commande. Ces tarifs peuvent évoluer pour les nouvelles campagnes.</p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-semibold text-white">6. Paiements et prestataires</h2>
          <p>Les paiements sont traités par le prestataire disponible au moment de l’achat, notamment ViaziPay lorsqu’il est proposé. Ce prestataire peut recueillir directement vos coordonnées de paiement et appliquer sa propre politique. GENOS reçoit les informations nécessaires pour identifier la commande, vérifier la notification de paiement, prévenir les doubles traitements et activer l’avantage acheté. Une redirection vers une page de paiement ne suffit pas à confirmer un paiement.</p>
          <p>GENOS fait également appel à des services techniques pour l’hébergement, la base de données, l’authentification, le stockage et la diffusion des médias, la recherche web, l’IA, la sécurité et la maintenance. Ces prestataires traitent les données nécessaires à leurs missions selon leurs contrats et leurs propres obligations.</p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-semibold text-white">7. Studio, IA et recherche sur Internet</h2>
          <p>Lorsque vous utilisez une fonction d’IA, les instructions et les fichiers que vous soumettez peuvent être transmis au service technique ou au fournisseur de modèle utilisé pour réaliser votre demande. Pour l’Agent navigateur du Studio, le texte de recherche est envoyé au moteur de recherche utilisé afin de récupérer des références publiques. N’envoyez pas de données sensibles, de documents confidentiels ou d’informations concernant une autre personne sans autorisation.</p>
          <p>Les pages externes référencées sont des sources publiques et peuvent contenir leurs propres traceurs lorsque vous les ouvrez. Les résultats de recherche ne signifient pas que GENOS approuve ces sites. Les données envoyées à un fournisseur externe peuvent être traitées dans le pays où ce fournisseur opère, selon ses conditions et sa politique de confidentialité.</p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-semibold text-white">8. Contenus publics et visibilité</h2>
          <p>Les contenus que vous publiez dans les espaces publics de GENOS, ainsi que certaines informations de profil, peuvent être vus, partagés ou copiés par d’autres utilisateurs. Les commentaires, réactions et statistiques associés à une publication peuvent également être visibles. Vérifiez les paramètres et le contenu avant de publier. Les messages, brouillons ou projets privés ne sont pas destinés à être rendus publics, sauf si vous choisissez de les publier ou de les partager.</p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-semibold text-white">9. Cookies, stockage local et technologies similaires</h2>
          <p>GENOS et ses prestataires peuvent utiliser des cookies, le stockage local ou des technologies similaires pour maintenir votre session, mémoriser des préférences, sécuriser l’accès et faire fonctionner les fonctions essentielles. Les contenus publicitaires ou services tiers intégrés peuvent utiliser leurs propres technologies conformément à leurs politiques. Vous pouvez gérer les cookies depuis les réglages de votre navigateur ; le blocage de certains éléments peut empêcher des fonctions de fonctionner correctement.</p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-semibold text-white">10. Partage et transferts internationaux</h2>
          <p>Les données peuvent être accessibles aux prestataires mentionnés ci-dessus, à des personnes autorisées qui administrent et sécurisent le service, ou aux autorités lorsque la loi l’exige. Elles ne sont pas vendues aux annonceurs. Les infrastructures de GENOS et de ses prestataires pouvant être situées dans différents pays, vos données peuvent faire l’objet de transferts internationaux. Lorsque la loi l’exige, des garanties appropriées doivent encadrer ces transferts.</p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-semibold text-white">11. Conservation et sécurité</h2>
          <p>Les données sont conservées pendant la durée nécessaire à la fourniture du service, à la gestion du compte et des contenus, à la sécurité, au traitement des paiements et au respect des obligations légales. Pour le calcul des recommandations, les signaux d’intérêt récents sont principalement évalués sur une fenêtre de 90 jours ; les choix « Pas intéressé » et masquages réduisent la recommandation du contenu concerné pendant 30 jours. Ces fenêtres de calcul ne constituent pas à elles seules une durée de conservation des journaux, qui suivent les règles générales de conservation ci-dessus. Les durées exactes varient selon la catégorie de données et doivent tenir compte des obligations comptables, des délais de contestation, des sauvegardes et de la prévention de la fraude. Lorsque les données ne sont plus nécessaires, elles sont supprimées ou anonymisées selon les possibilités techniques et légales.</p>
          <p>GENOS met en œuvre des mesures techniques et organisationnelles raisonnables, notamment des contrôles d’accès et des protections de l’infrastructure. Aucun service en ligne ne peut garantir une sécurité absolue.</p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-semibold text-white">12. Vos droits et fermeture du compte</h2>
          <p>Selon la législation applicable dans votre pays, vous pouvez demander l’accès à vos données, leur rectification, leur effacement, la limitation de certains traitements, leur portabilité, vous opposer à certains usages ou retirer un consentement. Vous pouvez aussi demander des informations sur les transferts et les destinataires, dans les limites prévues par la loi.</p>
          <p>Pour exercer vos droits, utilisez le canal d’assistance ou de contact confidentialité publié dans GENOS. Nous pouvons demander des informations raisonnables pour vérifier votre identité avant de répondre. La fermeture du compte n’efface pas nécessairement immédiatement les données qui doivent être conservées pour une obligation légale, une transaction, la sécurité ou un litige. Vous pouvez également saisir l’autorité de protection des données compétente dans votre pays.</p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-semibold text-white">13. Mineurs</h2>
          <p>La création de compte GENOS est actuellement réservée aux personnes âgées d’au moins 13 ans. Si la loi de votre pays impose un âge supérieur ou une autorisation parentale, cette règle plus stricte s’applique. Les parents ou représentants légaux qui pensent qu’un mineur a fourni des données en violation de ces règles peuvent contacter GENOS par le canal officiel d’assistance.</p>
        </section>

        <section className="space-y-2">
          <h2 className="text-lg font-semibold text-white">14. Modifications de cette politique</h2>
          <p>Cette politique peut évoluer lorsque les fonctions, prestataires ou exigences légales changent. La date et le numéro de version sont indiqués en haut de la page. En cas de changement important, GENOS cherchera à vous en informer dans l’application et demandera un nouveau choix lorsque la loi l’exige. Nous vous invitons à consulter régulièrement cette page.</p>
        </section>

        <footer className="border-t border-white/10 pt-5 text-sm text-zinc-400">
          <p className="mb-3">Version 1.2 — 21 décembre 2026.</p>
          <Link to="/conditions" className="text-violet-300">Lire les Conditions générales d’utilisation</Link>
        </footer>
      </article>
    </main>
  );
}

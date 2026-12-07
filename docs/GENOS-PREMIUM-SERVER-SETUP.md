# GENOS Premium — configuration serveur Lovable

> État : spécification à appliquer. La page et les règles produit sont dans le code ; aucun abonnement ne doit être considéré comme payé/actif tant que le schéma, le fournisseur et le webhook ne sont pas configurés et testés.

## Formules à conserver

| Formule | Prix | Durée | Quota / avantages |
|---|---:|---:|---|
| Premium Afrique | 3 USD | 14 jours | 5 épisodes IA par semaine, maximum 10 sur la période, badge noir « Créateur vérifié » |
| Premium Hebdomadaire | 4 USD | 7 jours | Jusqu'à 30 épisodes créés par jour |
| Premium Mensuel | 4 USD premier mois, puis 15 USD/mois | Mensuel | Création en fair use, dessins animés jusqu'à 1 h 25, dramas, chapitres manga illimités, saisons complètes, continuité des personnages, streaming sans publicité, contenus exclusifs, téléchargements jusqu'à 20 saisons |

Les prix en USD sont des prix catalogue. Ne jamais convertir silencieusement les montants ou inventer un tarif local. Ajouter plus tard les devises locales uniquement après validation d'une grille de prix.

## Règles métier

- Un abonnement Premium payé et actif est obligatoire pour accéder à la monétisation.
- Premium ne garantit aucun revenu : les autres seuils d'éligibilité sont calculés séparément.
- Ne jamais remettre à zéro les abonnés existants. Si un créateur a déjà 12 000 abonnés, le seuil de 5 000 abonnés est déjà atteint ; les autres compteurs restent à compléter.
- Le badge noir « Créateur vérifié » est un avantage Premium lorsque la formule le prévoit.
- Le badge bleu est réservé aux comptes officiels GENOS. Il n'est jamais vendu avec Premium.
- À l'expiration, repasser aux limites gratuites sans supprimer les créations, publications ou saisons de l'utilisateur.
- Les quotas doivent être appliqués et consommés côté serveur, en UTC, avec une clé utilisateur et une période d'abonnement.
- Ne pas faire confiance aux métadonnées envoyées par le navigateur pour accorder Premium, le badge, les quotas ou la monétisation.

## À configurer dans Lovable / Supabase

1. Créer une table `premium_subscriptions` : id, user_id, plan_id, status, currency, amount_minor, provider, provider_reference, starts_at, expires_at, created_at, updated_at.
2. Créer une table `premium_payment_events` avec provider, event_id unique, subscription_id, payload minimal, signature_verified, processed_at. Ne pas stocker les secrets ni les données de carte.
3. Créer une table `premium_usage` ou des compteurs agrégés permettant de limiter les épisodes par semaine/jour et par abonnement.
4. Ajouter les index sur user_id/status/expires_at et une contrainte d'unicité sur provider + event_id.
5. Activer RLS : un utilisateur peut lire son propre abonnement, mais ne peut jamais créer ou modifier un abonnement actif, un paiement confirmé, un quota ou un badge.
6. Créer des fonctions serveur sécurisées pour créer une commande, consulter l'état de son abonnement, vérifier le quota et consommer un épisode de manière atomique.
7. Connecter le fournisseur de paiement à `/api/webhooks/payments/$provider`. Le webhook doit vérifier la signature, l'identifiant d'événement, la référence, le montant et la devise attendus ; le traitement doit être idempotent.
8. Activer Premium uniquement après confirmation serveur. Un retour navigateur, une capture d'écran ou un statut envoyé par le client ne vaut jamais preuve de paiement.
9. Pour le mensuel, mettre en place le renouvellement uniquement si le fournisseur le permet réellement et si le client a accepté la récurrence. Sinon proposer un renouvellement manuel clairement indiqué.
10. Mettre en place un traitement serveur d'expiration qui retire les avantages Premium, rétablit les limites gratuites et conserve les contenus.
11. Journaliser les changements d'état et rendre les actions d'administration auditées.
12. Tester paiement réussi, refusé, annulé, remboursé, webhook dupliqué, signature invalide, mauvaise devise, mauvais montant, expiration et renouvellement.

## Configuration et secrets

- Identifiants API du fournisseur : secrets serveur uniquement.
- Clé de signature webhook : secret serveur uniquement.
- URL publique de webhook : `/api/webhooks/payments/<provider>`.
- Ne jamais mettre de clé secrète dans `VITE_*`, le navigateur, le dépôt Git ou les journaux.

## État actuel

- Page produit : ajoutée dans `/premium`.
- Catalogue des formules : ajouté dans `src/lib/premium.ts`.
- Base Supabase, contrôle de quotas, commandes et paiement Premium : à implémenter et déployer.
- Aucun bouton de paiement n'est activé dans l'interface tant que le fournisseur et les webhooks ne sont pas prêts.

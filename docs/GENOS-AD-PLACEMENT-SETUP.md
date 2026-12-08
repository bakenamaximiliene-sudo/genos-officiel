# GENOS — Répartition des emplacements publicitaires

## Emplacements gérés

Le tableau de bord Admin → Publicités permet de choisir indépendamment le réseau et l'activation de chaque emplacement :

- Accueil : emplacement publicitaire sous les sections d'accueil.
- Fil d'actualité : annonces insérées dans le fil, selon l'intervalle configuré.
- Shorts : annonces au format Reel, selon l'intervalle configuré.
- Movie Box : annonces entre les publications, selon l'intervalle configuré.
- Lecture vidéo : emplacement affiché sous le lecteur à partir de 60 secondes de lecture ; désactivé par défaut.

Un emplacement ne peut utiliser qu'un seul réseau à la fois : Désactivé, A-Ads ou Monetag. Le choix d'un réseau sur un emplacement ne modifie pas les autres.

## A-Ads

Saisir l'identifiant de l'unité A-Ads dans le champ de l'emplacement. L'intégration utilise le format responsive acceptable.a-ads.com avec la taille Adaptive.

## Monetag

Saisir le Zone ID et l'URL exacte du script de bannière fournie par Monetag pour le format choisi. Ne pas utiliser l'URL du service worker In-Page Push comme script de bannière : ce sont deux formats différents.

Le système n'invente pas de script Monetag. Si le script URL ou le Zone ID manque, l'emplacement Monetag ne s'affiche pas.

## Base de données

Appliquer la migration drizzle/migrations/0017_ad_placement_settings.sql. Elle crée public.ad_placement_settings, insère les cinq emplacements initiaux et autorise la lecture publique de la configuration. Les écritures sont effectuées côté serveur avec le rôle service, après vérification du rôle administrateur ou du compte officiel GENOS.

Le journal Drizzle est enregistré dans drizzle/migrations/meta/_journal.json.

## Cache et activation

Les paramètres publics sont mis en cache environ 60 secondes dans React Query. Après modification, les emplacements se mettent à jour à l'expiration du cache ou après actualisation de la page.

L'application du code dans GitHub ne prouve pas que la migration a été exécutée ni que le site Lovable a été publié. Vérifier ces deux étapes avant d'activer les campagnes.
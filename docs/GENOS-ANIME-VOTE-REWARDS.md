# GENOS — résultats et récompenses du Vote Anime

## Comportement côté utilisateur
- Après la date officielle des résultats, `get_my_anime_vote_outcome()` renvoie le choix de l'utilisateur et l'anime gagnant.
- Si le choix de l'utilisateur correspond au gagnant, le composant global affiche une célébration avec feux d'artifice.
- La célébration est marquée dans le stockage local par identifiant d'événement : elle ne se répète pas à chaque navigation sur le même appareil.
- La page du vote annonce le tirage surprise et les conditions d'éligibilité.

## Tirage
La migration `0013_anime_vote_rewards.sql` crée les tables de tirage et d'attribution. Une fonction sécurisée réservée aux administrateurs, `admin_draw_anime_vote_rewards(event_id)`, sélectionne au hasard jusqu'à 20 comptes ayant plus de 11 bulletins sur l'événement. Un compte ne peut gagner qu'une fois pour un événement. Chaque récompense est choisie aléatoirement parmi :
- badge bleu événement 7 jours ;
- badge noir 7 jours ;
- Premium hebdomadaire 7 jours ;
- mise en avant de 3 publications.

Le badge bleu de cette campagne doit rester un badge temporaire de participation/victoire et ne doit jamais conférer le statut de compte officiel GENOS.

## Actions obligatoires avant mise en production
1. Appliquer la migration dans la base Supabase de GENOS.
2. Déclencher le tirage après publication des résultats, depuis une action admin sécurisée ou un cron serveur ; ne jamais appeler la fonction depuis le navigateur public.
3. Connecter les attributions à la gestion réelle des badges, abonnements Premium et boosts. La migration enregistre les droits gagnés mais ne crédite pas encore les systèmes Premium/boosts existants.
4. Le système actuel limite chaque compte à 11 votes. Le critère strict `count(*) > 11` ne sélectionnera donc personne tant que les votes achetés / votes supplémentaires ne seront pas réellement intégrés et enregistrés dans `anime_vote_ballots`. Ne pas modifier le plafond gratuit de 11.
5. Pour garantir une célébration sur plusieurs appareils, remplacer le marqueur local par un accusé de réception serveur si nécessaire.

## Fuseau horaire
Les horaires de l'événement doivent être stockés comme timestamps avec fuseau explicite. La planification des annonces et du tirage doit être configurée dans le fuseau `Africa/Douala` selon les règles GENOS.

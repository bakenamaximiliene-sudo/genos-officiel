# GENOS — application Android native

Ce dossier contient l'application **React Native** GENOS. Il ne charge pas le site web dans une WebView, n'utilise pas Capacitor et ne dépend pas d'une Trusted Web Activity.

Le site existant reste dans le dépôt à la racine. L'application mobile est isolée dans `mobile/` et réutilise le backend GENOS existant.

## Architecture

- Interface Android native avec React Native / Expo.
- Authentification GENOS via le projet Supabase principal utilisé par Lovable Cloud.
- Session persistée dans le stockage chiffré Android avec Expo SecureStore.
- Données lues depuis les mêmes RPC et tables que le site web.
- Aucun secret serveur, clé service_role, clé ViaziPay ou clé de paiement dans l'application mobile.

## Configuration locale

1. La configuration publique du projet GENOS principal est déjà définie comme valeur par défaut dans l'application.
2. Copier `.env.example` vers `.env` uniquement pour remplacer ces valeurs dans un environnement de test.
3. Installer les dépendances et lancer :

```bash
cd mobile
npm install
npx expo start
```

Node.js 22.13 ou supérieur est requis par Expo SDK 58.

## Préparer les builds Android

Installer EAS CLI puis se connecter à un compte Expo :

```bash
npm install --global eas-cli
eas login
cd mobile
eas init
```

Configurer les variables d'environnement `EXPO_PUBLIC_SUPABASE_URL` et `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` dans les environnements EAS utilisés pour les builds.

Générer un APK installable pour les tests :

```bash
eas build --platform android --profile preview
```

Générer un AAB pour Google Play :

```bash
eas build --platform android --profile production
```

Le profil `preview` produit un APK. Le profil `production` produit un Android App Bundle (AAB). EAS gère la signature Android après configuration du projet Expo.

## État de la migration

Cette première base met en place le projet natif, la navigation, la connexion existante et les premières lectures du flux, de Movie Box et des Shorts. AI Studio, lecture vidéo native, création/publication, commentaires, notifications, votes, Premium, paiements ViaziPay, Boost, Clubs, publicité et tableau de bord doivent être migrés et testés progressivement avant une publication publique.

Le package Android actuel est `com.genos.officiel`. Il doit être confirmé avant la première publication sur Google Play, car l'identifiant d'application ne doit plus être changé après publication.

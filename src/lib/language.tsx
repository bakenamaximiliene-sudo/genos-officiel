import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

const fr = {
  "nav.home": "Accueil",
  "nav.shorts": "Shorts",
  "nav.create": "Créer",
  "nav.movieBox": "Movie Box",
  "nav.profile": "Profil",
  "header.cast": "Diffuser la vidéo",
  "header.search": "Rechercher",
  "header.notifications": "Notifications",
  "header.profile": "Mon profil",
  "header.menu": "Menu",
  "header.openMenu": "Ouvrir le menu",
  "header.closeMenu": "Fermer le menu",
  "header.studio": "Ouvrir le Studio",
  "header.signIn": "Se connecter",
  "header.signOut": "Déconnexion",
  "header.language": "Langue de l’application",
  "header.french": "Français",
  "header.english": "English",
  "search.contentLabel": "Rechercher une création",
  "search.homePlaceholder": "Rechercher des films, séries et créateurs",
  "search.studioPlaceholder": "Rechercher une création du Studio",
  "common.explore": "Explorer",
  "common.viewAll": "Tout voir",
  "common.loadMore": "Charger plus",
  "common.loading": "Chargement…",
  "common.noResults": "Aucune création trouvée.",
  "common.retry": "Réessayer",
  "common.views": "vues",
  "common.likes": "j’aime",
  "common.navigation": "Navigation principale",
  "content.film": "Films",
  "content.drama": "Dramas",
  "content.anime": "Animés",
  "content.cartoon": "Dessins animés",
  "content.manga": "Mangas",
  "content.short": "Shorts",
  "content.video": "Vidéos",
  "content.post": "Publications",
  "home.categories": "Catégories d’accueil",
  "home.subscriptions": "Abonnements",
  "home.manga": "Manga",
  "home.anime": "Animé",
  "home.drama": "Drama",
  "home.shorts": "Shorts",
  "home.featuredTagline": "Les histoires n’ont pas de frontières.",
  "home.featuredDescription": "Films, séries, animés et créations indépendantes.",
  "home.forYou": "Pour vous sur GENOS",
  "home.following": "Abonnements",
  "home.findCreators": "Trouver des créateurs",
  "home.followPrompt": "Suis des créateurs pour retrouver leurs nouveautés ici.",
  "home.discoverCreators": "Créateurs à découvrir",
  "home.feed": "Le fil GENOS",
  "home.feedDescription": "Les dernières créations publiées par la communauté.",
  "home.noFeed": "Aucune création publiée pour le moment.",
  "movie.categoryLabel": "Catégories Movie Box",
  "movie.films": "Films",
  "movie.series": "Séries",
  "movie.anime": "Animés",
  "movie.dramas": "Dramas",
  "movie.documentaries": "Documentaires",
  "movie.all": "Tous",
  "movie.intro": "Les créations publiées depuis le Studio GENOS.",
  "movie.latest": "Créations du Studio",
  "movie.empty": "Aucune création publiée depuis le Studio pour le moment.",
  "movie.createPrompt": "Une histoire à créer ?",
  "movie.createDescription": "Préparez votre prochain projet dans le Studio GENOS.",
  "movie.openStudio": "Ouvrir le Studio",
  "shorts.actions": "Actions Shorts",
  "shorts.feedLabel": "Fil de vidéos Shorts",
  "shorts.backHome": "Retour à l’accueil",
  "shorts.publish": "Publier une vidéo",
  "shorts.profile": "Mon profil",
  "shorts.videoActions": "Actions sur la vidéo",
  "shorts.previewUnavailable": "Aperçu vidéo indisponible",
  "shorts.play": "Lire la vidéo",
  "shorts.like": "J’aime",
  "shorts.removeLike": "Retirer le j’aime",
  "shorts.signInLike": "Se connecter pour aimer",
  "shorts.comments": "Voir les commentaires",
  "shorts.share": "Partager",
  "shorts.shareCopied": "Lien de la vidéo copié.",
  "shorts.shareUnavailable": "Partage indisponible.",
  "shorts.save": "Enregistrer dans les favoris",
  "shorts.removeSaved": "Retirer des favoris",
  "shorts.saved": "Enregistré",
  "shorts.favorites": "Favoris",
  "shorts.signInSave": "Se connecter pour enregistrer",
  "shorts.soundOn": "Activer le son",
  "shorts.soundOff": "Couper le son",
  "shorts.actionError": "Action impossible.",
  "shorts.saveError": "Enregistrement impossible.",
  "shorts.loading": "Chargement des Shorts…",
  "shorts.loadError": "Impossible de charger les Shorts pour le moment.",
  "shorts.emptyTitle": "Aucun Short pour le moment",
  "shorts.emptyDescription": "Les vidéos courtes publiées par les créateurs GENOS apparaîtront ici.",
  "player.download": "Télécharger dans GENOS",
  "player.saving": "Enregistrement…",
  "player.saved": "Vidéo enregistrée dans Ma bibliothèque GENOS.",
  "player.downloadError": "Téléchargement impossible.",
  "library.title": "Ma bibliothèque",
  "library.description": "Vos vidéos téléchargées sont conservées dans GENOS sur cet appareil. Elles ne sont pas envoyées dans la galerie du téléphone.",
  "library.back": "Retour au profil",
  "library.empty": "Votre bibliothèque est vide",
  "library.explore": "Explorer Movie Box",
} as const;

type TranslationKey = keyof typeof fr;
type Locale = "fr" | "en";

const en: Record<TranslationKey, string> = {
  "nav.home": "Home",
  "nav.shorts": "Shorts",
  "nav.create": "Create",
  "nav.movieBox": "Movie Box",
  "nav.profile": "Profile",
  "header.cast": "Cast video",
  "header.search": "Search",
  "header.notifications": "Notifications",
  "header.profile": "My profile",
  "header.menu": "Menu",
  "header.openMenu": "Open menu",
  "header.closeMenu": "Close menu",
  "header.studio": "Open Studio",
  "header.signIn": "Sign in",
  "header.signOut": "Sign out",
  "header.language": "App language",
  "header.french": "Français",
  "header.english": "English",
  "search.contentLabel": "Search creations",
  "search.homePlaceholder": "Search films, series, and creators",
  "search.studioPlaceholder": "Search Studio creations",
  "common.explore": "Explore",
  "common.viewAll": "View all",
  "common.loadMore": "Load more",
  "common.loading": "Loading…",
  "common.noResults": "No creations found.",
  "common.retry": "Try again",
  "common.views": "views",
  "common.likes": "likes",
  "common.navigation": "Main navigation",
  "content.film": "Films",
  "content.drama": "Dramas",
  "content.anime": "Anime",
  "content.cartoon": "Cartoons",
  "content.manga": "Manga",
  "content.short": "Shorts",
  "content.video": "Videos",
  "content.post": "Posts",
  "home.categories": "Home categories",
  "home.subscriptions": "Following",
  "home.manga": "Manga",
  "home.anime": "Anime",
  "home.drama": "Drama",
  "home.shorts": "Shorts",
  "home.featuredTagline": "Stories have no borders.",
  "home.featuredDescription": "Films, series, anime, and independent creations.",
  "home.forYou": "For you on GENOS",
  "home.following": "Following",
  "home.findCreators": "Find creators",
  "home.followPrompt": "Follow creators to see their latest work here.",
  "home.discoverCreators": "Discover creators",
  "home.feed": "The GENOS feed",
  "home.feedDescription": "The latest creations published by the community.",
  "home.noFeed": "No creations have been published yet.",
  "movie.categoryLabel": "Movie Box categories",
  "movie.films": "Films",
  "movie.series": "Series",
  "movie.anime": "Anime",
  "movie.dramas": "Dramas",
  "movie.documentaries": "Documentaries",
  "movie.all": "All",
  "movie.intro": "Creations published from GENOS Studio.",
  "movie.latest": "Studio creations",
  "movie.empty": "No creations have been published from Studio yet.",
  "movie.createPrompt": "Have a story to create?",
  "movie.createDescription": "Prepare your next project in GENOS Studio.",
  "movie.openStudio": "Open Studio",
  "shorts.actions": "Shorts actions",
  "shorts.feedLabel": "Shorts video feed",
  "shorts.backHome": "Back to home",
  "shorts.publish": "Publish a video",
  "shorts.profile": "My profile",
  "shorts.videoActions": "Video actions",
  "shorts.previewUnavailable": "Video preview unavailable",
  "shorts.play": "Play video",
  "shorts.like": "Like",
  "shorts.removeLike": "Unlike",
  "shorts.signInLike": "Sign in to like",
  "shorts.comments": "View comments",
  "shorts.share": "Share",
  "shorts.shareCopied": "Video link copied.",
  "shorts.shareUnavailable": "Sharing is unavailable.",
  "shorts.save": "Save to favorites",
  "shorts.removeSaved": "Remove from favorites",
  "shorts.saved": "Saved",
  "shorts.favorites": "Favorites",
  "shorts.signInSave": "Sign in to save",
  "shorts.soundOn": "Turn sound on",
  "shorts.soundOff": "Mute",
  "shorts.actionError": "Action failed.",
  "shorts.saveError": "Could not save.",
  "shorts.loading": "Loading Shorts…",
  "shorts.loadError": "Shorts cannot be loaded right now.",
  "shorts.emptyTitle": "No Shorts yet",
  "shorts.emptyDescription": "Short videos published by GENOS creators will appear here.",
  "player.download": "Download to GENOS",
  "player.saving": "Saving…",
  "player.saved": "Video saved to My GENOS Library.",
  "player.downloadError": "Download failed.",
  "library.title": "My Library",
  "library.description": "Your downloaded videos are stored in GENOS on this device. They are not sent to your phone gallery.",
  "library.back": "Back to profile",
  "library.empty": "Your library is empty",
  "library.explore": "Explore Movie Box",
};

export function translate(locale: Locale, key: TranslationKey): string {
  return locale === "en" ? en[key] : fr[key];
}

const contentTypeKeys: Record<string, TranslationKey> = {
  film: "content.film",
  drama: "content.drama",
  anime: "content.anime",
  cartoon: "content.cartoon",
  manga: "content.manga",
  short: "content.short",
  video: "content.video",
  post: "content.post",
};

export function translateContentType(type: string, locale: Locale): string {
  const key = contentTypeKeys[type];
  return key ? translate(locale, key) : type;
}

type LanguageContextValue = {
  language: Locale;
  setLanguage: (locale: Locale) => void;
  t: (key: TranslationKey) => string;
};

const LanguageContext = createContext<LanguageContextValue | null>(null);

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguageState] = useState<Locale>("fr");

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem("genos-language");
      if (saved === "fr" || saved === "en") setLanguageState(saved);
    } catch {
      // Keep French as the default when local storage is unavailable.
    }
  }, []);

  useEffect(() => {
    document.documentElement.lang = language;
    try {
      window.localStorage.setItem("genos-language", language);
    } catch {
      // The language still applies for the current session.
    }
  }, [language]);

  const setLanguage = useCallback((locale: Locale) => setLanguageState(locale), []);
  const t = useCallback((key: TranslationKey) => translate(language, key), [language]);
  const value = useMemo(() => ({ language, setLanguage, t }), [language, setLanguage, t]);

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage() {
  const value = useContext(LanguageContext);
  if (!value) throw new Error("useLanguage must be used inside LanguageProvider.");
  return value;
}

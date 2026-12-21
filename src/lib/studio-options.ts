export const STUDIO_CATEGORIES = [
  { id: "drama", label: "Drama", styles: ["3D", "Cartoon", "Cinématique"] },
  { id: "anime", label: "Animé", styles: ["Japonais", "3D", "Cartoon"] },
  { id: "manga", label: "Manga", styles: ["Noir et blanc", "Couleur"] },
  { id: "cartoon", label: "Dessin animé", styles: ["Cartoon", "3D", "Lego"] },
] as const;
export const STUDIO_GENRES = ["Drame", "Amour", "Romance", "Noël", "Horreur", "Action", "Aventure", "Comédie", "Thriller", "Science-fiction", "Fantastique", "Crime", "Policier", "Documentaire", "Famille", "Animation", "Mystère", "Guerre", "Historique", "Musical", "Sport"] as const;
export const MIXED_GENRE = "Mixte";

export function stylesFor(category: string): readonly string[] {
  return STUDIO_CATEGORIES.find((c) => c.id === category)?.styles ?? [];
}
/** "Mixte" means every genre. */
export function resolveGenres(selected: string[]): string[] {
  return selected.includes(MIXED_GENRE) ? [...STUDIO_GENRES] : selected.filter((g) => (STUDIO_GENRES as readonly string[]).includes(g));
}

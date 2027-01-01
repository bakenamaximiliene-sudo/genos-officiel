import { queryOptions } from "@tanstack/react-query";

export const ONE_PIECE_POSTER_FALLBACK = "https://images.justwatch.com/poster/240790110/s718/saison-21.jpg";

export type JikanAnime = {
  mal_id: number;
  url: string;
  title: string;
  title_english: string | null;
  images: { jpg?: { image_url?: string; large_image_url?: string }; webp?: { image_url?: string; large_image_url?: string } };
  type: string | null;
  episodes: number | null;
  score: number | null;
  synopsis: string | null;
  year: number | null;
  genres: Array<{ name: string }>;
};

export async function searchJikanAnime(title: string, signal?: AbortSignal): Promise<JikanAnime | null> {
  const cleanTitle = title.trim();
  if (!cleanTitle) return null;
  const params = new URLSearchParams({ q: cleanTitle, limit: "5", sfw: "true" });
  const response = await fetch(`https://api.jikan.moe/v4/anime?${params.toString()}`, {
    ...(signal ? { signal } : {}),
    headers: { Accept: "application/json" },
  });
  if (!response.ok) {
    if (response.status === 429) throw new Error("Jikan est temporairement limité. Réessayez dans quelques secondes.");
    throw new Error("Les informations Jikan sont momentanément indisponibles.");
  }
  const payload = await response.json() as { data?: JikanAnime[] };
  const results = payload.data ?? [];
  const normalized = cleanTitle.toLocaleLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
  const exact = results.find((anime) =>
    [anime.title, anime.title_english].some((candidate) =>
      candidate?.toLocaleLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim() === normalized
    )
  );
  return exact ?? results[0] ?? null;
}

export const jikanAnimeQuery = (title: string) => queryOptions({
  queryKey: ["jikan-anime", title.trim().toLocaleLowerCase()],
  enabled: Boolean(title.trim()),
  queryFn: ({ signal }) => searchJikanAnime(title, signal),
  staleTime: 24 * 60 * 60 * 1000,
  gcTime: 7 * 24 * 60 * 60 * 1000,
  retry: 1,
});

export function jikanPoster(anime: JikanAnime | null | undefined) {
  return anime?.images?.webp?.large_image_url || anime?.images?.jpg?.large_image_url ||
    anime?.images?.webp?.image_url || anime?.images?.jpg?.image_url || null;
}

export function jikanSummary(anime: JikanAnime | null | undefined) {
  if (!anime) return null;
  const details = [anime.type, anime.year?.toString(), anime.episodes ? `${anime.episodes} épisodes` : null, anime.score ? `★ ${anime.score.toFixed(1)}/10` : null, anime.genres?.slice(0, 3).map((genre) => genre.name).join(" · ")].filter(Boolean);
  return details.join(" · ");
}

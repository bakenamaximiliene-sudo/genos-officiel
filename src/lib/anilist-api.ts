import { queryOptions } from "@tanstack/react-query";

const ANILIST_API = "https://graphql.anilist.co";

export type AniListMedia = {
  id: number;
  siteUrl: string;
  title: { romaji: string | null; english: string | null; native: string | null };
  coverImage: { extraLarge: string | null; large: string | null };
  description: string | null;
  format: string | null;
  status: string | null;
  seasonYear: number | null;
  episodes: number | null;
  averageScore: number | null;
  popularity: number | null;
  trending: number | null;
  genres: string[];
};

const TRENDING_ANIME_QUERY = `
query TrendingAnime($page: Int, $perPage: Int) {
  Page(page: $page, perPage: $perPage) {
    media(type: ANIME, sort: TRENDING_DESC, isAdult: false, status_not: CANCELLED) {
      id
      siteUrl
      title { romaji english native }
      coverImage { extraLarge large }
      description(asHtml: false)
      format
      status
      seasonYear
      episodes
      averageScore
      popularity
      trending
      genres
    }
  }
}`;

async function anilistFetch<T>(query: string, variables: Record<string, number>, signal?: AbortSignal): Promise<T> {
  const response = await fetch(ANILIST_API, {
    method: "POST",
    ...(signal ? { signal } : {}),
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ query, variables }),
  });
  if (response.status === 429) throw new Error("AniList limite temporairement les requêtes. Réessayez plus tard.");
  if (!response.ok) throw new Error("Le catalogue AniList est momentanément indisponible.");
  const payload = await response.json() as { data?: T; errors?: Array<{ message?: string }> };
  if (!payload.data) throw new Error(payload.errors?.[0]?.message || "Réponse AniList invalide.");
  return payload.data;
}

export async function getAniListTrendingAnime(signal?: AbortSignal): Promise<AniListMedia[]> {
  const data = await anilistFetch<{ Page?: { media?: AniListMedia[] } }>(
    TRENDING_ANIME_QUERY,
    { page: 1, perPage: 50 },
    signal,
  );
  return (data.Page?.media ?? []).filter((media) => media?.id && (media.coverImage?.extraLarge || media.coverImage?.large));
}

export const anilistTrendingQuery = () => queryOptions({
  queryKey: ["anilist-trending-anime"],
  queryFn: ({ signal }) => getAniListTrendingAnime(signal),
  staleTime: 6 * 60 * 60 * 1000,
  gcTime: 24 * 60 * 60 * 1000,
  retry: 1,
});

export function anilistPlainText(description: string | null | undefined): string {
  return (description ?? "")
    .replace(/<br\s*\/?\s*>/gi, " ")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\s+/g, " ")
    .trim();
}

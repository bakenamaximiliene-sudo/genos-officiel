import { queryOptions } from "@tanstack/react-query";

const TVMAZE_API = "https://api.tvmaze.com";

export type TvmazeImage = { medium?: string | null; original?: string | null } | null;
export type TvmazeShow = {
  id: number;
  url: string;
  name: string;
  type: string | null;
  language: string | null;
  genres: string[];
  status: string | null;
  premiered: string | null;
  ended: string | null;
  officialSite: string | null;
  runtime: number | null;
  averageRuntime: number | null;
  rating: { average: number | null };
  network: { name: string; country?: { name?: string } | null } | null;
  webChannel: { name: string; country?: { name?: string } | null } | null;
  image: TvmazeImage;
  summary: string | null;
  _embedded?: {
    seasons?: Array<{ id: number; number: number; name: string | null; episodeOrder: number | null; premiereDate: string | null; endDate: string | null }>;
    episodes?: Array<{ id: number; name: string; season: number; number: number | null; airdate: string | null; runtime: number | null; summary: string | null; url: string }>;
  };
};

async function tvmazeFetch<T>(path: string, signal?: AbortSignal): Promise<T> {
  const response = await fetch(`${TVMAZE_API}${path}`, {
    ...(signal ? { signal } : {}),
    headers: { Accept: "application/json" },
  });
  if (response.status === 404) throw new Error("Aucun résultat TVmaze.");
  if (response.status === 429) throw new Error("TVmaze limite temporairement les requêtes. Réessayez dans quelques instants.");
  if (!response.ok) throw new Error("Le catalogue TVmaze est momentanément indisponible.");
  return response.json() as Promise<T>;
}

export async function searchTvmazeShows(query: string, signal?: AbortSignal): Promise<TvmazeShow[]> {
  const clean = query.trim();
  if (clean.length < 2) return [];
  const results = await tvmazeFetch<Array<{ score: number; show: TvmazeShow }>>(
    `/search/shows?q=${encodeURIComponent(clean)}`,
    signal,
  );
  return results.map((item) => item.show).filter((show) => show?.id && show.name);
}

export async function getTvmazeShow(id: number, signal?: AbortSignal): Promise<TvmazeShow> {
  return tvmazeFetch<TvmazeShow>(`/shows/${id}?embed[]=seasons&embed[]=episodes`, signal);
}

export const tvmazeSearchQuery = (query: string) => queryOptions({
  queryKey: ["tvmaze-search", query.trim().toLocaleLowerCase()],
  enabled: query.trim().length >= 2,
  queryFn: ({ signal }) => searchTvmazeShows(query, signal),
  staleTime: 30 * 60 * 1000,
  gcTime: 24 * 60 * 60 * 1000,
  retry: 1,
});

export const tvmazeShowQuery = (id: number) => queryOptions({
  queryKey: ["tvmaze-show", id],
  queryFn: ({ signal }) => getTvmazeShow(id, signal),
  staleTime: 60 * 60 * 1000,
  gcTime: 24 * 60 * 60 * 1000,
  retry: 1,
});

export function tvmazePlainText(summary: string | null | undefined): string {
  return (summary ?? "").replace(/<[^>]*>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\s+/g, " ").trim();
}


export async function getTvmazeDiscoveryShows(signal?: AbortSignal): Promise<TvmazeShow[]> {
  const pages = await Promise.all([0, 1].map((page) =>
    tvmazeFetch<TvmazeShow[]>(`/shows?page=${page}`, signal).catch(() => []),
  ));
  const unique = new Map<number, TvmazeShow>();
  for (const show of pages.flat()) {
    if (show?.id && show.name && (show.image?.original || show.image?.medium)) unique.set(show.id, show);
  }
  return [...unique.values()];
}

export type TvmazeCategory = "all" | "film" | "series" | "anime" | "drama" | "documentary" | "action" | "adventure" | "comedy" | "crime" | "family" | "fantasy" | "history" | "horror" | "music" | "mystery" | "romance" | "science-fiction" | "sports" | "thriller" | "war" | "western";

export async function getTvmazeCategoryBatch(
  category: TvmazeCategory,
  startPage: number,
  signal?: AbortSignal,
): Promise<{ shows: TvmazeShow[]; nextPage: number | null }> {
  // TVmaze exposes a paginated show catalogue, not a genre endpoint.
  // Scan pages until a useful batch is ready, then continue from the next page.
  const genreByCategory: Partial<Record<TvmazeCategory, string>> = {
    anime: "Animation",
    drama: "Drama",
    documentary: "Documentary",
    action: "Action", adventure: "Adventure", comedy: "Comedy", crime: "Crime",
    family: "Family", fantasy: "Fantasy", history: "History", horror: "Horror",
    music: "Music", mystery: "Mystery", romance: "Romance", "science-fiction": "Science-Fiction",
    sports: "Sports", thriller: "Thriller", war: "War", western: "Western",
  };
  const pageSize = 24;
  const maxPage = 20;
  const shows: TvmazeShow[] = [];
  let page = startPage;

  while (shows.length < pageSize && page <= maxPage) {
    let batch: TvmazeShow[];
    try {
      batch = await tvmazeFetch<TvmazeShow[]>(`/shows?page=${page}`, signal);
    } catch (error) {
      if (page > startPage || (error instanceof Error && error.message === "Aucun résultat TVmaze.")) break;
      throw error;
    }
    if (!batch.length) break;

    const genre = genreByCategory[category];
    const matches = batch.filter((show) => {
      if (!show?.id || !show.name || !(show.image?.original || show.image?.medium)) return false;
      if (genre) return show.genres?.includes(genre);
      if (category === "series") return show.type === "Scripted";
      return category === "all";
    });
    shows.push(...matches);
    page += 1;
    if (batch.length < 250) break;
  }

  return { shows: shows.slice(0, pageSize), nextPage: page <= maxPage ? page : null };
}

export const tvmazeDiscoveryQuery = () => queryOptions({
  queryKey: ["tvmaze-discovery-shelves"],
  queryFn: ({ signal }) => getTvmazeDiscoveryShows(signal),
  staleTime: 6 * 60 * 60 * 1000,
  gcTime: 24 * 60 * 60 * 1000,
  retry: 1,
});

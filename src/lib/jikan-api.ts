export type JikanAnime = {
  mal_id: number;
  url: string;
  title: string;
  title_english: string | null;
  title_japanese: string | null;
  synopsis: string | null;
  type: string | null;
  episodes: number | null;
  score: number | null;
  year: number | null;
  status: string | null;
  season: string | null;
  duration: string | null;
  images?: { jpg?: { image_url?: string | null; large_image_url?: string | null } };
  genres?: Array<{ mal_id: number; name: string }>;
  aired?: { string?: string | null };
};

type JikanResponse = { data: JikanAnime[] };

export type JikanCatalogKind = "popular" | "movies" | "series" | "airing" | "upcoming";

const API_BASE = "https://api.jikan.moe/v4";
const MIN_REQUEST_GAP_MS = 400;
let requestQueue: Promise<unknown> = Promise.resolve();
let lastRequestAt = 0;

function wait(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Serialize requests and stay below Jikan's public rate limit. */
async function requestJikan(path: string, signal?: AbortSignal): Promise<JikanResponse> {
  const task = requestQueue.then(async () => {
    const gap = MIN_REQUEST_GAP_MS - (Date.now() - lastRequestAt);
    if (gap > 0) await wait(gap);
    let response: Response | null = null;
    for (let attempt = 0; attempt < 3; attempt += 1) {
      if (signal?.aborted) throw new DOMException("Request aborted", "AbortError");
      response = await fetch(`${API_BASE}${path}`, {
        headers: { Accept: "application/json" },
        signal,
      });
      lastRequestAt = Date.now();
      if (response.status !== 429) break;
      const retryAfter = Number(response.headers.get("Retry-After"));
      await wait(Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter * 1000 : 1600 * (attempt + 1));
    }
    if (!response?.ok) {
      throw new Error(response?.status === 429
        ? "Jikan est temporairement limité. Réessayez dans quelques instants."
        : `Jikan API indisponible (HTTP ${response?.status ?? "?"}).`);
    }
    return (await response.json()) as JikanResponse;
  });
  requestQueue = task.then(() => undefined, () => undefined);
  return task;
}

export async function fetchJikanCatalog(
  kind: JikanCatalogKind,
  query = "",
  signal?: AbortSignal,
): Promise<JikanAnime[]> {
  const normalizedQuery = query.trim();
  let path: string;
  if (normalizedQuery.length >= 2) {
    const params = new URLSearchParams({
      q: normalizedQuery,
      limit: "18",
      order_by: "popularity",
      sort: "asc",
      sfw: "true",
    });
    path = `/anime?${params.toString()}`;
  } else {
    const endpoints: Record<JikanCatalogKind, string> = {
      popular: "/top/anime?filter=bypopularity&limit=18",
      movies: "/top/anime?type=movie&limit=18",
      series: "/top/anime?type=tv&limit=18",
      airing: "/seasons/now?limit=18",
      upcoming: "/seasons/upcoming?limit=18",
    };
    path = endpoints[kind];
  }
  const response = await requestJikan(path, signal);
  return response.data ?? [];
}

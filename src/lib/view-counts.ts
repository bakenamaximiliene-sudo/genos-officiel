import type { QueryClient } from "@tanstack/react-query";

export const VIEW_QUERY_KEYS = ["content", "contents", "personalized-contents", "home-stream", "home-feed", "profile-publications", "studio-movie-box", "movie-box-highlights", "movie-box-drama-show"];

export function updateViewData(data: unknown, id: number, count: number): unknown {
  if (Array.isArray(data)) return data.map((item) => updateViewData(item, id, count));
  if (!data || typeof data !== "object") return data;
  const row = data as Record<string, unknown>;
  const next = { ...row };
  if (row['id'] === id) {
    if ("viewsCount" in row) next['viewsCount'] = count;
    if ("views_count" in row) next['views_count'] = count;
  }
  for (const key of ["pages", "items", "content", "item"]) {
    if (key in row) next[key] = updateViewData(row[key], id, count);
  }
  return next;
}

export function syncViewCount(client: QueryClient, id: number, count: number) {
  for (const key of VIEW_QUERY_KEYS) {
    client.setQueriesData({ queryKey: [key] }, (old: unknown) => updateViewData(old, id, count));
  }
}
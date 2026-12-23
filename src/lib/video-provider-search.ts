import { searchCommonsVideos } from "@/lib/open-cinema-api";

export type ProviderVideo = {
  id: string;
  title: string;
  provider: string;
  playbackUrl: string;
  playbackMode: "direct" | "embed";
  thumbnailUrl: string | null;
  sourceUrl: string;
  license: string;
  attribution: string;
};

type ProviderSearchResult = { videos: ProviderVideo[]; errors: string[] };

async function jsonFetch(url: string, signal?: AbortSignal) {
  const response = await fetch(url, { signal, headers: { Accept: "application/json" } });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.json();
}

async function searchNasa(query: string, signal?: AbortSignal): Promise<ProviderVideo[]> {
  const params = new URLSearchParams({ q: query, media_type: "video", page_size: "8" });
  const data = await jsonFetch(`https://images-api.nasa.gov/search?${params}`, signal);
  const items = (data.collection?.items ?? []).slice(0, 4);
  const found = await Promise.all(items.map(async (item: any) => {
    const nasaId = item.data?.[0]?.nasa_id;
    if (!nasaId) return null;
    try {
      const assets = await jsonFetch(`https://images-api.nasa.gov/asset/${encodeURIComponent(nasaId)}`, signal);
      const hrefs: string[] = (assets.collection?.items ?? []).map((asset: any) => String(asset.href ?? ""));
      const media = hrefs.find((href) => /\.mp4(?:$|\?)/i.test(href));
      if (!media) return null;
      return {
        id: nasaId, title: String(item.data?.[0]?.title ?? nasaId), provider: "NASA",
        playbackUrl: media, playbackMode: "direct" as const,
        thumbnailUrl: item.links?.find((link: any) => link.rel === "preview")?.href ?? null,
        sourceUrl: `https://images.nasa.gov/details/${encodeURIComponent(nasaId)}`,
        license: "NASA media — vérifier les crédits et éléments tiers",
        attribution: String(item.data?.[0]?.center ?? "NASA"),
      };
    } catch { return null; }
  }));
  return found.filter(Boolean) as ProviderVideo[];
}

async function searchLibraryOfCongress(query: string, signal?: AbortSignal): Promise<ProviderVideo[]> {
  const params = new URLSearchParams({ q: query, fo: "json", c: "8" });
  const data = await jsonFetch(`https://www.loc.gov/film-and-videos/?${params}`, signal);
  const items = (data.results ?? []).slice(0, 4);
  const found = await Promise.all(items.map(async (item: any) => {
    if (!item.id) return null;
    try {
      const itemUrl = String(item.id).replace(/^http:/, "https:").replace(/\/$/, "");
      const detail = await jsonFetch(`${itemUrl}/?fo=json`, signal);
      const resources = detail.resources ?? [];
      if (detail.item?.download_restricted === true) return null;
      const candidates: any[] = [];
      const walk = (value: any) => {
        if (!value || typeof value !== "object") return;
        if (Array.isArray(value)) { value.forEach(walk); return; }
        for (const [key, child] of Object.entries(value)) {
          if (typeof child === "string" && /^(video|video_stream|url|download|filename)$/i.test(key) && /^https:\/\//.test(child) && /\.(mp4|m3u8|mov)(?:$|\?)/i.test(child)) candidates.push({ key, url: child });
          else if (child && typeof child === "object") walk(child);
        }
      };
      walk(resources); walk(detail.item ?? {});
      const media = candidates.find((candidate) => candidate.key === "video_stream")?.url ?? candidates[0]?.url;
      if (!media) return null;
      return {
        id: String(item.id), title: String(item.title ?? detail.item?.title ?? "Library of Congress video"),
        provider: "Library of Congress", playbackUrl: media, playbackMode: "direct" as const,
        thumbnailUrl: item.image ?? null, sourceUrl: itemUrl,
        license: "Conditions à vérifier sur la fiche de l’archive",
        attribution: "Library of Congress",
      };
    } catch { return null; }
  }));
  return found.filter(Boolean) as ProviderVideo[];
}

async function searchPeerTube(query: string, signal?: AbortSignal): Promise<ProviderVideo[]> {
  const instances = ["https://peertube2.cpy.re"];
  const results = await Promise.all(instances.map(async (instance) => {
    try {
      const params = new URLSearchParams({ search: query, count: "8", sort: "-match" });
      const data = await jsonFetch(`${instance}/api/v1/search/videos?${params}`, signal);
      return (data.data ?? []).map((item: any) => {
        const uuid = String(item.uuid ?? "");
        if (!uuid) return null;
        const embedPath = String(item.embedPath ?? `/videos/embed/${uuid}`);
        return {
          id: uuid, title: String(item.name ?? "PeerTube video"), provider: "PeerTube",
          playbackUrl: new URL(embedPath, instance).toString(), playbackMode: "embed" as const,
          thumbnailUrl: item.thumbnailPath ? new URL(item.thumbnailPath, instance).toString() : null,
          sourceUrl: String(item.url ?? new URL(`/videos/watch/${uuid}`, instance).toString()),
          license: String(item.licence?.label ?? "Licence à vérifier"),
          attribution: String(item.account?.displayName ?? item.channel?.displayName ?? "Créateur PeerTube"),
        };
      }).filter(Boolean);
    } catch { return []; }
  }));
  return results.flat() as ProviderVideo[];
}

export async function searchAllVideoProviders(query: string, signal?: AbortSignal): Promise<ProviderSearchResult> {
  const providers = await Promise.allSettled([
    searchCommonsVideos(query, signal).then((items) => items.map((item) => ({
      id: String(item.pageId), title: item.title, provider: "Wikimedia Commons",
      playbackUrl: item.fileUrl, playbackMode: "direct" as const, thumbnailUrl: item.thumbnailUrl,
      sourceUrl: item.descriptionUrl, license: item.license, attribution: item.artist,
    }))),
    searchPeerTube(query, signal),
    searchNasa(query, signal),
    searchLibraryOfCongress(query, signal),
  ]);
  const names = ["Wikimedia Commons", "PeerTube", "NASA", "Library of Congress"];
  const videos: ProviderVideo[] = [];
  const errors: string[] = [];
  providers.forEach((result, index) => {
    if (result.status === "fulfilled") videos.push(...result.value);
    else errors.push(names[index]);
  });
  const unique = new Map<string, ProviderVideo>();
  for (const video of videos) unique.set(`${video.provider}:${video.id}`, video);
  return { videos: [...unique.values()], errors };
}

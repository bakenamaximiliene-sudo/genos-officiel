export type CommonsVideo = {
  pageId: number;
  title: string;
  fileUrl: string;
  thumbnailUrl: string | null;
  descriptionUrl: string;
  license: string;
  licenseUrl: string | null;
  artist: string;
  credit: string;
  attributionRequired: boolean;
  width: number | null;
  height: number | null;
};

type CommonsApiResponse = {
  query?: {
    pages?: Array<{
      pageid: number;
      title: string;
      imageinfo?: Array<{
        url?: string;
        thumburl?: string;
        mime?: string;
        width?: number;
        height?: number;
        extmetadata?: Record<string, { value?: string }>;
      }>;
    }>;
  };
};

function plainMetadata(value?: string): string {
  return (value ?? "").replace(/<[^>]*>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/\s+/g, " ").trim();
}

export async function searchCommonsVideos(search = "", signal?: AbortSignal): Promise<CommonsVideo[]> {
  const params = new URLSearchParams({
    action: "query",
    format: "json",
    formatversion: "2",
    origin: "*",
    generator: "search",
    gsrnamespace: "6",
    gsrlimit: "24",
    gsrsearch: [search.trim(), "filetype:video"].filter(Boolean).join(" "),
    prop: "imageinfo",
    iiprop: "url|extmetadata|mime",
    iiurlwidth: "480",
  });
  const response = await fetch(`https://commons.wikimedia.org/w/api.php?${params.toString()}`, {
    ...(signal ? { signal } : {}),
    headers: { Accept: "application/json" },
  });
  if (!response.ok) throw new Error("Le catalogue Wikimedia Commons est momentanément indisponible.");
  const payload = await response.json() as CommonsApiResponse;
  return (payload.query?.pages ?? []).flatMap((page) => {
    const info = page.imageinfo?.[0];
    if (!info?.url || !info.mime?.startsWith("video/")) return [];
    const metadata = info.extmetadata ?? {};
    const license = plainMetadata(metadata["LicenseShortName"]?.value);
    if (!license || !/(CC\s?BY|CC0|Creative Commons|Public domain|GNU Free Documentation|Free Art License|Art Libre)/i.test(license)) return [];
    return [{
      pageId: page.pageid,
      title: page.title.replace(/^File:/, "").replace(/\.[^.]+$/, "").replace(/_/g, " "),
      fileUrl: info.url,
      thumbnailUrl: info.thumburl ?? null,
      descriptionUrl: `https://commons.wikimedia.org/wiki/${encodeURIComponent(page.title.replace(/ /g, "_"))}`,
      license,
      licenseUrl: metadata["LicenseUrl"]?.value ?? null,
      artist: plainMetadata(metadata["Artist"]?.value) || "Auteur indiqué sur Wikimedia Commons",
      credit: plainMetadata(metadata["Credit"]?.value),
      attributionRequired: plainMetadata(metadata["AttributionRequired"]?.value).toLowerCase() === "true",
      width: info.width ?? null,
      height: info.height ?? null,
    }];
  });
}

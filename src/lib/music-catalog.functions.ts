import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const searchSchema = z.object({
  provider: z.enum(["musicbrainz", "jamendo", "freesound"]),
  query: z.string().trim().min(1).max(120),
});

type MusicResult = {
  id: string;
  title: string;
  artist: string;
  duration: number | null;
  previewUrl: string | null;
  imageUrl: string | null;
  licenseUrl: string | null;
  attribution: string;
  source: "musicbrainz" | "jamendo" | "freesound";
};

const allowedLicense = (url: string | null | undefined) => {
  if (!url) return false;
  return /creativecommons\.org\/(licenses\/by\/(2\.0|3\.0|4\.0)|publicdomain\/zero\/1\.0)/i.test(url);
};

export const searchMusicCatalog = createServerFn({ method: "GET" })
  .inputValidator((value: unknown) => searchSchema.parse(value))
  .handler(async ({ data }): Promise<{ results: MusicResult[]; configured: boolean; notice: string | null }> => {
    const query = data.query;
    if (data.provider === "musicbrainz") {
      const response = await fetch(
        `https://musicbrainz.org/ws/2/recording/?query=${encodeURIComponent(query)}&fmt=json&limit=15`,
        { headers: { "User-Agent": "GENOS/1.0 (music discovery)" } },
      );
      if (!response.ok) throw new Error("Recherche MusicBrainz indisponible.");
      const payload = await response.json() as { recordings?: Array<{ id: string; title: string; length?: number; "artist-credit"?: Array<{ name?: string; artist?: { name?: string } }> }> };
      return {
        configured: true,
        notice: "MusicBrainz fournit des métadonnées, pas les fichiers audio ni les droits musicaux.",
        results: (payload.recordings ?? []).map((item) => ({
          id: item.id,
          title: item.title,
          artist: (item["artist-credit"] ?? []).map((credit) => credit.name ?? credit.artist?.name ?? "").filter(Boolean).join(""),
          duration: item.length ? Math.round(item.length / 1000) : null,
          previewUrl: null,
          imageUrl: null,
          licenseUrl: null,
          attribution: "Métadonnées MusicBrainz",
          source: "musicbrainz",
        })),
      };
    }

    if (data.provider === "jamendo") {
      const clientId = process.env["JAMENDO_CLIENT_ID"];
      if (!clientId) return { results: [], configured: false, notice: "JAMENDO_CLIENT_ID doit être ajouté aux variables d’environnement du serveur. Aucun secret n’est exposé au navigateur." };
      const baseParams = {
        client_id: clientId,
        format: "json",
        limit: "25",
        audioformat: "mp31",
        include: "licenses",
        imagesize: "300",
      };
      const makeUrl = (field: "namesearch" | "artist_name") => {
        const url = new URL("https://api.jamendo.com/v3.0/tracks/");
        url.search = new URLSearchParams({ ...baseParams, [field]: query }).toString();
        return url;
      };
      const [titleResponse, artistResponse] = await Promise.all([
        fetch(makeUrl("namesearch")),
        fetch(makeUrl("artist_name")),
      ]);
      if (!titleResponse.ok || !artistResponse.ok) throw new Error("Catalogue Jamendo indisponible.");
      type JamendoTrack = { id: string; name: string; artist_name: string; duration?: number; audio?: string; image?: string; license_ccurl?: string; audiodownload_allowed?: boolean };
      const [titlePayload, artistPayload] = await Promise.all([
        titleResponse.json() as Promise<{ results?: JamendoTrack[] }>,
        artistResponse.json() as Promise<{ results?: JamendoTrack[] }>,
      ]);
      const mergedTracks = new Map<string, JamendoTrack>();
      for (const track of [...(titlePayload.results ?? []), ...(artistPayload.results ?? [])]) {
        mergedTracks.set(track.id, track);
      }
      const tracks = [...mergedTracks.values()].filter((track) => allowedLicense(track.license_ccurl));
      return {
        configured: true,
        notice: "Seuls les titres sous CC BY 4.0 ou CC0 sont proposés ici. Vérifiez la licence et les conditions Jamendo avant toute publication.",
        results: tracks.map((track) => ({
          id: track.id,
          title: track.name,
          artist: track.artist_name,
          duration: track.duration ?? null,
          previewUrl: track.audio ?? null,
          imageUrl: track.image ?? null,
          licenseUrl: track.license_ccurl ?? null,
          attribution: `${track.name} — ${track.artist_name} (Jamendo; licence à créditer)`,
          source: "jamendo",
        })),
      };
    }

    const token = process.env["FREESOUND_API_KEY"];
    if (!token) return { results: [], configured: false, notice: "FREESOUND_API_KEY doit être ajouté aux variables d’environnement du serveur. Aucun secret n’est exposé au navigateur." };
    const url = new URL("https://freesound.org/apiv2/search/text/");
    url.search = new URLSearchParams({
      query,
      fields: "id,name,username,duration,license,previews",
      page_size: "20",
      token,
    }).toString();
    const response = await fetch(url);
    if (!response.ok) throw new Error("Catalogue Freesound indisponible.");
    const payload = await response.json() as { results?: Array<{ id: number; name: string; username: string; duration?: number; license?: string; previews?: { "preview-hq-mp3"?: string; "preview-lq-mp3"?: string } }> };
    const sounds = (payload.results ?? []).filter((sound) => allowedLicense(sound.license));
    return {
      configured: true,
      notice: "Seuls les bruitages CC BY 4.0 ou CC0 sont proposés. Le nom de l’auteur et la licence doivent rester visibles dans les crédits.",
      results: sounds.map((sound) => ({
        id: String(sound.id),
        title: sound.name,
        artist: sound.username,
        duration: sound.duration ? Math.round(sound.duration) : null,
        previewUrl: sound.previews?.["preview-hq-mp3"] ?? sound.previews?.["preview-lq-mp3"] ?? null,
        imageUrl: null,
        licenseUrl: sound.license ?? null,
        attribution: `${sound.name} — ${sound.username} (Freesound; attribution requise)`,
        source: "freesound",
      })),
    };
  });

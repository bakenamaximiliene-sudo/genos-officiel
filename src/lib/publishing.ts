export function publicationFields(
  title: string,
  synopsis: string,
  type: string,
  url: string,
  posterUrl?: string | null,
) {
  if (!title.trim()) throw new Error("Un titre est requis.");
  if (!url) throw new Error("Ajoutez une photo ou une vidéo.");

  return {
    title: title.trim(),
    synopsis: synopsis.trim(),
    content_type: type,
    status: "published" as const,
    rights_confirmed: true,
    published_at: new Date().toISOString(),
    ...(type === "post"
      ? { image_url: url, poster_path: url }
      : {
          playback_url: url,
          ...(posterUrl ? { poster_path: posterUrl } : {}),
        }),
  };
}

import { FileButton } from "@/components/genos/file-button";
import { MediaPrepublishEditor } from "@/components/genos/media-prepublish-editor";
import { useEffect, useState, type FormEvent } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Upload, LoaderCircle, SlidersHorizontal } from "lucide-react";
import { Shell, PageHeading, seo } from "@/components/genos/ui";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/use-auth";
import { myProfileQuery } from "@/lib/genos-api";
import { uploadMedia } from "@/lib/social-api";
import { publicationFields } from "@/lib/publishing";
import { supabase } from "@/integrations/supabase/client";
import { translateText, useLanguage } from "@/lib/language";

export const Route = createFileRoute("/publish")({
  head: () =>
    seo(
      tr("Publier une création") + " — GENOS",
      tr(tr("Publiez vos photos, vidéos et créations sur GENOS.")),
    ),
  component: Publish,
});

function Publish() {
  const { user } = useAuth();
  const { language } = useLanguage();
  const tr = (value: string) => translateText(language, value);
  const mine = useQuery(myProfileQuery(user?.id ?? null));
  const client = useQueryClient();
  const navigate = useNavigate();
  const [file, setFile] = useState<File | null>(null);
  const [bannerFile, setBannerFile] = useState<File | null>(null);
  const [preview, setPreview] = useState("");
  const [bannerPreview, setBannerPreview] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [short, setShort] = useState(false);
  const [busy, setBusy] = useState(false);
  const [editorOpen, setEditorOpen] = useState(false);
  const [audioCredits, setAudioCredits] = useState<string[]>([]);
  const [error, setError] = useState("");
  const isLongVideo = Boolean(file?.type.startsWith("video/") && !short);

  useEffect(() => {
    if (!file) {
      setPreview("");
      return;
    }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  useEffect(() => {
    if (!bannerFile) {
      setBannerPreview("");
      return;
    }
    const url = URL.createObjectURL(bannerFile);
    setBannerPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [bannerFile]);

  async function publish(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!file || !mine.data || !user) return;

    setBusy(true);
    setError("");
    try {
      if (file.size > 200 * 1024 * 1024) {
        throw new Error(tr("Le fichier dépasse 200 Mo."));
      }
      if (!file.type.startsWith("image/") && !file.type.startsWith("video/")) {
        throw new Error(tr("Choisissez une photo ou une vidéo."));
      }
      if (isLongVideo && bannerFile) {
        const allowedBannerTypes = new Set([
          "image/jpeg",
          "image/png",
          "image/webp",
        ]);
        if (!allowedBannerTypes.has(bannerFile.type)) {
          throw new Error(tr("La bannière doit être une image JPG, PNG ou WebP."));
        }
        if (bannerFile.size > 5 * 1024 * 1024) {
          throw new Error(tr("La bannière ne peut pas dépasser 5 Mo."));
        }
      }

      const url = await uploadMedia(user.id, file, "publications");
      const posterUrl =
        isLongVideo && bannerFile
          ? await uploadMedia(user.id, bannerFile, "publication-banners")
          : null;
      const type = file.type.startsWith("image/")
        ? "post"
        : short
          ? "short"
          : "video";
      const creditedDescription = audioCredits.length
        ? `${description.trim()}\n\nCrédits audio : ${audioCredits.join(" ; ")}`
        : description;
      const fields = publicationFields(
        title,
        creditedDescription,
        type,
        url,
        posterUrl,
      );
      const { data: content, error: insertError } = await supabase
        .from("published_contents")
        .insert({
          ...fields,
          creator_profile_id: mine.data.id,
          slug: `creation-${crypto.randomUUID()}`,
        })
        .select("id")
        .single();
      if (insertError || !content) {
        throw new Error(tr("Publication impossible."));
      }

      await client.invalidateQueries();
      if (type === "short") {
        void navigate({ to: "/shorts", search: { contentId: content.id } });
      } else {
        void navigate({
          to: "/content/$id",
          params: { id: String(content.id) },
        });
      }
    } catch (submitError) {
      setError(
        submitError instanceof Error
          ? submitError.message
          : tr("Publication impossible."),
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <Shell>
      {editorOpen && file?.type.startsWith("video/") && (
        <MediaPrepublishEditor
          file={file}
          onCancel={() => setEditorOpen(false)}
          onApply={(editedFile, credits) => {
            setFile(editedFile);
            setAudioCredits(credits);
            setEditorOpen(false);
          }}
        />
      )}
      <section className="shell py-12">
        <PageHeading
          eyebrow={tr("Votre espace")}
          title={tr("Publier une création")}
          description={tr("Photos, vidéos et nouvelles histoires.")}
        />
        {!user ? (
          <Button asChild>
            <Link to="/sign-in">Se connecter pour publier</Link>
          </Button>
        ) : !mine.data ? (
          <Button asChild>
            <Link to="/onboarding">Créer mon profil</Link>
          </Button>
        ) : (
          <form className="max-w-2xl space-y-6" onSubmit={publish}>
            <label className="block rounded-lg border border-dashed p-6">
              <span className="mb-4 flex items-center gap-2">
                <Upload />
                Photo ou vidéo
              </span>
              <FileButton required variant="default" label={tr("Ajouter une photo ou une vidéo")} accept="image/*,video/*" onFile={(f) => { setFile(f); setBannerFile(null); setShort(false); setAudioCredits([]); setEditorOpen(Boolean(f?.type.startsWith("video/"))); }} />
            </label>

            {preview &&
              (file?.type.startsWith("video/") ? (
                <video
                  src={preview}
                  controls
                  playsInline
                  className="max-h-96 w-full rounded-xl bg-black"
                />
              ) : (
                <img
                  src={preview}
                  alt={tr("Aperçu de votre création")}
                  className="max-h-96 w-full rounded-xl object-contain"
                />
              ))}

            {file?.type.startsWith("video/") && (
              <Button type="button" variant="outline" onClick={() => setEditorOpen(true)} className="w-full">
                <SlidersHorizontal /> Modifier la vidéo et ajouter un son
              </Button>
            )}

            <label className="block">
              Titre
              <input
                required
                maxLength={120}
                className="genos-input mt-2"
                value={title}
                onChange={(event) => setTitle(event.target.value)}
              />
            </label>
            <label className="block">
              Description
              <textarea
                maxLength={4000}
                className="genos-input mt-2 h-28 py-3"
                value={description}
                onChange={(event) => setDescription(event.target.value)}
              />
            </label>

            {file?.type.startsWith("video/") && (
              <>
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={short}
                    onChange={(event) => setShort(event.target.checked)}
                  />
                  Publier dans Shorts
                </label>

                {isLongVideo && (
                  <div className="space-y-3 rounded-2xl border border-white/10 bg-white/[.025] p-4">
                    <label className="block">
                      <span className="font-medium">
                        Ajouter une bannière (facultatif)
                      </span>
                      <FileButton className="mt-3" label={tr("Ajouter une bannière")} accept="image/jpeg,image/png,image/webp" onFile={setBannerFile} />
                    </label>
                    <p className="text-xs text-muted-foreground">
                      Elle servira d’image de couverture de la vidéo dans le
                      fil. JPG, PNG ou WebP, 5 Mo maximum.
                    </p>
                    {bannerPreview && (
                      <img
                        src={bannerPreview}
                        alt="Aperçu de la bannière vidéo"
                        className="aspect-video w-full rounded-xl object-cover"
                      />
                    )}
                  </div>
                )}
              </>
            )}

            {error && (
              <p role="alert" className="text-destructive">
                {error}
              </p>
            )}
            <Button disabled={busy || !file}>
              {busy ? (
                <LoaderCircle className="animate-spin" />
              ) : (
                <Upload />
              )}
              {busy ? "Publication…" : "Publier maintenant"}
            </Button>
          </form>
        )}
      </section>
    </Shell>
  );
}

import { useRef, useState, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Camera, ImagePlus, LoaderCircle, Pencil, Upload } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { useAuth } from "@/hooks/use-auth";
import { saveMyProfileMedia } from "@/lib/genos-api";
import { contentsQuery, uploadMedia } from "@/lib/social-api";

type MediaKind = "avatar" | "banner";

export function ProfileMediaPicker({
  kind,
  profileId,
  children,
  className = "",
}: {
  kind: MediaKind;
  profileId: number;
  children: ReactNode;
  className?: string;
}) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const fileInput = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [showGallery, setShowGallery] = useState(false);
  const [saving, setSaving] = useState(false);
  const media = useQuery({
    ...contentsQuery({ creator: profileId, limit: 60, sort: "new" }, user?.id ?? null),
    enabled: open && showGallery,
  });

  const label = kind === "avatar" ? "photo de profil" : "bannière";
  const candidates = (media.data ?? [])
    .map((item) => ({ url: item.imageUrl || item.posterUrl, title: item.title }))
    .filter((item): item is { url: string; title: string } => Boolean(item.url));

  async function persist(url: string) {
    if (!user) return;
    const update = kind === "avatar" ? { avatarUrl: url } : { bannerUrl: url };
    await saveMyProfileMedia(user.id, update);
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["my-profile"] }),
      queryClient.invalidateQueries({ queryKey: ["public-profile"] }),
    ]);
    toast.success(`Votre ${label} a été mise à jour.`);
    setOpen(false);
    setShowGallery(false);
  }

  async function chooseGalleryImage(url: string) {
    setSaving(true);
    try {
      await persist(url);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Enregistrement impossible.");
    } finally {
      setSaving(false);
    }
  }

  async function uploadImage(file?: File) {
    if (!file || !user) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      toast.error("Choisissez une image JPEG, PNG ou WebP.");
      return;
    }
    if (file.size > 12 * 1024 * 1024) {
      toast.error("L’image doit faire 12 Mo maximum.");
      return;
    }

    setSaving(true);
    try {
      const url = await uploadMedia(user.id, file, kind === "avatar" ? "avatars" : "banners");
      await persist(url);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Importation impossible.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <button
        type="button"
        className={`group relative ${className}`}
        onClick={() => setOpen(true)}
        aria-label={`Modifier la ${label}`}
      >
        {children}
        <span className="absolute bottom-2 right-2 inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-black/75 px-2.5 py-1.5 text-[10px] font-semibold text-white shadow-lg transition sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-visible:opacity-100">
          <Pencil size={12} />
          Modifier
        </span>
      </button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[85dvh] overflow-y-auto">
          <DialogTitle className="flex items-center gap-2">
            {kind === "avatar" ? <Camera size={18} /> : <ImagePlus size={18} />}
            Modifier ma {label}
          </DialogTitle>
          <p className="text-sm text-muted-foreground">
            Importez une nouvelle image ou choisissez une image déjà publiée sur votre profil.
          </p>
          <input
            ref={fileInput}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="hidden"
            onChange={(event) => {
              const file = event.currentTarget.files?.[0];
              event.currentTarget.value = "";
              void uploadImage(file);
            }}
          />
          <div className="mt-2 flex flex-wrap gap-2">
            <Button type="button" disabled={saving} onClick={() => fileInput.current?.click()}>
              {saving ? <LoaderCircle className="animate-spin" /> : <Upload />}
              Importer une image
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={saving}
              onClick={() => setShowGallery((value) => !value)}
            >
              <ImagePlus />
              Choisir dans mes publications
            </Button>
          </div>
          {showGallery && (
            <div className="mt-4">
              <h3 className="mb-3 text-sm font-semibold">Galerie de mes publications</h3>
              {media.isLoading ? (
                <div className="grid grid-cols-3 gap-2">
                  {Array.from({ length: 6 }, (_, index) => (
                    <div key={index} className="aspect-square animate-pulse rounded-xl bg-muted" />
                  ))}
                </div>
              ) : media.isError ? (
                <p className="text-sm text-destructive">Impossible de charger vos publications.</p>
              ) : candidates.length ? (
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {candidates.map((item, index) => (
                    <button
                      key={`${item.url}-${index}`}
                      type="button"
                      disabled={saving}
                      onClick={() => void chooseGalleryImage(item.url)}
                      className="group relative aspect-square overflow-hidden rounded-xl border border-border bg-muted text-left disabled:opacity-60"
                      aria-label={`Choisir l’image de ${item.title}`}
                    >
                      <img
                        src={item.url}
                        alt=""
                        className="h-full w-full object-cover transition group-hover:scale-105"
                      />
                      <span className="absolute inset-x-0 bottom-0 truncate bg-black/65 px-2 py-1.5 text-[10px] text-white">
                        {item.title}
                      </span>
                    </button>
                  ))}
                </div>
              ) : (
                <p className="rounded-xl border border-border bg-muted/40 p-4 text-sm text-muted-foreground">
                  Publiez d’abord une image ou une affiche pour la retrouver ici.
                </p>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}

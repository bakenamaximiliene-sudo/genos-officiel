import { useEffect, useState } from "react";
import { Check, Download, LoaderCircle } from "lucide-react";
import { toast } from "sonner";
import {
  isOfflinePostSaved,
  isOfflineVideoSaved,
  saveOfflinePost,
  saveOfflineVideo,
} from "@/lib/offline-library";
import type { ContentItem } from "@/lib/social-api";

export function OfflineSaveButton({
  item,
  userId,
  className = "reference-feed-action",
}: {
  item: ContentItem;
  userId: string;
  className?: string;
}) {
  const [loading, setLoading] = useState(false);
  const [saved, setSaved] = useState(false);
  const isVideo = Boolean(item.playbackUrl);

  useEffect(() => {
    let active = true;
    const check = isVideo
      ? isOfflineVideoSaved(userId, item.id)
      : isOfflinePostSaved(userId, item.id);
    void check.then((value) => { if (active) setSaved(value); }).catch(() => undefined);
    return () => { active = false; };
  }, [isVideo, item.id, userId]);

  async function save() {
    if (loading || saved) return;
    setLoading(true);
    try {
      if (isVideo && item.playbackUrl) {
        await saveOfflineVideo({
          userId,
          contentId: item.id,
          title: item.title,
          sourceUrl: item.playbackUrl,
          posterUrl: item.posterUrl || item.imageUrl,
        });
      } else {
        await saveOfflinePost({
          userId,
          contentId: item.id,
          snapshot: {
            title: item.title,
            synopsis: item.synopsis,
            creatorName: item.creatorName,
            creatorUsername: item.creatorUsername,
            contentType: item.contentType,
            imageUrl: item.imageUrl,
            posterUrl: item.posterUrl,
            publishedAt: item.publishedAt,
            viewsCount: item.viewsCount,
            likesCount: item.likesCount,
            commentsCount: item.commentsCount,
          },
        });
      }
      setSaved(true);
      toast.success(isVideo ? "Vidéo enregistrée hors ligne." : "Publication enregistrée hors ligne.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Enregistrement hors ligne impossible.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <button
      type="button"
      className={className}
      onClick={() => void save()}
      disabled={loading || saved}
      aria-label={saved ? "Enregistré hors ligne" : "Enregistrer hors ligne"}
      title={saved ? "Enregistré hors ligne" : "Enregistrer hors ligne"}
    >
      {loading ? <LoaderCircle size={18} className="animate-spin" /> : saved ? <Check size={18} /> : <Download size={18} />}
    </button>
  );
}

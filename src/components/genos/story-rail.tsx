import { useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, X, LoaderCircle, ImagePlus } from "lucide-react";
import { toast } from "sonner";
import { Avatar } from "@/components/genos/ui";
import { useAuth } from "@/hooks/use-auth";
import { myProfileQuery } from "@/lib/genos-api";
import { uploadMedia } from "@/lib/social-api";
import { supabase } from "@/integrations/supabase/client";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";

type StoryProfile = { id: number; username: string; display_name: string; avatar_url: string | null; is_verified: boolean };
type StoryRow = { id: number; profile_id: number; media_url: string; media_type: "image" | "video"; caption: string | null; expires_at: string; created_at: string; profile: StoryProfile | null };
type StoryGroup = { profile: StoryProfile; stories: StoryRow[] };

async function fetchActiveStories(): Promise<StoryRow[]> {
  const { data, error } = await (supabase as import("@supabase/supabase-js").SupabaseClient).from("stories")
    .select("id, profile_id, media_url, media_type, caption, expires_at, created_at, profile:profiles!stories_profile_id_fkey(id, username, display_name, avatar_url, is_verified)")
    .gt("expires_at", new Date().toISOString())
    .order("created_at", { ascending: true })
    .limit(500);
  if (error) throw error;
  return (data ?? []) as unknown as StoryRow[];
}

export function StoryRail() {
  const { user } = useAuth();
  const client = useQueryClient();
  const mine = useQuery(myProfileQuery(user?.id ?? null));
  const stories = useQuery({ queryKey: ["active-stories"], queryFn: fetchActiveStories, staleTime: 30_000, refetchInterval: 60_000 });
  const [selected, setSelected] = useState<{ group: StoryGroup; index: number } | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const [caption, setCaption] = useState("");
  const followed = useQuery({
    queryKey: ["story-followed-profiles", mine.data?.id],
    enabled: Boolean(mine.data?.id),
    queryFn: async () => {
      const { data, error } = await supabase.from("follows").select("followed_profile_id").eq("follower_profile_id", mine.data!.id);
      if (error) throw error;
      return new Set((data ?? []).map((row) => row.followed_profile_id));
    },
  });

  const groups = useMemo(() => {
    const map = new Map<number, StoryGroup>();
    for (const story of stories.data ?? []) {
      if (!story.profile) continue;
      const group = map.get(story.profile_id) ?? { profile: story.profile, stories: [] };
      group.stories.push(story);
      map.set(story.profile_id, group);
    }
    const ownId = mine.data?.id;
    const followedIds = followed.data ?? new Set<number>();
    const rows = [...map.values()];
    return rows.sort((a, b) => {
      if (a.profile.id === ownId) return -1;
      if (b.profile.id === ownId) return 1;
      const aFollowed = followedIds.has(a.profile.id);
      const bFollowed = followedIds.has(b.profile.id);
      if (aFollowed !== bFollowed) return aFollowed ? -1 : 1;
      return new Date(b.stories[b.stories.length - 1]?.created_at ?? 0).getTime() - new Date(a.stories[a.stories.length - 1]?.created_at ?? 0).getTime();
    });
  }, [stories.data, mine.data?.id, followed.data]);

  const openGroup = (group: StoryGroup) => setSelected({ group, index: 0 });
  const step = (direction: number) => {
    if (!selected) return;
    const next = selected.index + direction;
    if (next >= 0 && next < selected.group.stories.length) {
      setSelected({ ...selected, index: next });
      return;
    }
    const groupIndex = groups.findIndex((g) => g.profile.id === selected.group.profile.id);
    const nextGroup = groups[groupIndex + direction];
    if (nextGroup) setSelected({ group: nextGroup, index: direction > 0 ? 0 : nextGroup.stories.length - 1 });
    else setSelected(null);
  };

  async function publishStory(file?: File) {
    if (!file || !user || !mine.data) return;
    if (!file.type.startsWith("image/") && !file.type.startsWith("video/")) { toast.error("Choisissez une photo ou une vidéo."); return; }
    if (file.size > 50 * 1024 * 1024) { toast.error("Le fichier ne peut pas dépasser 50 Mo."); return; }
    setBusy(true);
    try {
      const mediaUrl = await uploadMedia(user.id, file, "stories");
      const { error } = await (supabase as import("@supabase/supabase-js").SupabaseClient).from("stories").insert({
        profile_id: mine.data.id,
        media_url: mediaUrl,
        media_type: file.type.startsWith("video/") ? "video" : "image",
        caption: caption.trim() || null,
      });
      if (error) throw error;
      await client.invalidateQueries({ queryKey: ["active-stories"] });
      setCreateOpen(false);
      setCaption("");
      toast.success("Votre story est publiée.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Publication de la story impossible.");
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  return (
    <>
      <section className="reference-section genos-story-section" aria-label="Stories">
        <div className="reference-section-heading"><h2>Stories</h2><span className="text-xs text-muted-foreground">Photos et vidéos · 24 h</span></div>
        <div className="flex gap-4 overflow-x-auto pb-2" style={{ scrollbarWidth: "none" }}>
          {user && mine.data && (
            <button type="button" onClick={() => setCreateOpen(true)} className="flex w-[68px] shrink-0 flex-col items-center gap-2 text-center">
              <span className="relative grid h-[62px] w-[62px] place-items-center rounded-full border-2 border-dashed border-amber-400/70 bg-amber-500/10">
                <Avatar name={mine.data.displayName} url={mine.data.avatarUrl} />
                <span className="absolute -bottom-1 -right-1 grid h-6 w-6 place-items-center rounded-full border-2 border-background bg-amber-500 text-black"><Plus size={15} /></span>
              </span>
              <span className="w-full truncate text-[11px] font-medium">Votre story</span>
            </button>
          )}
          {stories.isLoading && <div className="px-2 py-5 text-xs text-muted-foreground">Chargement des stories…</div>}
          {stories.isError && <button type="button" onClick={() => void stories.refetch()} className="text-xs text-amber-300">Stories indisponibles · Réessayer</button>}
          {groups.map((group) => (
            <button key={group.profile.id} type="button" onClick={() => openGroup(group)} className="flex w-[68px] shrink-0 flex-col items-center gap-2 text-center">
              <span className="grid h-[66px] w-[66px] place-items-center rounded-full bg-gradient-to-tr from-amber-500 via-orange-500 to-yellow-300 p-[3px]">
                <span className="grid h-full w-full place-items-center rounded-full border-[3px] border-background bg-background p-[2px]"><Avatar name={group.profile.display_name} url={group.profile.avatar_url} /></span>
              </span>
              <span className="w-full truncate text-[11px] font-medium">{group.profile.id === mine.data?.id ? "Vous" : group.profile.display_name}</span>
            </button>
          ))}
          {!stories.isLoading && !stories.isError && groups.length === 0 && !user && <p className="py-5 text-xs text-muted-foreground">Les stories des créateurs apparaîtront ici.</p>}
        </div>
      </section>

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-w-sm border-white/10 bg-[#111116] text-white">
          <DialogTitle>Ajouter à votre story</DialogTitle>
          <p className="text-sm text-zinc-400">Votre photo ou vidéo sera visible pendant 24 heures.</p>
          <textarea value={caption} onChange={(event) => setCaption(event.target.value)} maxLength={180} placeholder="Ajouter un texte…" className="min-h-20 w-full rounded-xl border border-white/10 bg-white/5 p-3 text-sm outline-none" />
          <input ref={fileRef} type="file" accept="image/*,video/*" className="hidden" onChange={(event) => void publishStory(event.target.files?.[0])} />
          <button type="button" disabled={busy} onClick={() => fileRef.current?.click()} className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 px-4 font-bold text-black disabled:opacity-60">
            {busy ? <LoaderCircle className="animate-spin" size={18} /> : <ImagePlus size={18} />}{busy ? "Publication…" : "Choisir une photo ou vidéo"}
          </button>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(selected)} onOpenChange={(open) => { if (!open) setSelected(null); }}>
        <DialogContent className="h-[min(88dvh,760px)] max-w-md overflow-hidden border-white/10 bg-black p-0 text-white [&>button]:z-20 [&>button]:text-white">
          <DialogTitle className="sr-only">Story</DialogTitle>
          {selected && (() => {
            const story = selected.group.stories[selected.index];
            if (!story) return null;
            return <div className="relative flex h-full min-h-[420px] flex-col bg-black">
              <div className="absolute inset-x-3 top-3 z-10 flex gap-1">{selected.group.stories.map((item, i) => <span key={item.id} className="h-1 flex-1 rounded-full bg-white/25"><span className="block h-full rounded-full bg-white" style={{ width: i <= selected.index ? "100%" : "0%" }} /></span>)}</div>
              <div className="absolute inset-x-4 top-7 z-10 flex items-center gap-2"><Avatar name={selected.group.profile.display_name} url={selected.group.profile.avatar_url} /><strong className="text-sm">{selected.group.profile.display_name}</strong><span className="text-xs text-white/60">{new Date(story.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</span><button type="button" className="ml-auto rounded-full bg-black/40 p-2" onClick={() => setSelected(null)} aria-label="Fermer"><X size={18} /></button></div>
              {story.media_type === "video" ? <video src={story.media_url} className="h-full w-full object-contain" controls autoPlay playsInline /> : <img src={story.media_url} alt={story.caption ?? "Story"} className="h-full w-full object-contain" />}
              {story.caption && <p className="absolute inset-x-4 bottom-5 z-10 rounded-xl bg-black/50 p-3 text-center text-sm">{story.caption}</p>}
              <button type="button" onClick={() => step(-1)} className="absolute inset-y-20 left-0 w-1/3" aria-label="Story précédente" />
              <button type="button" onClick={() => step(1)} className="absolute inset-y-20 right-0 w-1/3" aria-label="Story suivante" />
            </div>;
          })()}
        </DialogContent>
      </Dialog>
    </>
  );
}

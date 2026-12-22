import { FileButton } from "./file-button";
import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Plus, Sparkles, Upload, Play, ArrowUp, ArrowDown } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { generateVisual } from "@/lib/ai/studio.functions";
import { MIXED_GENRE, STUDIO_CATEGORIES, STUDIO_GENRES, resolveGenres, stylesFor } from "@/lib/studio-options";
import type { Database } from "@/integrations/supabase/types";

type Project = Database["public"]["Tables"]["projects"]["Row"];
type Scene = Database["public"]["Tables"]["scenes"]["Row"];

export async function uploadStudioFile(userId: string, projectId: string, file: File) {
  if (!file.size) throw new Error("Le fichier est vide.");
  if (file.size > 450 * 1024 * 1024) throw new Error("Le fichier dépasse la limite de 450 Mo.");
  const ext = file.name.split(".").pop()?.toLowerCase().replace(/[^a-z0-9]/g, "") || "bin";
  const path = `${userId}/studio/${projectId}/${crypto.randomUUID()}.${ext}`;
  const up = await supabase.storage.from("media").upload(path, file, { contentType: file.type });
  if (up.error) throw new Error("Fichier non téléversé.");
  const s = await supabase.storage.from("media").createSignedUrl(path, 60 * 60 * 24 * 365 * 10);
  if (!s.data) throw new Error("Lien du fichier indisponible.");
  return s.data.signedUrl;
}

type DraftChar = { name: string; description: string; mode: "ai" | "import"; file?: File };

export function NewProjectWizard({ userId, onCreated, initialDraft, initialStep = 1 }: { userId: string; onCreated: (id: string) => void; initialDraft?: { title: string; brief: string } | null; initialStep?: number }) {
  const client = useQueryClient();
  const visual = useServerFn(generateVisual);
  const [name, setName] = useState("");
  const [category, setCategory] = useState<string>("drama");
  const [style, setStyle] = useState<string>("3D");
  const [genres, setGenres] = useState<string[]>([]);
  const [brief, setBrief] = useState("");
  const [chars, setChars] = useState<DraftChar[]>([]);
  const [importedVideo, setImportedVideo] = useState<File | null>(null);
  const [importedCover, setImportedCover] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [step, setStep] = useState(initialStep);
  useEffect(() => {
    if (!initialDraft) return;
    setName(initialDraft.title.slice(0, 120));
    setBrief(initialDraft.brief.slice(0, 4000));
  }, [initialDraft]);
  const toggle = (g: string) => setGenres((cur) => (cur.includes(g) ? cur.filter((x) => x !== g) : [...cur, g]));
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const resolved = resolveGenres(genres);
      const { data, error } = await supabase.from("projects").insert({
        user_id: userId, title: name, kind: category, style, genres: genres.includes(MIXED_GENRE) ? [MIXED_GENRE, ...resolved] : resolved,
        subgenre: genres.includes(MIXED_GENRE) ? MIXED_GENRE : resolved.join(", "), brief, publication_title: name,
      }).select("id").single();
      if (error || !data) throw new Error(error?.message ?? "Projet non créé.");
      if (importedCover) {
        const coverUrl = await uploadStudioFile(userId, data.id, importedCover);
        const coverUpdate = await supabase.from("projects").update({ cover_url: coverUrl }).eq("id", data.id);
        if (coverUpdate.error) throw new Error(`Projet créé, mais couverture non enregistrée : ${coverUpdate.error.message}`);
      }
      if (importedVideo) {
        const videoUrl = await uploadStudioFile(userId, data.id, importedVideo);
        const videoUpdate = await supabase.from("projects").update({ final_video_url: videoUrl, pipeline_stage: "imported" }).eq("id", data.id);
        if (videoUpdate.error) throw new Error(`Projet créé, mais vidéo non rattachée : ${videoUpdate.error.message}`);
        const sceneInsert = await supabase.from("scenes").insert({
          project_id: data.id, user_id: userId, episode: 1, position: 0,
          title: "Vidéo importée", description: brief, dialogue: "", visual_prompt: brief, video_url: videoUrl,
        });
        if (sceneInsert.error) throw new Error(`Projet créé, mais scène importée non enregistrée : ${sceneInsert.error.message}`);
      }
      for (const c of chars.filter((c) => c.name.trim())) {
        const image_url = c.mode === "import" && c.file ? await uploadStudioFile(userId, data.id, c.file) : null;
        const { data: row } = await supabase.from("characters").insert({ project_id: data.id, user_id: userId, name: c.name.slice(0, 80), description: c.description, visual_prompt: c.description, image_url }).select("id").single();
        if (row && c.mode === "ai") void visual({ data: { target: "character", id: row.id } });
      }
      await client.invalidateQueries({ queryKey: ["studio-projects"] });
      onCreated(data.id);
    } catch (err) { toast.error(err instanceof Error ? err.message : "Projet non créé."); } finally { setBusy(false); }
  };
  return (
    <form className="space-y-5 border-t pt-6 lg:border-l lg:border-t-0 lg:pl-8 lg:pt-0" onSubmit={submit}>
      <h2 className="text-xl font-semibold">{initialStep === 3 ? "Importer un projet existant" : "Nouveau projet"}</h2>
      <div className="grid grid-cols-4 gap-2">{["Projet","Histoire","Médias","Personnages"].map((label,index)=><button type="button" key={label} onClick={()=>setStep(index+1)} className={`rounded-lg border px-2 py-2 text-xs ${step===index+1?"border-cyan-400 bg-cyan-400/10 text-cyan-200":"border-zinc-700 text-zinc-400"}`}><span className="block text-[10px]">Étape {index+1}</span>{label}</button>)}</div>
      {step===1 && <>
      <label className="block">Nom du projet<input required maxLength={120} className="genos-input mt-2" value={name} onChange={(e) => setName(e.target.value)} /></label>
      <fieldset><legend className="mb-2">Type de création</legend><div className="flex flex-wrap gap-2">{STUDIO_CATEGORIES.map((c) => <Button type="button" key={c.id} variant={category === c.id ? "default" : "outline"} onClick={() => { setCategory(c.id); setStyle(c.styles[0]); }}>{c.label}</Button>)}</div></fieldset>
      <fieldset><legend className="mb-2">Style visuel</legend><div className="flex flex-wrap gap-2">{stylesFor(category).map((s) => <Button type="button" key={s} variant={style === s ? "default" : "outline"} onClick={() => setStyle(s)}>{s}</Button>)}</div></fieldset>
      </>}
      {step===2 && <>
      <fieldset><legend className="mb-2">Genre (facultatif)</legend><div className="flex flex-wrap gap-2">{[...STUDIO_GENRES, MIXED_GENRE].map((g) => <Button type="button" key={g} aria-pressed={genres.includes(g)} variant={genres.includes(g) ? "default" : "outline"} onClick={() => toggle(g)}>{g === MIXED_GENRE ? "Mixte (tout)" : g}</Button>)}</div></fieldset>
      <label className="block">Votre idée<textarea required maxLength={4000} className="genos-input mt-2 h-28 py-3" value={brief} onChange={(e) => setBrief(e.target.value)} placeholder="Décrivez l'histoire, les personnages et ce qui doit se passer…" /></label>
      </>}      {step===3 && <fieldset className="space-y-3 rounded-lg border p-4">
        <legend className="px-1 font-semibold">Importer un projet existant (facultatif)</legend>
        <p className="text-sm text-muted-foreground">Ajoutez une vidéo déjà montée pour la retrouver dans votre Studio, modifier son titre, sa catégorie, son synopsis et sa couverture, puis la publier dans Movie Box.</p>
        <FileButton label={importedVideo ? `Vidéo : ${importedVideo.name}` : "Importer une vidéo (MP4, MOV ou WebM)"} accept="video/mp4,video/quicktime,video/webm" onFile={(f) => setImportedVideo(f ?? null)} />
        <FileButton label={importedCover ? `Couverture : ${importedCover.name}` : "Importer une couverture (facultatif)"} accept="image/png,image/jpeg,image/webp" onFile={(f) => setImportedCover(f ?? null)} />
        <p className="text-xs text-muted-foreground">La vidéo importée devient l’aperçu et la première scène du projet.</p>
      </fieldset>}      {step===4 && <fieldset className="space-y-3"><legend className="mb-2">Personnages (facultatif)</legend>
        {chars.map((c, i) => <div key={i} className="space-y-2 rounded-lg border p-3">
          <div className="flex gap-2"><Button type="button" size="sm" variant={c.mode === "ai" ? "default" : "outline"} onClick={() => setChars(chars.map((x, j) => j === i ? { ...x, mode: "ai" } : x))}><Sparkles />Créer avec l’IA</Button><Button type="button" size="sm" variant={c.mode === "import" ? "default" : "outline"} onClick={() => setChars(chars.map((x, j) => j === i ? { ...x, mode: "import" } : x))}><Upload />Importer</Button></div>
          <input aria-label="Nom du personnage" placeholder="Nom" maxLength={80} className="genos-input" value={c.name} onChange={(e) => setChars(chars.map((x, j) => j === i ? { ...x, name: e.target.value } : x))} />
          <textarea aria-label="Description du personnage" placeholder="Visage, vêtements, voix…" className="genos-input h-20 py-2" value={c.description} onChange={(e) => setChars(chars.map((x, j) => j === i ? { ...x, description: e.target.value } : x))} />
          {c.mode === "import" && <FileButton label="Ajouter l’image du personnage" accept="image/*" onFile={(f) => setChars(chars.map((x, j) => j === i ? (f ? { ...x, file: f } : x) : x))} />}
        </div>)}
        <Button type="button" variant="outline" onClick={() => setChars([...chars, { name: "", description: "", mode: "ai" }])}><Plus />Ajouter un personnage</Button>
      </fieldset>}
      <div className="flex flex-wrap justify-between gap-2 border-t border-zinc-800 pt-4">
        <Button type="button" variant="outline" disabled={step===1||busy} onClick={()=>setStep(s=>Math.max(1,s-1))}>Précédent</Button>
        {step<4 ? <Button type="button" disabled={step===1&&(!name.trim()||!category)||step===2&&!brief.trim()} onClick={()=>setStep(s=>Math.min(4,s+1))}>Continuer</Button> : <Button type="submit" disabled={busy || !name.trim() || !brief.trim()}><Plus />{busy ? "Création…" : "Créer le projet"}</Button>}
      </div>
    </form>
  );
}

export function CreationSteps({ project: p, scenes, userId, onSaved }: { project: Project; scenes: Scene[]; userId: string; onSaved: () => Promise<void> }) {
  const [pubTitle, setPubTitle] = useState(p.publication_title ?? p.title);
  const [introLyrics, setIntroLyrics] = useState(p.intro_lyrics);
  const [outroLyrics, setOutroLyrics] = useState(p.outro_lyrics);
  const [introAudio, setIntroAudio] = useState(p.intro_audio_url);
  const [outroAudio, setOutroAudio] = useState(p.outro_audio_url);
  const [duration, setDuration] = useState(p.target_duration);
  const [scenario, setScenario] = useState(p.synopsis || p.brief);
  const [episode, setEpisode] = useState(p.episode_number);
  const withVideo = scenes.filter((s) => s.video_url);
  const initial = p.montage_order.filter((id) => withVideo.some((s) => s.id === id));
  const [order, setOrder] = useState<string[]>([...initial, ...withVideo.map((s) => s.id).filter((id) => !initial.includes(id))]);
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState(false);
  const upload = async (file: File | undefined, set: (u: string) => void) => { if (!file) return; setBusy(true); try { set(await uploadStudioFile(userId, p.id, file)); } catch (e) { toast.error(e instanceof Error ? e.message : "Échec."); } finally { setBusy(false); } };
  const save = async () => {
    setBusy(true);
    const { error } = await supabase.from("projects").update({ publication_title: pubTitle, title: pubTitle || p.title, intro_lyrics: introLyrics, outro_lyrics: outroLyrics, intro_audio_url: introAudio, outro_audio_url: outroAudio, target_duration: duration, synopsis: scenario, episode_number: episode, montage_order: order, updated_at: new Date().toISOString() }).eq("id", p.id);
    setBusy(false);
    if (error) toast.error("Étapes non enregistrées."); else { toast.success("Enregistré."); await onSaved(); }
  };
  const move = (i: number, d: number) => { const n = [...order]; const j = i + d; if (j < 0 || j >= n.length) return; [n[i], n[j]] = [n[j]!, n[i]!]; setOrder(n); };
  const step = "rounded-lg border bg-card p-5 space-y-3";
  return (
    <div className="grid max-w-3xl gap-5">
      <section className={step}><h3 className="font-semibold">1. Titre de publication</h3><input maxLength={120} className="genos-input" value={pubTitle} onChange={(e) => setPubTitle(e.target.value)} /></section>
      <section className={step}><h3 className="font-semibold">2. Générique de début et de fin</h3>
        {([["Début", introLyrics, setIntroLyrics, introAudio, setIntroAudio], ["Fin", outroLyrics, setOutroLyrics, outroAudio, setOutroAudio]] as const).map(([label, lyr, setLyr, audio, setAudio]) => <div key={label} className="space-y-2">
          <label className="block">Paroles du générique de {label.toLowerCase()}<textarea className="genos-input mt-2 h-24 py-2" value={lyr} onChange={(e) => setLyr(e.target.value)} /></label>
          <FileButton label={`Ajouter la musique du générique de ${label.toLowerCase()}`} accept="audio/*" onFile={(f) => void upload(f ?? undefined, setAudio)} />
          {audio ? <audio src={audio} controls className="w-full" /> : lyr.trim() && <p className="text-sm text-muted-foreground">Mélodie automatique : en attente — aucun service de composition musicale n’est encore connecté. Importez un son pour l’instant.</p>}
        </div>)}
        <p className="text-sm text-muted-foreground">Le générique utilise les meilleures scènes : la première scène du montage sert de fond au générique de début, la dernière à celui de fin.</p>
      </section>
      <section className={step}><h3 className="font-semibold">3. Durée</h3><select className="genos-input" value={duration} onChange={(e) => setDuration(Number(e.target.value))}>{[30, 60, 120, 300, 600, 1200].map((s) => <option key={s} value={s}>{s < 60 ? `${s} secondes` : `${s / 60} min`}</option>)}</select></section>
      <section className={step}><h3 className="font-semibold">4. Scénario et idées</h3><textarea className="genos-input h-40 py-2" value={scenario} onChange={(e) => setScenario(e.target.value)} /><p className="text-sm text-muted-foreground">L’onglet Scénario peut aussi développer scènes et dialogues avec l’IA.</p></section>
      <section className={step}><h3 className="font-semibold">5. Montage</h3>
        {order.length ? <ol className="space-y-2">{order.map((id, i) => { const s = withVideo.find((x) => x.id === id); return s && <li key={id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded border p-2"><span className="truncate">{i + 1}. {s.title}</span><span className="flex gap-1"><Button type="button" size="icon" variant="ghost" aria-label="Monter" onClick={() => move(i, -1)}><ArrowUp /></Button><Button type="button" size="icon" variant="ghost" aria-label="Descendre" onClick={() => move(i, 1)}><ArrowDown /></Button></span></li>; })}</ol> : <p className="text-sm text-muted-foreground">Générez des vidéos de scènes pour les assembler ici.</p>}
        {order.length > 0 && <Button type="button" variant="outline" onClick={() => setPreview(true)}><Play />Voir le montage avec générique</Button>}
        {preview && <MontagePlayer title={pubTitle} episode={episode} intro={{ lyrics: introLyrics, audio: introAudio }} outro={{ lyrics: outroLyrics, audio: outroAudio }} clips={order.map((id) => withVideo.find((s) => s.id === id)?.video_url).filter((u): u is string => !!u)} />}
      </section>
      <section className={step}><h3 className="font-semibold">6. Numéro de l’épisode</h3><input type="number" min={1} max={999} className="genos-input" value={episode} onChange={(e) => setEpisode(Math.max(1, Number(e.target.value) || 1))} /></section>
      <Button disabled={busy} onClick={() => void save()}>Enregistrer les étapes</Button>
    </div>
  );
}

function MontagePlayer({ title, episode, intro, outro, clips }: { title: string; episode: number; intro: { lyrics: string; audio: string | null }; outro: { lyrics: string; audio: string | null }; clips: string[] }) {
  const seq = [{ src: clips[0]!, credit: "intro" as const }, ...clips.map((src) => ({ src, credit: null })), { src: clips[clips.length - 1]!, credit: "outro" as const }];
  const [i, setI] = useState(0);
  const cur = seq[i];
  if (!cur) return <Button type="button" variant="outline" onClick={() => setI(0)}>Revoir</Button>;
  const credit = cur.credit === "intro" ? intro : cur.credit === "outro" ? outro : null;
  return (
    <div className="relative overflow-hidden rounded-lg bg-black">
      <video key={i} src={cur.src} autoPlay playsInline muted={!!credit?.audio} controls className="max-h-96 w-full" onEnded={() => setI(i + 1)} />
      {credit?.audio && <audio key={`a${i}`} src={credit.audio} autoPlay />}
      {credit && <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center bg-black/50 p-6 text-center text-white"><p className="text-2xl font-semibold">{title}</p><p className="text-sm">Épisode {episode}</p>{credit.lyrics && <p className="mt-3 whitespace-pre-wrap text-sm">{credit.lyrics}</p>}</div>}
    </div>
  );
}

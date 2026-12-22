import { useEffect, useMemo, useState } from "react";
import { ArrowDown, ArrowLeft, ArrowUp, AudioLines, Download, Film, Music2, Plus, Save, Scissors, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { exportMontage } from "@/lib/studio-montage";
import { uploadStudioFile } from "./studio-setup";
import type { Database } from "@/integrations/supabase/types";

type Project = Database["public"]["Tables"]["projects"]["Row"];
type Scene = Database["public"]["Tables"]["scenes"]["Row"];

export function StudioMobileEditor({ project, scenes, userId, onSaved, onRegenerate, onClose, onPublishReady }: { project: Project; scenes: Scene[]; userId: string; onSaved: () => Promise<void>; onRegenerate: (sceneId: string, prompt: string) => Promise<void>; onClose: () => void; onPublishReady: () => void }) {
  const [selectedId, setSelectedId] = useState(scenes[0]?.id ?? "");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [dialogue, setDialogue] = useState("");
  const [visualPrompt, setVisualPrompt] = useState("");
  const [busy, setBusy] = useState("");
  const [progress, setProgress] = useState(0);
  const [newTitle, setNewTitle] = useState("");
  const [newDescription, setNewDescription] = useState("");
  const [exportUrl, setExportUrl] = useState("");
  const ordered = useMemo(() => [...scenes].sort((a,b) => a.position-b.position), [scenes]);
  const selected = ordered.find(s => s.id === selectedId) ?? ordered[0];
  useEffect(() => { const first = ordered.find(s => s.id === selectedId) ?? ordered[0]; if (first && !title) { setSelectedId(first.id); setTitle(first.title); setDescription(first.description); setDialogue(first.dialogue ?? ""); setVisualPrompt(first.visual_prompt ?? first.description); } }, [ordered, selectedId, title]);

  const choose = (scene: Scene) => {
    setSelectedId(scene.id); setTitle(scene.title); setDescription(scene.description);
    setDialogue(scene.dialogue ?? ""); setVisualPrompt(scene.visual_prompt ?? scene.description);
  };
  const saveScene = async () => {
    if (!selected) return;
    setBusy("save");
    const { error } = await supabase.from("scenes").update({ title, description, dialogue, visual_prompt: visualPrompt }).eq("id", selected.id).eq("project_id", project.id);
    setBusy("");
    if (error) { toast.error("Modifications non enregistrées."); return; }
    await supabase.from("projects").update({ final_video_url: null, pipeline_stage: "editing", updated_at: new Date().toISOString() }).eq("id", project.id);
    await onSaved(); toast.success("Scène enregistrée. Réexportez le montage pour incruster le dialogue.");
  };
  const move = async (scene: Scene, direction: -1 | 1) => {
    const index = ordered.findIndex(s => s.id === scene.id), target = index + direction;
    if (target < 0 || target >= ordered.length) return;
    const next = [...ordered]; [next[index], next[target]] = [next[target]!, next[index]!];
    setBusy("order");
    for (const [position, item] of next.entries()) {
      const { error } = await supabase.from("scenes").update({ position }).eq("id", item.id).eq("project_id", project.id);
      if (error) { setBusy(""); toast.error("Ordre des scènes non enregistré."); return; }
    }
    await supabase.from("projects").update({ montage_order: next.filter(s => s.video_url).map(s => s.id), updated_at: new Date().toISOString() }).eq("id", project.id);
    setBusy(""); await onSaved(); toast.success("Ordre du montage mis à jour.");
  };
  const removeScene = async (scene: Scene) => {
    if (!window.confirm("Supprimer définitivement cette scène du projet ?")) return;
    setBusy("delete");
    const { error } = await supabase.from("scenes").delete().eq("id", scene.id).eq("project_id", project.id);
    setBusy("");
    if (error) { toast.error("Scène non supprimée."); return; }
    const next = ordered.filter(s => s.id !== scene.id);
    await supabase.from("projects").update({ montage_order: next.filter(s => s.video_url).map(s => s.id), final_video_url: null, updated_at: new Date().toISOString() }).eq("id", project.id);
    setSelectedId(next[0]?.id ?? ""); await onSaved(); toast.success("Scène supprimée. Réexportez le montage pour appliquer le changement.");
  };
  const addScene = async (event: React.FormEvent) => {
    event.preventDefault(); setBusy("add");
    const { data, error } = await supabase.from("scenes").insert({ project_id: project.id, user_id: userId, title: newTitle, description: newDescription, visual_prompt: newDescription, dialogue: "", episode: project.episode_number, position: ordered.length }).select("*").single();
    setBusy("");
    if (error || !data) { toast.error("Scène non ajoutée."); return; }
    await supabase.from("projects").update({ final_video_url: null, pipeline_stage: "editing", updated_at: new Date().toISOString() }).eq("id", project.id);
    setNewTitle(""); setNewDescription(""); await onSaved(); choose(data); toast.success("Nouvelle scène ajoutée.");
  };
  const uploadAudio = async (file: File | undefined, target: "intro" | "outro") => {
    if (!file) return;
    setBusy(target);
    try {
      const url = await uploadStudioFile(userId, project.id, file);
      const patch = target === "intro" ? { intro_audio_url: url } : { outro_audio_url: url };
      const { error } = await supabase.from("projects").update(patch).eq("id", project.id);
      if (error) throw error;
      await supabase.from("projects").update({ final_video_url: null, pipeline_stage: "editing", updated_at: new Date().toISOString() }).eq("id", project.id);
      await onSaved(); toast.success(target === "intro" ? "Son du début ajouté." : "Son de fin ajouté.");
    } catch (error) { toast.error(error instanceof Error ? error.message : "Import audio impossible."); }
    finally { setBusy(""); }
  };
  const exportVideo = async () => {
    const clips = ordered.filter(s => s.video_url).map((s, index, list) => ({
      url: s.video_url!, caption: s.dialogue?.trim() || undefined,
      audio: index === 0 ? project.intro_audio_url : index === list.length - 1 ? project.outro_audio_url : null,
    }));
    if (!clips.length) { toast.error("Ajoutez ou générez au moins une scène vidéo."); return; }
    setBusy("export"); setProgress(0); setExportUrl("");
    try {
      const file = await exportMontage(clips, project.publication_title ?? project.title, setProgress);
      const url = await uploadStudioFile(userId, project.id, file);
      const { error } = await supabase.from("projects").update({ final_video_url: url, pipeline_stage: "completed", montage_order: ordered.filter(s => s.video_url).map(s => s.id), updated_at: new Date().toISOString() }).eq("id", project.id);
      if (error) throw error;
      setExportUrl(url); await onSaved(); toast.success("Montage prêt. Complétez les informations pour publier."); onPublishReady();
    } catch (error) { toast.error(error instanceof Error ? error.message : "Export impossible."); }
    finally { setBusy(""); }
  };

  return <section className="fixed inset-0 z-[100] flex h-[100dvh] flex-col overflow-y-auto bg-[#111114] p-3 text-white sm:p-5">
    <header className="sticky top-0 z-20 -mx-3 flex items-center justify-between gap-2 border-b border-zinc-800 bg-[#111114]/95 px-2 py-2 backdrop-blur sm:-mx-5 sm:px-5"><div className="flex min-w-0 items-center gap-3"><Button type="button" variant="ghost" size="icon" onClick={onClose} aria-label="Fermer l’éditeur"><ArrowLeft/></Button><div className="min-w-0"><p className="truncate text-sm font-semibold">{project.title}</p><p className="text-[11px] text-zinc-400">GENOS Studio · Montage · {ordered.length} scènes</p></div></div><Button type="button" disabled={!!busy} onClick={()=>void exportVideo()} className="shrink-0 bg-cyan-400 text-black hover:bg-cyan-300"><Film size={16}/>{busy==="export"?`Préparation ${progress}%`:"Publier"}</Button></header>
    <div className="mx-auto grid w-full max-w-6xl flex-1 gap-4 py-3 lg:grid-cols-[minmax(0,1.3fr)_minmax(280px,.7fr)]">
      <div className="space-y-3">
        <div className="relative flex aspect-video items-center justify-center overflow-hidden rounded-xl bg-black">
          {selected?.video_url ? <video key={selected.id} src={selected.video_url} controls playsInline className="h-full w-full object-contain" /> : selected?.image_url ? <img src={selected.image_url} alt={selected.title} className="h-full w-full object-contain" /> : <div className="text-center text-zinc-500"><Film className="mx-auto mb-2" /><p>Aucun aperçu pour cette scène</p></div>}
          {selected?.dialogue && <div className="pointer-events-none absolute bottom-3 left-3 right-3 rounded bg-black/70 px-3 py-2 text-center text-sm text-white">{selected.dialogue}</div>}
        </div>
        <div className="flex items-center justify-between text-xs text-zinc-400"><span>Aperçu de la scène sélectionnée</span><span>{selected?.video_url ? "Vidéo disponible" : "Visuel / scène en préparation"}</span></div>
        <div className="flex gap-2 overflow-x-auto pb-2">
          {ordered.map((scene, index) => <button key={scene.id} type="button" onClick={() => choose(scene)} className={`w-32 shrink-0 overflow-hidden rounded-lg border text-left ${(selected?.id === scene.id) ? "border-cyan-400 ring-1 ring-cyan-400" : "border-zinc-700"}`}>
            <div className="aspect-video bg-zinc-800">{scene.image_url ? <img src={scene.image_url} alt="" className="h-full w-full object-cover" /> : scene.video_url ? <video src={scene.video_url} muted className="h-full w-full object-cover" /> : <div className="grid h-full place-items-center"><Film size={20}/></div>}</div>
            <div className="p-2"><p className="truncate text-xs font-semibold">{index + 1}. {scene.title}</p><p className="text-[10px] text-zinc-400">{scene.video_url ? "Clip prêt" : "Sans vidéo"}</p></div>
          </button>)}
        </div>
      </div>
      <div className="space-y-3 rounded-xl border border-zinc-800 bg-zinc-950 p-3">
        <h3 className="font-semibold">Modifier la scène</h3>
        {selected ? <form className="space-y-3" onSubmit={e => { e.preventDefault(); void saveScene(); }}>
          <label className="block text-xs text-zinc-300">Titre<input className="mt-1 w-full rounded-lg border border-zinc-700 bg-zinc-900 p-3 text-sm text-white" value={title} onChange={e=>setTitle(e.target.value)} maxLength={160} required /></label>
          <label className="block text-xs text-zinc-300">Description<textarea className="mt-1 min-h-20 w-full rounded-lg border border-zinc-700 bg-zinc-900 p-3 text-sm text-white" value={description} onChange={e=>setDescription(e.target.value)} maxLength={4000}/></label>
          <label className="block text-xs text-zinc-300">Paroles / dialogues<textarea className="mt-1 min-h-24 w-full rounded-lg border border-zinc-700 bg-zinc-900 p-3 text-sm text-white" value={dialogue} onChange={e=>setDialogue(e.target.value)} maxLength={4000} placeholder="Saisissez les paroles ou dialogues à afficher…"/></label>
          <label className="block text-xs text-zinc-300">Consigne visuelle<textarea className="mt-1 min-h-20 w-full rounded-lg border border-zinc-700 bg-zinc-900 p-3 text-sm text-white" value={visualPrompt} onChange={e=>setVisualPrompt(e.target.value)} maxLength={4000}/></label>
          <Button type="submit" disabled={!!busy}><Save size={16}/>Enregistrer les modifications</Button>
          <Button type="button" variant="outline" disabled={!!busy} onClick={()=>void onRegenerate(selected.id, visualPrompt || description)}><Film size={16}/>{selected.video_url ? "Régénérer cette scène" : "Générer cette scène"}</Button>
          <div className="flex flex-wrap gap-2"><Button type="button" size="sm" variant="outline" disabled={!!busy} onClick={()=>void move(selected,-1)}><ArrowUp size={15}/>Monter</Button><Button type="button" size="sm" variant="outline" disabled={!!busy} onClick={()=>void move(selected,1)}><ArrowDown size={15}/>Descendre</Button><Button type="button" size="sm" variant="destructive" disabled={!!busy} onClick={()=>void removeScene(selected)}><Trash2 size={15}/>Supprimer</Button></div>
        </form> : <p className="text-sm text-zinc-400">Aucune scène. Ajoutez-en une ci-dessous.</p>}
      </div>
    </div>
    <div className="grid gap-4 lg:grid-cols-2">
      <form onSubmit={addScene} className="space-y-3 rounded-xl border border-zinc-800 p-3"><h3 className="flex items-center gap-2 font-semibold"><Plus size={17}/>Ajouter une scène</h3><input required value={newTitle} onChange={e=>setNewTitle(e.target.value)} placeholder="Titre de la scène" className="w-full rounded-lg border border-zinc-700 bg-zinc-900 p-3 text-sm" /><textarea required value={newDescription} onChange={e=>setNewDescription(e.target.value)} placeholder="Décris la nouvelle scène…" className="min-h-20 w-full rounded-lg border border-zinc-700 bg-zinc-900 p-3 text-sm"/><Button disabled={!!busy}><Plus size={16}/>Créer la scène</Button></form>
      <div className="space-y-3 rounded-xl border border-zinc-800 p-3"><h3 className="flex items-center gap-2 font-semibold"><AudioLines size={17}/>Sons du montage</h3><label className="flex cursor-pointer items-center gap-2 rounded-lg border border-zinc-700 p-3 text-sm"><Music2 size={17}/>Importer le son d’ouverture<input type="file" accept="audio/*" className="sr-only" onChange={e=>void uploadAudio(e.target.files?.[0],"intro")}/></label>{project.intro_audio_url&&<div className="space-y-2"><audio controls src={project.intro_audio_url} className="w-full"/><Button type="button" size="sm" variant="outline" disabled={!!busy} onClick={async()=>{setBusy("intro-remove");await supabase.from("projects").update({intro_audio_url:null,final_video_url:null,pipeline_stage:"editing"}).eq("id",project.id);await onSaved();setBusy("");}}>Supprimer le son d’ouverture</Button></div>}<label className="flex cursor-pointer items-center gap-2 rounded-lg border border-zinc-700 p-3 text-sm"><Music2 size={17}/>Importer le son de fin<input type="file" accept="audio/*" className="sr-only" onChange={e=>void uploadAudio(e.target.files?.[0],"outro")}/></label>{project.outro_audio_url&&<div className="space-y-2"><audio controls src={project.outro_audio_url} className="w-full"/><Button type="button" size="sm" variant="outline" disabled={!!busy} onClick={async()=>{setBusy("outro-remove");await supabase.from("projects").update({outro_audio_url:null,final_video_url:null,pipeline_stage:"editing"}).eq("id",project.id);await onSaved();setBusy("");}}>Supprimer le son de fin</Button></div>}<p className="text-xs text-zinc-400">Les sons d’ouverture et de fin sont conservés dans le projet et intégrés à l’export.</p></div>
    </div>
    <div className="sticky bottom-0 mt-auto flex flex-wrap items-center justify-between gap-3 border-t border-zinc-800 bg-[#111114] py-3"><span className="text-xs text-zinc-400">Les changements sont enregistrés dans votre projet.</span><div className="flex items-center gap-2">{exportUrl&&<a href={exportUrl} download className="inline-flex items-center gap-2 text-xs text-cyan-300"><Download size={15}/>Télécharger</a>}<Button disabled={!!busy} onClick={()=>void exportVideo()} className="bg-cyan-400 text-black hover:bg-cyan-300"><Film size={16}/>{busy==="export" ? `Préparation · ${progress}%` : "Publier"}</Button></div></div>
    {busy==="export"&&<progress value={progress} max={100} className="h-2 w-full"/>}
  </section>;
}

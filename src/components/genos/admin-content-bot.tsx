import { useEffect, useState, type FormEvent } from "react";
import { Activity, Bot, CheckCircle2, Film, Play, RefreshCw, ShieldCheck, Video } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";

type Stats = {
  settings?: { enabled: boolean; weekly_target: number; daily_publish_limit: number; last_run_at: string | null; last_run_status: string | null; last_run_message: string | null };
  weekly?: { published: number; target: number };
  queue?: { approved: number; pending: number; rejected: number };
  recent?: Array<{ id: string; title: string; source: string; target_box: string; status: string; license_name: string; created_at: string }>;
};
const initialForm = { title: "", synopsis: "", media_url: "", source_url: "", poster_url: "", show_title: "", show_synopsis: "", license_name: "Licence de distribution écrite IFN", rights_evidence: "", attribution: "The Indie Film Network", target_box: "movie_box", genre: "Film indépendant", tvmaze_show_id: "", season_number: "", episode_number: "", duration_seconds: "" };

export function AdminContentBot({ adminToken }: { adminToken: string }) {
  const [stats, setStats] = useState<Stats | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [form, setForm] = useState(initialForm);

  const invoke = async (body: Record<string, unknown>) => {
    const { data, error } = await supabase.functions.invoke("genos-content-bot", { body, headers: { "x-genos-admin-session": adminToken } });
    if (error) throw error;
    if (data?.error) throw new Error(data.error);
    return data;
  };
  const refresh = async () => {
    try { setStats(await invoke({ action: "stats" })); }
    catch (error) { toast.error(error instanceof Error ? error.message : "Impossible de charger le robot."); }
  };
  useEffect(() => { void refresh(); }, []);

  const run = async (label: string, body: Record<string, unknown>) => {
    setBusy(true); setMessage("");
    try {
      const result = await invoke(body);
      setMessage(typeof result === "string" ? result : JSON.stringify(result, null, 2));
      toast.success(label);
      await refresh();
    } catch (error) {
      const text = error instanceof Error ? error.message : "Une erreur est survenue.";
      setMessage(text); toast.error(text);
    } finally { setBusy(false); }
  };

  const addIfn = async (event: FormEvent) => {
    event.preventDefault();
    await run("Contenu IFN ajouté à la file de publication.", {
      action: "add_ifn", ...form,
      tvmaze_show_id: form.tvmaze_show_id || null,
      season_number: form.season_number || null,
      episode_number: form.episode_number || null,
      duration_seconds: form.duration_seconds || null,
    });
    setForm(initialForm);
  };

  const enabled = stats?.settings?.enabled === true;
  const published = stats?.weekly?.published ?? 0;
  const target = stats?.weekly?.target ?? 100;
  const progress = Math.min(100, Math.round((published / Math.max(1, target)) * 100));

  return (
    <section className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div><h1 className="text-2xl font-extrabold">Robot de contenus GENOS</h1><p className="mt-1 text-sm text-slate-400">Collecte autorisée, vérification des licences et publication dans Movie Box / Box officiel.</p></div>
        <Button variant="outline" size="sm" disabled={busy} onClick={() => void refresh()}><RefreshCw size={14}/>Actualiser</Button>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <article className="rounded-2xl border border-white/10 bg-[#11101b] p-4"><Bot className="mb-2 text-violet-300" size={21}/><p className="text-2xl font-black">{enabled ? "Actif" : "En pause"}</p><p className="text-xs text-slate-400">État du robot</p></article>
        <article className="rounded-2xl border border-white/10 bg-[#11101b] p-4"><Film className="mb-2 text-emerald-300" size={21}/><p className="text-2xl font-black">{published}/{target}</p><p className="text-xs text-slate-400">Publications cette semaine</p></article>
        <article className="rounded-2xl border border-white/10 bg-[#11101b] p-4"><CheckCircle2 className="mb-2 text-blue-300" size={21}/><p className="text-2xl font-black">{stats?.queue?.approved ?? "—"}</p><p className="text-xs text-slate-400">Prêts à publier</p></article>
        <article className="rounded-2xl border border-white/10 bg-[#11101b] p-4"><Activity className="mb-2 text-amber-300" size={21}/><p className="text-2xl font-black">{stats?.queue?.pending ?? "—"}</p><p className="text-xs text-slate-400">En attente de contrôle</p></article>
      </div>

      <div className="rounded-2xl border border-white/10 bg-[#11101b] p-4">
        <div className="mb-3 flex items-center justify-between gap-3"><div><h2 className="font-bold">Objectif hebdomadaire</h2><p className="text-xs text-slate-400">Maximum 15 publications par jour, 100 par semaine.</p></div><span className="text-sm font-bold text-violet-300">{progress}%</span></div>
        <div className="h-2 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full bg-violet-500 transition-all" style={{ width: progress + "%" }}/></div>
        <div className="mt-4 flex flex-wrap gap-2">
          <Button disabled={busy} onClick={() => void run(enabled ? "Robot mis en pause." : "Robot activé.", { action: "set_enabled", enabled: !enabled })}>{enabled ? "Mettre en pause" : "Activer le robot"}</Button>
          <Button variant="outline" disabled={busy} onClick={() => void run("Recherche Commons terminée.", { action: "scan_commons", query: '"short film"', target_box: "movie_box", limit: 30 })}><RefreshCw size={14}/>Scanner Commons</Button>
          <Button variant="outline" disabled={busy} onClick={() => void run("Publication de la file terminée.", { action: "publish_now", limit: 15 })}><Play size={14}/>Publier les contenus approuvés</Button>
        </div>
        <p className="mt-3 text-xs text-slate-500">Vimeo reste désactivé. Les vidéos Commons sont acceptées uniquement si la licence autorise l’usage commercial et l’adaptation. IFN est alimenté par les liens et références d’accord fournis par l’administrateur.</p>
      </div>

      <form onSubmit={addIfn} className="space-y-3 rounded-2xl border border-white/10 bg-[#11101b] p-4">
        <div className="flex items-center gap-2"><Video className="text-violet-300" size={19}/><div><h2 className="font-bold">Importer un contenu IFN autorisé</h2><p className="text-xs text-slate-400">L’IFN n’expose pas de catalogue API public : ajoutez ici les liens de diffusion autorisés par votre accord.</p></div></div>
        <input required placeholder="Titre du film ou de l’épisode" value={form.title} onChange={e=>setForm({...form,title:e.target.value})} className="h-10 w-full rounded-xl border border-white/10 bg-[#090812] px-3 text-sm outline-none focus:border-violet-500"/>
        <textarea placeholder="Description / synopsis" value={form.synopsis} onChange={e=>setForm({...form,synopsis:e.target.value})} rows={2} className="w-full rounded-xl border border-white/10 bg-[#090812] p-3 text-sm outline-none focus:border-violet-500"/>
        <input placeholder="Affiche / poster (URL HTTPS, facultatif)" value={form.poster_url} onChange={e=>setForm({...form,poster_url:e.target.value})} className="h-10 w-full rounded-xl border border-white/10 bg-[#090812] px-3 text-sm outline-none focus:border-violet-500"/>
        <input placeholder="Nom de la série (si épisode)" value={form.show_title} onChange={e=>setForm({...form,show_title:e.target.value})} className="h-10 w-full rounded-xl border border-white/10 bg-[#090812] px-3 text-sm outline-none focus:border-violet-500"/>
        <input placeholder="Résumé de la série (facultatif)" value={form.show_synopsis} onChange={e=>setForm({...form,show_synopsis:e.target.value})} className="h-10 w-full rounded-xl border border-white/10 bg-[#090812] px-3 text-sm outline-none focus:border-violet-500"/>
        <input required type="url" placeholder="URL HTTPS du flux vidéo autorisé" value={form.media_url} onChange={e=>setForm({...form,media_url:e.target.value})} className="h-10 w-full rounded-xl border border-white/10 bg-[#090812] px-3 text-sm outline-none focus:border-violet-500"/>
        <input required type="url" placeholder="Page officielle du contenu / source IFN" value={form.source_url} onChange={e=>setForm({...form,source_url:e.target.value})} className="h-10 w-full rounded-xl border border-white/10 bg-[#090812] px-3 text-sm outline-none focus:border-violet-500"/>
        <input required placeholder="Référence de l’accord écrit (identifiant, date, clause…)" value={form.rights_evidence} onChange={e=>setForm({...form,rights_evidence:e.target.value})} className="h-10 w-full rounded-xl border border-white/10 bg-[#090812] px-3 text-sm outline-none focus:border-violet-500"/>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <select value={form.target_box} onChange={e=>setForm({...form,target_box:e.target.value})} className="h-10 rounded-xl border border-white/10 bg-[#090812] px-3 text-sm"><option value="movie_box">Movie Box</option><option value="box_officiel">Box officiel</option></select>
          <input placeholder="Licence / contrat" value={form.license_name} onChange={e=>setForm({...form,license_name:e.target.value})} className="h-10 rounded-xl border border-white/10 bg-[#090812] px-3 text-sm"/>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <input placeholder="ID TVmaze (série)" value={form.tvmaze_show_id} onChange={e=>setForm({...form,tvmaze_show_id:e.target.value})} className="h-10 min-w-0 rounded-xl border border-white/10 bg-[#090812] px-3 text-sm"/>
          <input placeholder="Saison" value={form.season_number} onChange={e=>setForm({...form,season_number:e.target.value})} className="h-10 min-w-0 rounded-xl border border-white/10 bg-[#090812] px-3 text-sm"/>
          <input placeholder="Épisode" value={form.episode_number} onChange={e=>setForm({...form,episode_number:e.target.value})} className="h-10 min-w-0 rounded-xl border border-white/10 bg-[#090812] px-3 text-sm"/>
          <input placeholder="Durée (sec.)" value={form.duration_seconds} onChange={e=>setForm({...form,duration_seconds:e.target.value})} className="h-10 min-w-0 rounded-xl border border-white/10 bg-[#090812] px-3 text-sm"/>
        </div>
        <input placeholder="Attribution / crédits" value={form.attribution} onChange={e=>setForm({...form,attribution:e.target.value})} className="h-10 w-full rounded-xl border border-white/10 bg-[#090812] px-3 text-sm"/>
        <Button type="submit" disabled={busy || !form.title.trim() || !form.media_url.trim() || !form.source_url.trim() || !form.rights_evidence.trim()}><ShieldCheck size={15}/>Ajouter à la file autorisée</Button>
      </form>

      <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#11101b]">
        <h2 className="border-b border-white/10 p-4 font-bold">Derniers contenus traités</h2>
        {(stats?.recent ?? []).length ? stats!.recent!.map(item => <div key={item.id} className="flex flex-wrap items-center justify-between gap-3 border-b border-white/5 p-4"><div className="min-w-0"><p className="truncate text-sm font-semibold">{item.title}</p><p className="mt-1 text-xs text-slate-500">{item.source === "wikimedia_commons" ? "Wikimedia Commons" : "The Indie Film Network"} · {item.target_box === "movie_box" ? "Movie Box" : "Box officiel"} · {item.license_name}</p></div><span className={`rounded-full px-2.5 py-1 text-[10px] ${item.status === "published" ? "bg-emerald-500/10 text-emerald-300" : item.status === "approved" ? "bg-blue-500/10 text-blue-300" : "bg-amber-500/10 text-amber-300"}`}>{item.status}</span></div>) : <p className="p-6 text-sm text-slate-500">Aucun contenu traité pour le moment.</p>}
      </div>
      {message && <pre className="max-h-64 overflow-auto whitespace-pre-wrap rounded-xl border border-white/10 bg-black/30 p-3 text-xs text-slate-300">{message}</pre>}
    </section>
  );
}

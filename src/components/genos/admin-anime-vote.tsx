import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { CalendarDays, Trophy, WandSparkles } from "lucide-react";
import { toast } from "sonner";
import { saveAdminAnimeVote } from "@/lib/admin.functions";
import { searchJikanAnime, jikanPoster, jikanSummary } from "@/lib/jikan-api";

function localInputDate(date: Date) {
  const offset = date.getTimezoneOffset();
  return new Date(date.getTime() - offset * 60_000).toISOString().slice(0, 16);
}
function monthStart(value: string) {
  return new Date(value.slice(0, 7) + "-01T00:00:00");
}
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export function AdminAnimeVoteSettings({ adminToken }: { adminToken: string }) {
  const saveVoteFn = useServerFn(saveAdminAnimeVote);
  const nextMonth = new Date();
  nextMonth.setDate(1);
  nextMonth.setMonth(nextMonth.getMonth() + 1);
  const [month, setMonth] = useState(`${nextMonth.getFullYear()}-${String(nextMonth.getMonth() + 1).padStart(2, "0")}-01`);
  const [leftName, setLeftName] = useState("One Piece");
  const [leftImage, setLeftImage] = useState("");
  const [leftTagline, setLeftTagline] = useState("");
  const [rightName, setRightName] = useState("Demon Slayer");
  const [rightImage, setRightImage] = useState("");
  const [rightTagline, setRightTagline] = useState("");
  const [start, setStart] = useState(localInputDate(new Date(nextMonth.getFullYear(), nextMonth.getMonth(), 1, 0, 0)));
  const [end, setEnd] = useState(localInputDate(new Date(nextMonth.getFullYear(), nextMonth.getMonth(), 19, 23, 59)));
  const [results, setResults] = useState(localInputDate(new Date(nextMonth.getFullYear(), nextMonth.getMonth(), 20, 0, 0)));
  const [saving, setSaving] = useState(false);

  async function save() {
    if (!leftName.trim() || !rightName.trim() || leftName.trim().toLocaleLowerCase() === rightName.trim().toLocaleLowerCase()) {
      toast.error("Indiquez deux animés différents pour le duel.");
      return;
    }
    setSaving(true);
    try {
      // Jikan allows a limited request rate. Space the two searches to avoid HTTP 429.
      const leftAnime = await searchJikanAnime(leftName.trim());
      await wait(400);
      const rightAnime = await searchJikanAnime(rightName.trim());
      if (!leftAnime) toast.warning(`Jikan n’a pas trouvé « ${leftName.trim()} ». L’affiche peut être ajoutée manuellement.`);
      if (!rightAnime) toast.warning(`Jikan n’a pas trouvé « ${rightName.trim()} ». L’affiche peut être ajoutée manuellement.`);

      const resolvedLeftImage = leftImage.trim() || jikanPoster(leftAnime) || "";
      const resolvedRightImage = rightImage.trim() || jikanPoster(rightAnime) || "";
      const resolvedLeftTagline = leftTagline.trim() || jikanSummary(leftAnime) || "";
      const resolvedRightTagline = rightTagline.trim() || jikanSummary(rightAnime) || "";

      await saveVoteFn({ data: {
        adminToken,
        p_month_key: month,
        p_left_name: leftName.trim(),
        p_left_image_url: resolvedLeftImage,
        p_left_tagline: resolvedLeftTagline,
        p_right_name: rightName.trim(),
        p_right_image_url: resolvedRightImage,
        p_right_tagline: resolvedRightTagline,
        p_starts_at: new Date(start).toISOString(),
        p_ends_at: new Date(end).toISOString(),
        p_results_at: new Date(results).toISOString(),
      } });
      setLeftImage(resolvedLeftImage);
      setRightImage(resolvedRightImage);
      setLeftTagline(resolvedLeftTagline);
      setRightTagline(resolvedRightTagline);
      toast.success("Duel enregistré avec les données Jikan disponibles.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Impossible d’enregistrer le duel.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="mt-5 space-y-4 rounded-2xl border border-violet-500/25 bg-[#11101b] p-4 sm:p-5">
      <div className="flex items-center gap-3"><div className="rounded-xl bg-violet-500/15 p-2 text-violet-300"><Trophy size={20} /></div><div><h2 className="font-bold">Programmer le Vote Anime du Mois</h2><p className="text-xs text-slate-400">Choisissez les deux animés du mois prochain. Si aucun duel manuel n’est enregistré, le robot GENOS sélectionne automatiquement deux animés populaires et de saison.</p></div></div>
      <label className="block text-xs text-slate-300">Mois du duel<input type="date" value={month} onChange={(e) => { setMonth(e.target.value.slice(0, 7) + "-01"); const d=monthStart(e.target.value.slice(0, 7) + "-01"); setStart(localInputDate(d)); setEnd(localInputDate(new Date(d.getFullYear(),d.getMonth(),19,23,59))); setResults(localInputDate(new Date(d.getFullYear(),d.getMonth(),20,0,0))); }} className="genos-input mt-1" /></label>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2 rounded-xl border border-white/10 p-3"><h3 className="font-bold text-violet-300">Anime 1</h3><input className="genos-input" placeholder="Naruto" value={leftName} onChange={(e)=>setLeftName(e.target.value)} /><input className="genos-input" placeholder="Affiche Jikan (automatique si vide)" value={leftImage} onChange={(e)=>setLeftImage(e.target.value)} /><input className="genos-input" placeholder="Genre / description (Jikan si vide)" value={leftTagline} onChange={(e)=>setLeftTagline(e.target.value)} /></div>
        <div className="space-y-2 rounded-xl border border-white/10 p-3"><h3 className="font-bold text-fuchsia-300">Anime 2</h3><input className="genos-input" placeholder="One Piece" value={rightName} onChange={(e)=>setRightName(e.target.value)} /><input className="genos-input" placeholder="Affiche Jikan (automatique si vide)" value={rightImage} onChange={(e)=>setRightImage(e.target.value)} /><input className="genos-input" placeholder="Genre / description (Jikan si vide)" value={rightTagline} onChange={(e)=>setRightTagline(e.target.value)} /></div>
      </div>
      <div className="grid gap-3 sm:grid-cols-3"><label className="text-xs text-slate-300">Début du vote<input type="datetime-local" value={start} onChange={(e)=>setStart(e.target.value)} className="genos-input mt-1" /></label><label className="text-xs text-slate-300">Fin du vote<input type="datetime-local" value={end} onChange={(e)=>setEnd(e.target.value)} className="genos-input mt-1" /></label><label className="text-xs text-slate-300">Publication des résultats<input type="datetime-local" value={results} onChange={(e)=>setResults(e.target.value)} className="genos-input mt-1" /></label></div>
      <p className="text-xs text-slate-500"><CalendarDays className="mr-1 inline" size={13} />Chaque compte dispose de 11 votes. Le choix manuel de l’administrateur est prioritaire sur le robot automatique.</p>
      <button type="button" disabled={saving} onClick={() => void save()} className="purple-button inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl px-4 text-sm font-bold disabled:opacity-50"><WandSparkles size={16} />{saving ? "Recherche Jikan et enregistrement…" : "Récupérer les deux animés et enregistrer"}</button>
    </section>
  );
}

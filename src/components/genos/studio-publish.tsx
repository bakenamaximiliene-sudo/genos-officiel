import { useState } from "react";
import { Sparkles, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { FileButton } from "./file-button";
import { uploadStudioFile } from "./studio-setup";
import { STUDIO_GENRES } from "@/lib/studio-options";

type Result = { ok: boolean; error?: string };
// Required publication category first, then season, then cover (upload or AI).
export function PublishFlow({ open, onOpenChange, userId, projectId, onPublish, onAiCover }: {
  open: boolean; onOpenChange: (o: boolean) => void; userId: string; projectId: string;
  onPublish: (genres: string[], season: number | null, coverUrl: string | null) => Promise<void>;
  onAiCover: () => Promise<Result>;
}) {
  const [step, setStep] = useState<"category" | "season" | "cover">("category");
  const [genres, setGenres] = useState<string[]>([]);
  const [withSeason, setWithSeason] = useState<boolean | null>(null);
  const [season, setSeason] = useState(1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const close = (o: boolean) => { if (!o) { setStep("category"); setGenres([]); setWithSeason(null); setError(""); } onOpenChange(o); };
  const finish = async (cover: () => Promise<string | null>) => {
    setBusy(true); setError("");
    try { const url = await cover(); if (!genres.length) throw new Error("Choisissez au moins un genre avant de publier."); await onPublish(genres, withSeason ? season : null, url); close(false); }
    catch (e) { setError(e instanceof Error ? e.message : "Publication impossible."); }
    finally { setBusy(false); }
  };
  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent>
        {step === "category" ? <>
          <DialogHeader><DialogTitle>Quels genres décrivent votre création ?</DialogTitle><DialogDescription>Étape 1 sur 3 · Choix obligatoire</DialogDescription></DialogHeader>
          <fieldset className="grid grid-cols-2 gap-3" aria-label="Genres de publication">
            <legend className="sr-only">Choisissez un ou plusieurs genres</legend>
            {STUDIO_GENRES.map((genre) => <Button key={genre} type="button" className="min-h-14 whitespace-normal" variant={genres.includes(genre) ? "default" : "outline"} aria-pressed={genres.includes(genre)} onClick={() => setGenres((current) => current.includes(genre) ? current.filter((item) => item !== genre) : [...current, genre])}>{genre}</Button>)}
          </fieldset>
          <p className="text-xs text-muted-foreground">Sélectionnez un ou plusieurs genres. Le type (drama, animé, manga ou dessin animé) est conservé depuis votre projet.</p>
          <Button type="button" className="w-full min-h-12 font-semibold" disabled={!genres.length || busy} onClick={() => { setError(""); setStep("season"); }}>Suivant <span className="sr-only">: passer au choix de la saison</span></Button>
        </> : step === "season" ? <>
          <DialogHeader><DialogTitle>Allez-vous continuer avec une saison ?</DialogTitle><DialogDescription>Étape 2 sur 3</DialogDescription></DialogHeader>
          <div className="flex gap-2"><Button type="button" className="flex-1" variant={withSeason === true ? "default" : "outline"} aria-pressed={withSeason === true} onClick={() => setWithSeason(true)}>Oui</Button><Button type="button" className="flex-1" variant={withSeason === false ? "default" : "outline"} aria-pressed={withSeason === false} onClick={() => setWithSeason(false)}>Non</Button></div>
          {withSeason && <label className="block">Numéro de la saison<input type="number" min={1} max={99} className="genos-input mt-2" value={season} onChange={(e) => setSeason(Math.min(99, Math.max(1, Number(e.target.value) || 1)))} /></label>}
          <div className="flex flex-col-reverse gap-2 sm:flex-row"><Button type="button" className="sm:flex-1" variant="ghost" onClick={() => setStep("category")}>Retour</Button><Button type="button" className="sm:flex-1 min-h-12 font-semibold" disabled={withSeason === null || busy || (withSeason && (!Number.isInteger(season) || season < 1 || season > 99))} onClick={() => { setError(""); setStep("cover"); }}>Suivant</Button></div>
        </> : <>
          <DialogHeader><DialogTitle>Ajoutez une photo de couverture ou laissez l’IA la créer</DialogTitle><DialogDescription>Étape 3 sur 3</DialogDescription></DialogHeader>
          <FileButton label="Ajouter une photo de couverture" accept="image/png,image/jpeg,image/webp" disabled={busy}
            onFile={(f) => { if (f) void finish(() => uploadStudioFile(userId, projectId, f)); }} />
          <Button variant="secondary" disabled={busy} onClick={() => void finish(async () => { const r = await onAiCover(); if (!r.ok) throw new Error(r.error ?? "Couverture IA indisponible."); return null; })}><Sparkles />L’IA crée la couverture</Button>
          {busy && <p className="flex items-center gap-2 text-sm text-muted-foreground"><Upload size={16} />Publication en cours…</p>}
          {error && <p role="alert" className="text-sm text-destructive break-words">{error}</p>}
          <Button type="button" className="w-full" variant="ghost" disabled={busy} onClick={() => setStep("season")}>Retour</Button>
        </>}
      </DialogContent>
    </Dialog>
  );
}

import { useState } from "react";
import { Sparkles, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { FileButton } from "./file-button";
import { uploadStudioFile } from "./studio-setup";
import { STUDIO_CATEGORIES } from "@/lib/studio-options";

type Result = { ok: boolean; error?: string };
// Required publication category first, then season, then cover (upload or AI).
export function PublishFlow({ open, onOpenChange, userId, projectId, onPublish, onAiCover }: {
  open: boolean; onOpenChange: (o: boolean) => void; userId: string; projectId: string;
  onPublish: (category: (typeof STUDIO_CATEGORIES)[number]["id"], season: number | null, coverUrl: string | null) => Promise<void>;
  onAiCover: () => Promise<Result>;
}) {
  const [step, setStep] = useState<"category" | "season" | "cover">("category");
  const [category, setCategory] = useState<(typeof STUDIO_CATEGORIES)[number]["id"] | null>(null);
  const [withSeason, setWithSeason] = useState<boolean | null>(null);
  const [season, setSeason] = useState(1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const close = (o: boolean) => { if (!o) { setStep("category"); setCategory(null); setWithSeason(null); setError(""); } onOpenChange(o); };
  const finish = async (cover: () => Promise<string | null>) => {
    setBusy(true); setError("");
    try { const url = await cover(); if (!category) throw new Error("Choisissez une catégorie avant de publier."); await onPublish(category, withSeason ? season : null, url); close(false); }
    catch (e) { setError(e instanceof Error ? e.message : "Publication impossible."); }
    finally { setBusy(false); }
  };
  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent>
        {step === "category" ? <>
          <DialogHeader><DialogTitle>Dans quelle catégorie souhaitez-vous publier votre création ?</DialogTitle><DialogDescription>Étape 1 sur 3 · Choix obligatoire</DialogDescription></DialogHeader>
          <fieldset className="grid grid-cols-2 gap-3" aria-label="Catégorie de publication">
            <legend className="sr-only">Choisissez une catégorie</legend>
            {STUDIO_CATEGORIES.map((item) => <Button key={item.id} type="button" className="min-h-14 whitespace-normal" variant={category === item.id ? "default" : "outline"} aria-pressed={category === item.id} onClick={() => setCategory(item.id)}>{item.label}</Button>)}
          </fieldset>
          <p className="text-xs text-muted-foreground">Vous devez sélectionner une catégorie pour continuer.</p>
          <Button className="w-full" disabled={!category} onClick={() => setStep("season")}>Suivant</Button>
        </> : step === "season" ? <>
          <DialogHeader><DialogTitle>Allez-vous continuer avec une saison ?</DialogTitle><DialogDescription>Étape 2 sur 3</DialogDescription></DialogHeader>
          <div className="flex gap-2"><Button variant={withSeason === true ? "default" : "outline"} onClick={() => setWithSeason(true)}>Oui</Button><Button variant={withSeason === false ? "default" : "outline"} onClick={() => setWithSeason(false)}>Non</Button></div>
          {withSeason && <label className="block">Numéro de la saison<input type="number" min={1} max={99} className="genos-input mt-2" value={season} onChange={(e) => setSeason(Math.min(99, Math.max(1, Number(e.target.value) || 1)))} /></label>}
          <Button disabled={withSeason === null} onClick={() => setStep("cover")}>Suivant</Button>
        </> : <>
          <DialogHeader><DialogTitle>Ajoutez une photo de couverture ou laissez l’IA la créer</DialogTitle><DialogDescription>Étape 3 sur 3</DialogDescription></DialogHeader>
          <FileButton label="Ajouter une photo de couverture" accept="image/png,image/jpeg,image/webp" disabled={busy}
            onFile={(f) => { if (f) void finish(() => uploadStudioFile(userId, projectId, f)); }} />
          <Button variant="secondary" disabled={busy} onClick={() => void finish(async () => { const r = await onAiCover(); if (!r.ok) throw new Error(r.error ?? "Couverture IA indisponible."); return null; })}><Sparkles />L’IA crée la couverture</Button>
          {busy && <p className="flex items-center gap-2 text-sm text-muted-foreground"><Upload size={16} />Publication en cours…</p>}
          {error && <p role="alert" className="text-sm text-destructive break-words">{error}</p>}
          <Button variant="ghost" disabled={busy} onClick={() => setStep("season")}>Retour</Button>
        </>}
      </DialogContent>
    </Dialog>
  );
}

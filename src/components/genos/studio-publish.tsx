import { useState } from "react";
import { Sparkles, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { FileButton } from "./file-button";
import { uploadStudioFile } from "./studio-setup";

type Result = { ok: boolean; error?: string };
// The genre is already saved on the project during creation; publication only asks for season and cover.
export function PublishFlow({ open, onOpenChange, userId, projectId, onPublish, onAiCover }: {
  open: boolean; onOpenChange: (o: boolean) => void; userId: string; projectId: string;
  onPublish: (season: number | null, coverUrl: string | null) => Promise<void>;
  onAiCover: () => Promise<Result>;
}) {
  const [step, setStep] = useState<"season" | "cover">("season");
  const [withSeason, setWithSeason] = useState<boolean | null>(null);
  const [season, setSeason] = useState(1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const close = (o: boolean) => { if (!o) { setStep("season"); setWithSeason(null); setError(""); } onOpenChange(o); };
  const finish = async (cover: () => Promise<string | null>) => {
    setBusy(true); setError("");
    try { const url = await cover(); await onPublish(withSeason ? season : null, url); close(false); }
    catch (e) { setError(e instanceof Error ? e.message : "Publication impossible."); }
    finally { setBusy(false); }
  };
  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent>
        {step === "season" ? <>
          <DialogHeader><DialogTitle>Allez-vous continuer avec une saison ?</DialogTitle><DialogDescription>Le genre choisi à la création du projet sera conservé automatiquement.</DialogDescription></DialogHeader>
          <div className="flex gap-2"><Button type="button" className="flex-1" variant={withSeason === true ? "default" : "outline"} aria-pressed={withSeason === true} onClick={() => setWithSeason(true)}>Oui</Button><Button type="button" className="flex-1" variant={withSeason === false ? "default" : "outline"} aria-pressed={withSeason === false} onClick={() => setWithSeason(false)}>Non</Button></div>
          {withSeason && <label className="block">Numéro de la saison<input type="number" min={1} max={99} className="genos-input mt-2" value={season} onChange={(e) => setSeason(Math.min(99, Math.max(1, Number(e.target.value) || 1)))} /></label>}
          <Button type="button" className="w-full min-h-12 font-semibold" disabled={withSeason === null || busy || (withSeason && (!Number.isInteger(season) || season < 1 || season > 99))} onClick={() => { setError(""); setStep("cover"); }}>Suivant</Button>
        </> : <>
          <DialogHeader><DialogTitle>Ajoutez une photo de couverture ou laissez l’IA la créer</DialogTitle><DialogDescription>Dernière étape avant publication</DialogDescription></DialogHeader>
          <FileButton label="Ajouter une photo de couverture" accept="image/png,image/jpeg,image/webp" disabled={busy} onFile={(f) => { if (f) void finish(() => uploadStudioFile(userId, projectId, f)); }} />
          <Button variant="secondary" disabled={busy} onClick={() => void finish(async () => { const r = await onAiCover(); if (!r.ok) throw new Error(r.error ?? "Couverture IA indisponible."); return null; })}><Sparkles />L’IA crée la couverture</Button>
          {busy && <p className="flex items-center gap-2 text-sm text-muted-foreground"><Upload size={16} />Publication en cours…</p>}
          {error && <p role="alert" className="text-sm text-destructive break-words">{error}</p>}
          <Button type="button" className="w-full" variant="ghost" disabled={busy} onClick={() => setStep("season")}>Retour</Button>
        </>}
      </DialogContent>
    </Dialog>
  );
}

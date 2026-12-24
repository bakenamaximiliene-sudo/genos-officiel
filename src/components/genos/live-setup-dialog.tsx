import { useEffect, useRef, useState } from "react";
import { Camera, CameraOff, FlipHorizontal, Mic, MicOff, Radio, ShieldCheck, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";

type LiveSetupDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

export function LiveSetupDialog({ open, onOpenChange }: LiveSetupDialogProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [audience, setAudience] = useState<"public" | "followers">("public");
  const [cameraEnabled, setCameraEnabled] = useState(true);
  const [micEnabled, setMicEnabled] = useState(true);
  const [facingMode, setFacingMode] = useState<"user" | "environment">("user");
  const [cameraError, setCameraError] = useState("");
  const [starting, setStarting] = useState(false);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;

    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError("La caméra nécessite un navigateur compatible et une connexion HTTPS. Ouvrez GENOS depuis son adresse sécurisée, puis réessayez.");
      return () => { cancelled = true; };
    }

    async function startPreview() {
      try {
        streamRef.current?.getTracks().forEach((track) => track.stop());
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: micEnabled,
          video: cameraEnabled ? { facingMode } : false,
        });
        if (cancelled) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => undefined);
        }
        setCameraError("");
      } catch {
        setCameraError("Autorisez l’accès à la caméra et au micro dans votre navigateur, puis réessayez.");
      }
    }

    void startPreview();
    return () => {
      cancelled = true;
      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
      if (videoRef.current) videoRef.current.srcObject = null;
    };
  }, [open, cameraEnabled, micEnabled, facingMode]);

  function close() {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    onOpenChange(false);
  }

  function requestStart() {
    setStarting(true);
    setCameraError("La préparation caméra fonctionne. La diffusion publique nécessite encore la configuration du serveur de streaming GENOS (LiveKit ou équivalent) et de ses secrets côté serveur. Aucun faux direct ne sera lancé.");
    setStarting(false);
  }

  return (
    <Dialog open={open} onOpenChange={(next) => next ? onOpenChange(true) : close()}>
      <DialogContent className="max-h-[92vh] overflow-y-auto border-white/10 bg-[#101014] text-white sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-xl">
            <span className="flex size-9 items-center justify-center rounded-full bg-red-500/15 text-red-400"><Radio className="size-5" /></span>
            Préparer votre GENOS Live
          </DialogTitle>
          <DialogDescription className="text-white/60">
            Configurez votre caméra, votre micro et les informations de votre direct.
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-5 md:grid-cols-[1.15fr_.85fr]">
          <div className="space-y-3">
            <div className="relative aspect-video overflow-hidden rounded-2xl border border-white/10 bg-black">
              <video ref={videoRef} autoPlay muted playsInline className="h-full w-full object-cover" />
              {!cameraEnabled && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-[#17171d] text-white/60">
                  <CameraOff className="size-9" />
                  <span className="text-sm">Caméra désactivée</span>
                </div>
              )}
              <span className="absolute left-3 top-3 rounded-full bg-black/60 px-3 py-1 text-xs font-semibold tracking-wide">APERÇU PRIVÉ</span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button type="button" variant="secondary" size="sm" onClick={() => setCameraEnabled((v) => !v)}>
                {cameraEnabled ? <CameraOff /> : <Camera />} {cameraEnabled ? "Couper caméra" : "Activer caméra"}
              </Button>
              <Button type="button" variant="secondary" size="sm" onClick={() => setMicEnabled((v) => !v)}>
                {micEnabled ? <MicOff /> : <Mic />} {micEnabled ? "Couper micro" : "Activer micro"}
              </Button>
              <Button type="button" variant="secondary" size="icon" aria-label="Changer de caméra" onClick={() => setFacingMode((v) => v === "user" ? "environment" : "user")}>
                <FlipHorizontal />
              </Button>
            </div>
          </div>

          <div className="space-y-4">
            <label className="block space-y-2 text-sm font-medium">
              Titre du direct
              <input value={title} onChange={(event) => setTitle(event.target.value)} maxLength={120} placeholder="Donnez un titre à votre live" className="genos-input" />
            </label>
            <label className="block space-y-2 text-sm font-medium">
              Description
              <textarea value={description} onChange={(event) => setDescription(event.target.value)} maxLength={2000} rows={4} placeholder="De quoi allez-vous parler ?" className="genos-input py-3" />
            </label>
            <label className="block space-y-2 text-sm font-medium">
              Qui peut regarder ?
              <select value={audience} onChange={(event) => setAudience(event.target.value as "public" | "followers")} className="genos-input">
                <option value="public">Tout le monde</option>
                <option value="followers">Mes abonnés</option>
              </select>
            </label>
            <div className="rounded-xl border border-white/10 bg-white/[.035] p-3 text-xs leading-5 text-white/60">
              <div className="mb-1 flex items-center gap-2 font-semibold text-white/80"><ShieldCheck className="size-4 text-violet-300" /> Votre confidentialité</div>
              L’aperçu caméra reste privé. Le direct ne sera visible qu’après activation du service de diffusion sécurisé.
            </div>
          </div>
        </div>

        {cameraError && <p role="alert" className="rounded-xl border border-amber-400/20 bg-amber-400/10 p-3 text-sm text-amber-200">{cameraError}</p>}
        <div className="flex flex-wrap justify-end gap-2">
          <Button type="button" variant="ghost" onClick={close}><X className="size-4" /> Fermer</Button>
          <Button type="button" disabled={!title.trim() || starting} onClick={requestStart} className="bg-red-600 text-white hover:bg-red-700">
            <Radio className="size-4" /> Démarrer le direct
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

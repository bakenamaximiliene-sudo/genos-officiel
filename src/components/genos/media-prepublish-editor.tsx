import { useEffect, useMemo, useRef, useState } from "react";
import { AudioLines, Check, ChevronLeft, LoaderCircle, Music2, Pause, Play, Search, Scissors, Type, Volume2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { searchMusicCatalog } from "@/lib/music-catalog.functions";

type CatalogProvider = "musicbrainz" | "jamendo" | "freesound";
type Track = { id: string; title: string; artist: string; duration: number | null; previewUrl: string | null; imageUrl: string | null; licenseUrl: string | null; attribution: string; source: CatalogProvider };
const formatTime = (value: number) => {
  if (!Number.isFinite(value)) return "00:00";
  const seconds = Math.max(0, Math.floor(value));
  return `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
};

export function MediaPrepublishEditor({ file, onApply, onCancel }: { file: File; onApply: (file: File, credits: string[]) => void; onCancel: () => void }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const audioRef = useRef<HTMLAudioElement>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const musicSourceRef = useRef<MediaElementAudioSourceNode | null>(null);
  const [sourceUrl, setSourceUrl] = useState("");
  const [duration, setDuration] = useState(0);
  const [start, setStart] = useState(0);
  const [end, setEnd] = useState(0);
  const [volume, setVolume] = useState(1);
  const [musicVolume, setMusicVolume] = useState(0.65);
  const [musicOffset, setMusicOffset] = useState(0);
  const [musicDuration, setMusicDuration] = useState(0);
  const [overlay, setOverlay] = useState("");
  const [tab, setTab] = useState<"music" | "effects">("music");
  const [provider, setProvider] = useState<CatalogProvider>("jamendo");
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Track[]>([]);
  const [selected, setSelected] = useState<Track | null>(null);
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState("");

  useEffect(() => {
    const url = URL.createObjectURL(file);
    setSourceUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  useEffect(() => {
    if (audioRef.current) audioRef.current.volume = musicVolume;
  }, [musicVolume, selected]);

  useEffect(() => () => {
    if (audioContextRef.current && audioContextRef.current.state !== "closed") void audioContextRef.current.close();
  }, []);

  const canExport = typeof MediaRecorder !== "undefined" && typeof HTMLCanvasElement !== "undefined" && Boolean(file.type.startsWith("video/"));
  const trimDuration = useMemo(() => Math.max(0, end - start), [end, start]);

  async function searchCatalog() {
    if (!query.trim()) return;
    setLoading(true); setError(""); setResults([]); setNotice("");
    try {
      const response = await searchMusicCatalog({ data: { provider, query: query.trim() } });
      setResults(response.results as Track[]);
      setNotice(response.notice ?? "");
      if (!response.configured) setError(response.notice ?? "Fournisseur non configuré.");
      else if (!response.results.length) setError("Aucun résultat compatible avec les licences autorisées.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Recherche musicale impossible.");
    } finally { setLoading(false); }
  }

  function togglePreview() {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) {
      if (video.currentTime < start || video.currentTime >= end) video.currentTime = start;
      void video.play(); setPlaying(true);
    } else { video.pause(); setPlaying(false); }
  }

  async function exportEdited() {
    const video = videoRef.current;
    if (!video || !canExport) { setError("L’export vidéo n’est pas pris en charge par ce navigateur. Vous pouvez continuer sans modification exportée."); return; }
    if (trimDuration <= 0.25) { setError("La durée de découpage est invalide."); return; }
    setExporting(true); setProgress(0); setError("");
    let audioContext: AudioContext | null = null;
    let originalSource: MediaStreamAudioSourceNode | null = null;
    let originalGain: GainNode | null = null;
    let musicGain: GainNode | null = null;
    let recorder: MediaRecorder | null = null;
    let animation = 0;
    let stopTimer: ReturnType<typeof setTimeout> | null = null;
    try {
      video.pause();
      if (Math.abs(video.currentTime - start) > 0.05) {
        await new Promise<void>((resolve, reject) => {
          const done = () => { video.removeEventListener("seeked", done); resolve(); };
          video.addEventListener("seeked", done, { once: true });
          video.addEventListener("error", () => reject(new Error("Impossible de préparer la vidéo.")), { once: true });
          video.currentTime = start;
        });
      }
      const canvas = document.createElement("canvas");
      canvas.width = video.videoWidth || 1280;
      canvas.height = video.videoHeight || 720;
      const context = canvas.getContext("2d");
      if (!context) throw new Error("Canvas vidéo indisponible.");
      const canvasStream = canvas.captureStream(30);
      const tracks = [...canvasStream.getVideoTracks()];
      audioContext = audioContextRef.current ?? new AudioContext();
      audioContextRef.current = audioContext;
      if (audioContext.state === "suspended") await audioContext.resume();
      const mix = audioContext.createMediaStreamDestination();
      const originalStream = (video as HTMLVideoElement & { captureStream?: () => MediaStream }).captureStream?.();
      if (originalStream?.getAudioTracks().length) {
        originalSource = audioContext.createMediaStreamSource(new MediaStream(originalStream.getAudioTracks()));
        originalGain = audioContext.createGain(); originalGain.gain.value = volume;
        originalSource.connect(originalGain).connect(mix);
      }
      if (selected?.previewUrl && audioRef.current) {
        musicSourceRef.current ??= audioContext.createMediaElementSource(audioRef.current);
        musicGain = audioContext.createGain(); musicGain.gain.value = musicVolume;
        musicSourceRef.current.disconnect();
        musicSourceRef.current.connect(musicGain).connect(mix);
        audioRef.current.currentTime = musicOffset;
      }
      tracks.push(...mix.stream.getAudioTracks());
      const stream = new MediaStream(tracks);
      const mimeType = ["video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm"].find((type) => MediaRecorder.isTypeSupported(type));
      recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
      const chunks: BlobPart[] = [];
      recorder.ondataavailable = (event) => { if (event.data.size) chunks.push(event.data); };
      const finished = new Promise<Blob>((resolve, reject) => {
        recorder!.onstop = () => resolve(new Blob(chunks, { type: recorder!.mimeType || "video/webm" }));
        recorder!.onerror = () => reject(new Error("L’export vidéo a échoué."));
      });
      const draw = () => {
        if (!context || !video) return;
        context.drawImage(video, 0, 0, canvas.width, canvas.height);
        if (overlay.trim()) {
          const fontSize = Math.max(24, Math.round(canvas.width * 0.045));
          context.font = `700 ${fontSize}px Arial`;
          context.textAlign = "center"; context.textBaseline = "bottom";
          context.lineWidth = Math.max(3, fontSize * 0.12); context.strokeStyle = "rgba(0,0,0,.85)";
          context.fillStyle = "#fff";
          const lines = overlay.split("\\n").slice(0, 3);
          lines.forEach((line, index) => {
            const y = canvas.height - fontSize * (0.8 + (lines.length - 1 - index) * 1.25);
            context.strokeText(line.slice(0, 80), canvas.width / 2, y);
            context.fillText(line.slice(0, 80), canvas.width / 2, y);
          });
        }
        setProgress(Math.min(99, Math.round(((video.currentTime - start) / trimDuration) * 100)));
        if (video.currentTime < end && !video.paused) animation = requestAnimationFrame(draw);
        else if (recorder?.state === "recording") recorder.stop();
      };
      recorder.start(250);
      if (selected?.previewUrl && audioRef.current) { audioRef.current.currentTime = musicOffset; await audioRef.current.play().catch(() => undefined); }
      await video.play();
      animation = requestAnimationFrame(draw);
      stopTimer = setTimeout(() => { if (recorder?.state === "recording") recorder.stop(); }, (trimDuration + 5) * 1000);
      const blob = await finished;
      cancelAnimationFrame(animation);
      if (stopTimer) clearTimeout(stopTimer);
      video.pause(); if (audioRef.current) audioRef.current.pause();
      originalSource?.disconnect(); originalGain?.disconnect(); musicGain?.disconnect();
      if (musicSourceRef.current) { musicSourceRef.current.disconnect(); musicSourceRef.current.connect(audioContext.destination); }
      const extension = blob.type.includes("mp4") ? "mp4" : "webm";
      const output = new File([blob], file.name.replace(/\\.[^.]+$/, "") + `-genos-edit.${extension}`, { type: blob.type });
      setProgress(100);
      onApply(output, selected ? [selected.attribution + (selected.licenseUrl ? ` — ${selected.licenseUrl}` : "")] : []);
    } catch (cause) {
      if (recorder?.state === "recording") recorder.stop();
      if (audioRef.current) audioRef.current.pause();
      originalSource?.disconnect(); originalGain?.disconnect(); musicGain?.disconnect();
      if (musicSourceRef.current && audioContext && audioContext.state !== "closed") {\n        musicSourceRef.current.disconnect();
        musicSourceRef.current.connect(audioContext.destination);
      }
      setError(cause instanceof Error ? cause.message : "Export impossible.");
    } finally {
      cancelAnimationFrame(animation);
      if (stopTimer) clearTimeout(stopTimer);
      setExporting(false);
      setPlaying(false);
    }
  }

  return <section className="fixed inset-0 z-[120] flex h-[100dvh] flex-col overflow-y-auto bg-[#09090f] text-white">
    <header className="sticky top-0 z-20 flex items-center justify-between border-b border-white/10 bg-[#09090f]/95 px-3 py-3 backdrop-blur sm:px-6">
      <div className="flex items-center gap-2"><Button type="button" variant="ghost" size="icon" onClick={onCancel} aria-label="Retour"><ChevronLeft/></Button><div><p className="font-semibold">Modifier avant publication</p><p className="text-xs text-zinc-400">GENOS · Éditeur vidéo</p></div></div>
      <div className="flex items-center gap-2"><Button type="button" variant="ghost" onClick={() => onApply(file, [])} disabled={exporting}>Continuer sans export</Button><Button type="button" onClick={() => void exportEdited()} disabled={exporting || !canExport} className="bg-violet-600 hover:bg-violet-500">{exporting ? <><LoaderCircle className="animate-spin"/> {progress}%</> : <><Check/> Appliquer</>}</Button></div>
    </header>
    <div className="mx-auto grid w-full max-w-6xl flex-1 gap-4 p-3 sm:p-6 lg:grid-cols-[minmax(0,1.2fr)_minmax(300px,.8fr)]">
      <div className="space-y-3">
        <div className="relative mx-auto flex max-h-[58vh] aspect-video items-center justify-center overflow-hidden rounded-2xl border border-white/10 bg-black">
          {sourceUrl && <video ref={videoRef} src={sourceUrl} playsInline preload="metadata" onLoadedMetadata={(event) => { const d = event.currentTarget.duration || 0; setDuration(d); setEnd(d); }} onTimeUpdate={(event) => { if (end > start && event.currentTarget.currentTime >= end && !event.currentTarget.paused) { event.currentTarget.pause(); setPlaying(false); } }} className="max-h-[58vh] w-full object-contain" />}
          {overlay && <div className="pointer-events-none absolute inset-x-4 bottom-8 text-center text-2xl font-black text-white [text-shadow:0_2px_8px_#000]">{overlay}</div>}
          <button type="button" onClick={togglePreview} className="absolute bottom-3 right-3 rounded-full bg-black/70 p-3" aria-label={playing ? "Pause" : "Lecture"}>{playing ? <Pause/> : <Play/>}</button>
        </div>
        <div className="rounded-2xl border border-white/10 bg-white/[.035] p-4">
          <div className="mb-3 flex items-center gap-2 text-sm font-semibold"><Scissors size={17}/> Découper la vidéo</div>
          <div className="grid grid-cols-2 gap-3 text-xs text-zinc-400"><label>Début <strong className="ml-2 text-white">{formatTime(start)}</strong><input type="range" min={0} max={Math.max(0,duration)} step={0.1} value={start} onChange={e=>{const v=Math.min(Number(e.target.value),end-0.5);setStart(Math.max(0,v));if(videoRef.current)videoRef.current.currentTime=Math.max(0,v);}} className="mt-2 w-full accent-violet-500"/></label><label>Fin <strong className="ml-2 text-white">{formatTime(end)}</strong><input type="range" min={0} max={Math.max(0,duration)} step={0.1} value={end} onChange={e=>setEnd(Math.max(start+0.5,Number(e.target.value)))} className="mt-2 w-full accent-violet-500"/></label></div>
          <div className="mt-2 flex justify-between text-xs text-zinc-500"><span>Durée source : {formatTime(duration)}</span><span>Extrait : {formatTime(trimDuration)}</span></div>
          <div className="mt-4 grid grid-cols-2 gap-3"><label className="text-xs text-zinc-400"><span className="flex items-center gap-2"><Volume2 size={15}/>Son original</span><input type="range" min={0} max={1} step={0.05} value={volume} onChange={e=>setVolume(Number(e.target.value))} className="mt-2 w-full accent-violet-500"/></label><label className="text-xs text-zinc-400"><span className="flex items-center gap-2"><Type size={15}/>Texte à l’écran</span><input value={overlay} onChange={e=>setOverlay(e.target.value)} maxLength={100} placeholder="Ajouter un texte…" className="mt-2 w-full rounded-lg border border-white/10 bg-black/40 p-2 text-white"/></label></div>
        </div>
      </div>
      <aside className="space-y-3 rounded-2xl border border-white/10 bg-white/[.035] p-3 sm:p-4">
        <div className="flex gap-2"><button type="button" onClick={()=>{setTab("music");setProvider("jamendo");setResults([]);setError("");}} className={`flex-1 rounded-xl px-3 py-2 text-sm ${tab==="music"?"bg-violet-600":"bg-white/5 text-zinc-400"}`}><Music2 className="mr-2 inline" size={16}/>Musique</button><button type="button" onClick={()=>{setTab("effects");setProvider("freesound");setResults([]);setError("");}} className={`flex-1 rounded-xl px-3 py-2 text-sm ${tab==="effects"?"bg-violet-600":"bg-white/5 text-zinc-400"}`}><AudioLines className="mr-2 inline" size={16}/>Effets sonores</button></div>
        <div className="flex gap-2"><input value={query} onChange={e=>setQuery(e.target.value)} onKeyDown={e=>{if(e.key==="Enter")void searchCatalog();}} placeholder={tab==="music"?"Rechercher une chanson…":"Rechercher un bruitage…"} className="min-w-0 flex-1 rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-sm"/><Button type="button" size="icon" onClick={()=>void searchCatalog()} disabled={loading||!query.trim()} aria-label="Rechercher"><Search size={17}/></Button></div>
        <div className="flex flex-wrap gap-2 text-xs">{tab==="music"&&<button type="button" onClick={()=>setProvider("musicbrainz")} className={`rounded-full px-3 py-1.5 ${provider==="musicbrainz"?"bg-violet-500/30 text-violet-100":"bg-white/5 text-zinc-400"}`}>MusicBrainz · métadonnées</button>}<button type="button" onClick={()=>setProvider(tab==="music"?"jamendo":"freesound")} className={`rounded-full px-3 py-1.5 ${provider!=="musicbrainz"?"bg-violet-500/30 text-violet-100":"bg-white/5 text-zinc-400"}`}>{tab==="music"?"Jamendo · audio":"Freesound · bruitages"}</button></div>
        {notice&&<p className="rounded-lg bg-emerald-500/10 p-2 text-xs text-emerald-200">{notice}</p>}
        {error&&<p role="alert" className="rounded-lg bg-red-500/10 p-2 text-xs text-red-200">{error}</p>}
        {loading&&<p className="py-6 text-center text-sm text-zinc-400"><LoaderCircle className="mr-2 inline animate-spin"/>Recherche…</p>}
        <div className="max-h-[34vh] space-y-2 overflow-y-auto pr-1">
          {results.map(track=><div key={track.id} className={`flex items-center gap-2 rounded-xl border p-2 ${selected?.id===track.id?"border-violet-400 bg-violet-500/10":"border-white/10 bg-black/20"}`}>
            {track.imageUrl?<img src={track.imageUrl} alt="" className="h-11 w-11 rounded-lg object-cover"/>:<div className="grid h-11 w-11 place-items-center rounded-lg bg-white/5"><Music2 size={18}/></div>}
            <div className="min-w-0 flex-1"><p className="truncate text-sm font-medium">{track.title}</p><p className="truncate text-xs text-zinc-400">{track.artist} · {track.source}</p></div>
            {track.previewUrl&&<button type="button" onClick={()=>{setSelected(track);setMusicOffset(0);if(audioRef.current){audioRef.current.src=track.previewUrl!;audioRef.current.play().catch(()=>undefined);}}} className="rounded-full bg-white/10 p-2" aria-label="Écouter l’extrait"><Play size={15}/></button>}
            <button type="button" disabled={!track.previewUrl} onClick={()=>{setSelected(track);setMusicOffset(0);if(audioRef.current){audioRef.current.pause();audioRef.current.src=track.previewUrl??"";}}} className="rounded-lg px-2 py-1 text-xs text-violet-200 disabled:cursor-not-allowed disabled:opacity-40">{!track.previewUrl?"Métadonnées":selected?.id===track.id?"Choisi":"Choisir"}</button>
          </div>)}
          {!loading&&!results.length&&<p className="py-8 text-center text-xs text-zinc-500">Recherchez une musique ou un effet sonore.</p>}
        </div>
        {selected&&<div className="rounded-xl border border-violet-400/20 bg-violet-500/10 p-3"><p className="text-sm font-semibold">{selected.title}</p><p className="text-xs text-zinc-300">{selected.attribution}</p>{selected.licenseUrl&&<a href={selected.licenseUrl} target="_blank" rel="noreferrer" className="mt-1 inline-block text-xs text-violet-200 underline">Consulter la licence</a>}<label className="mt-3 block text-xs text-zinc-400">Volume de la piste<input type="range" min={0} max={1} step={0.05} value={musicVolume} onChange={e=>setMusicVolume(Number(e.target.value))} className="mt-2 w-full accent-violet-500"/></label></div>}
        <div className="space-y-2"><audio ref={audioRef} crossOrigin="anonymous" controls className="w-full" onLoadedMetadata={e=>setMusicDuration(Number.isFinite(e.currentTarget.duration)?e.currentTarget.duration:0)} onSeeked={e=>setMusicOffset(e.currentTarget.currentTime)} onEnded={()=>setPlaying(false)}/>{selected?.previewUrl&&<label className="block text-xs text-zinc-400">Début de l’extrait : {formatTime(musicOffset)}<input type="range" min={0} max={Math.max(0,musicDuration)} step={0.1} value={Math.min(musicOffset,musicDuration)} onChange={e=>{const value=Number(e.target.value);setMusicOffset(value);if(audioRef.current)audioRef.current.currentTime=value;}} className="mt-2 w-full accent-violet-500"/></label>}</div>
        <p className="text-[11px] leading-5 text-zinc-500">Les passages les plus utilisés seront classés uniquement lorsque GENOS disposera de statistiques réelles d’utilisation. MusicBrainz ne fournit pas de fichier audio. Jamendo fournit ici des pré-écoutes, pas nécessairement le morceau complet. Choisissez le début de l’extrait avec le curseur audio. Les extraits Jamendo/Freesound restent soumis à leur licence.</p>
      </aside>
    </div>
    {exporting&&<div className="border-t border-white/10 px-4 py-3 text-xs text-violet-200">Export de la vidéo en cours — {progress}%</div>}
  </section>;
}

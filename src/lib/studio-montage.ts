// Browser-native export: generated clips and their real audio are encoded into one file.
export type MontageClip = { url: string; audio?: string | null; credit?: string; caption?: string };
export async function exportMontage(clips: MontageClip[], title: string, onProgress: (n: number) => void): Promise<File> {
  if (!clips.length) throw new Error('Aucune scène vidéo à assembler.');
  if (!window.MediaRecorder || !HTMLCanvasElement.prototype.captureStream) throw new Error('Ce navigateur ne permet pas le montage. Essayez Chrome ou Edge.');
  const mime = ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'].find(t => MediaRecorder.isTypeSupported(t));
  if (!mime) throw new Error('Format de montage non pris en charge.');
  const canvas = document.createElement('canvas'); canvas.width = 1280; canvas.height = 720;
  const drawing = canvas.getContext('2d'); if (!drawing) throw new Error('Montage indisponible.');
  const audioContext = new AudioContext(); await audioContext.resume();
  const destination = audioContext.createMediaStreamDestination();
  const stream = canvas.captureStream(24); destination.stream.getAudioTracks().forEach(track => stream.addTrack(track));
  const recorder = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 4_000_000 });
  const chunks: Blob[] = []; recorder.ondataavailable = event => { if(event.data.size) chunks.push(event.data); };
  const finished = new Promise<Blob>((resolve, reject) => { recorder.onstop = () => resolve(new Blob(chunks, {type:mime})); recorder.onerror = () => reject(new Error('Encodage du montage impossible.')); });
  const urls: string[] = []; let frame = 0; let currentVideo: HTMLVideoElement | null = null; let currentAudio: HTMLAudioElement | null = null;
  const localUrl = async (url: string) => { const r = await fetch(url); if (!r.ok) throw new Error('Un fichier du montage est indisponible.'); const u = URL.createObjectURL(await r.blob()); urls.push(u); return u; };
  try {
    // Fetch the first clip before recording so network delay cannot create a blank tail.
    const first = clips[0]; if (!first) throw new Error('Montage vide.');
    let pendingUrl = await localUrl(first.url);
    // The GENOS intro is rendered into the export itself, not just overlaid in the web player.
    const introStarted = performance.now();
    recorder.start(1000);
    await new Promise<void>((resolve) => {
      const paintIntro = (now: number) => {
        const elapsed = Math.min(1, (now - introStarted) / 5000);
        drawing.fillStyle = '#030107'; drawing.fillRect(0, 0, canvas.width, canvas.height);
        const trail = drawing.createLinearGradient(0, 0, canvas.width, 0);
        trail.addColorStop(0, 'rgba(155,77,255,0)');
        trail.addColorStop(Math.max(0.01, elapsed), 'rgba(194,137,255,.9)');
        trail.addColorStop(1, 'rgba(155,77,255,0)');
        drawing.fillStyle = trail; drawing.fillRect(0, 355, canvas.width, 5);
        drawing.save(); drawing.textAlign = 'center'; drawing.textBaseline = 'middle';
        drawing.shadowColor = '#9b4dff'; drawing.shadowBlur = 32;
        drawing.fillStyle = '#fff'; drawing.font = '900 100px Georgia, serif';
        drawing.globalAlpha = Math.min(1, elapsed * 5, (1 - elapsed) * 8);
        drawing.fillText('GENOS', canvas.width / 2, canvas.height / 2);
        drawing.restore();
        if (now - introStarted < 5000) frame = requestAnimationFrame(paintIntro);
        else resolve();
      };
      frame = requestAnimationFrame(paintIntro);
    });
    cancelAnimationFrame(frame);
    for (const [index, clip] of clips.entries()) {
      const video = document.createElement('video'); currentVideo = video; video.playsInline = true; video.preload = 'auto'; video.src = pendingUrl;
      await new Promise<void>((resolve,reject) => { video.onloadeddata=()=>resolve(); video.onerror=()=>reject(new Error('Une scène ne peut pas être lue.')); video.load(); });
      const source = audioContext.createMediaElementSource(video); const gain = audioContext.createGain(); gain.gain.value = clip.audio ? 0 : 1; source.connect(gain).connect(destination);
      let audio: HTMLAudioElement | null = null;
      if (clip.audio) { audio = new Audio(await localUrl(clip.audio)); currentAudio=audio; audioContext.createMediaElementSource(audio).connect(destination); }
      const draw = () => {
        drawing.fillStyle = 'black'; drawing.fillRect(0,0,canvas.width,canvas.height);
        const scale=Math.min(canvas.width/video.videoWidth,canvas.height/video.videoHeight); const w=video.videoWidth*scale,h=video.videoHeight*scale;
        drawing.drawImage(video,(canvas.width-w)/2,(canvas.height-h)/2,w,h);
        // Persistent, subtle GENOS watermark is burned into every exported frame.
        drawing.save(); drawing.textAlign='right'; drawing.textBaseline='top';
        drawing.font='italic 900 38px Georgia, serif'; drawing.fillStyle='rgba(220,190,255,.78)';
        drawing.shadowColor='rgba(150,65,255,.7)'; drawing.shadowBlur=12;
        drawing.fillText('G', canvas.width-38, 28); drawing.restore();
        if (clip.credit) { drawing.fillStyle='white'; drawing.font='32px sans-serif'; drawing.textAlign='center'; drawing.fillText(title,canvas.width/2,canvas.height-80,canvas.width-80); drawing.font='22px sans-serif'; drawing.fillText(clip.credit,canvas.width/2,canvas.height-42); }
        if (clip.caption) { drawing.fillStyle='rgba(0,0,0,.72)'; drawing.fillRect(40,canvas.height-150,canvas.width-80,92); drawing.fillStyle='white'; drawing.font='bold 30px sans-serif'; drawing.textAlign='center'; drawing.textBaseline='middle'; drawing.fillText(clip.caption.slice(0,180),canvas.width/2,canvas.height-104,canvas.width-120); drawing.textBaseline='alphabetic'; }
        onProgress(Math.round(((index + (Number.isFinite(video.duration)?video.currentTime/video.duration:0))/clips.length)*100)); frame=requestAnimationFrame(draw);
      };
      draw(); if(recorder.state==='paused') recorder.resume();
      const ended=new Promise<void>((resolve,reject)=>{video.onended=()=>resolve();video.onerror=()=>reject(new Error('Lecture du montage interrompue.'));});
      await video.play(); if(audio) await audio.play();
      await ended; cancelAnimationFrame(frame); audio?.pause(); source.disconnect(); gain.disconnect(); video.pause();
      if(index<clips.length-1) { recorder.pause(); const next=clips[index+1]; if(next) pendingUrl=await localUrl(next.url); }
    }
    recorder.stop(); const blob=await finished; if(!blob.size) throw new Error('Montage vide.');onProgress(100);
    return new File([blob], 'episode-final.webm', {type:'video/webm'});
  } finally {
    cancelAnimationFrame(frame); currentVideo?.pause(); currentAudio?.pause(); if(recorder.state!=='inactive')recorder.stop();
    stream.getTracks().forEach(t=>t.stop()); await audioContext.close(); urls.forEach(u=>URL.revokeObjectURL(u));
  }
}

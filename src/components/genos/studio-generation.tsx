import { useRef, useState } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { Check, LoaderCircle, Play, Square, Download } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { supabase } from '@/integrations/supabase/client';
import { planProject, generateVisual } from '@/lib/ai/studio.functions';
import { requestVideo, pollVideoJob } from '@/lib/ai/video.functions';
import { GENERATION_STAGES, orderedSceneIds } from '@/lib/studio-pipeline';
import { exportMontage, type MontageClip } from '@/lib/studio-montage';
import { uploadStudioFile } from './studio-setup';
import type { Database } from '@/integrations/supabase/types';
type Project=Database['public']['Tables']['projects']['Row'];
export function StudioGeneration({project:p,userId,onSaved}:{project:Project;userId:string;onSaved:()=>Promise<void>}) {
  const plan=useServerFn(planProject), visual=useServerFn(generateVisual), request=useServerFn(requestVideo), poll=useServerFn(pollVideoJob);
  const [active,setActive]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState(''),[progress,setProgress]=useState(0);const stop=useRef(false);
  const stage=async(id:string)=>{if(stop.current)throw new Error('Génération arrêtée après la tâche en cours.');setActive(id);const {error:e}=await supabase.from('projects').update({pipeline_stage:id}).eq('id',p.id);if(e)throw e;};
  const check=(r:{ok:boolean;error?:string})=>{if(!r.ok)throw new Error(r.error??'Génération interrompue.');};
  const makeVideo=async(purpose:'scene'|'intro'|'outro',prompt:string,sceneId?:string)=>{
    let existingQuery=supabase.from('video_jobs').select('*').eq('project_id',p.id).eq('episode_number',p.episode_number).eq('purpose',purpose);
    existingQuery=sceneId?existingQuery.eq('scene_id',sceneId):existingQuery.is('scene_id',null);
    const {data:existing,error:e}=await existingQuery.order('created_at',{ascending:false}).limit(1);
    if(e)throw e;const old=existing?.[0];
    if(old?.status==='completed')return;
    if(old&&['failed','paused','creating'].includes(old.status))throw new Error(old.error||'Une tâche est interrompue. Vérifiez son résultat avant toute nouvelle génération.');
    const id=old?.id??(await request({data:{projectId:p.id,purpose,prompt,model:'google/gemini-omni-1.1-flash',duration:8,ratio:'16:9',...(sceneId?{sceneId}:{})}})).id;
    while(true){ const job=await poll({data:{id}});if(job.status==='completed')return;if(['failed','paused'].includes(job.status))throw new Error(job.error??'Vidéo interrompue.'); if(stop.current)throw new Error('Arrêt demandé. Le clip déjà lancé reste enregistré.');await new Promise(resolve=>setTimeout(resolve,30000)); }
  };
  const assemble=async()=>{
    await stage('assembly');const {data:project}=await supabase.from('projects').select('*').eq('id',p.id).single();if(!project)throw new Error('Projet introuvable.');
    const {data:scenes}=await supabase.from('scenes').select('*').eq('project_id',p.id).eq('episode',p.episode_number).order('position');
    const ids=orderedSceneIds(scenes??[],p.episode_number,project.montage_order);const clips:MontageClip[]=ids.flatMap(id=>{const s=scenes?.find(s=>s.id===id);return s?.video_url?[{url:s.video_url}]:[];});
    const first=clips[0],last=clips.at(-1);if(!first||!last)throw new Error('Générez ou ajoutez au moins une scène vidéo.');
    if(project.intro_video_url)clips.unshift({url:project.intro_video_url,credit:`Épisode ${p.episode_number}`});else if(project.intro_audio_url)clips.unshift({url:first.url,audio:project.intro_audio_url,credit:`Épisode ${p.episode_number}`});
    if(project.outro_video_url)clips.push({url:project.outro_video_url,credit:'Fin'});else if(project.outro_audio_url)clips.push({url:last.url,audio:project.outro_audio_url,credit:'Fin'});
    const file=await exportMontage(clips,project.publication_title??project.title,setProgress);const url=await uploadStudioFile(userId,p.id,file);
    const {error:e}=await supabase.from('projects').update({final_video_url:url,pipeline_stage:'completed',montage_order:ids}).eq('id',p.id);if(e)throw e;await onSaved();setActive('completed');
  };
  const run=async(onlyAssembly=false)=>{
    setBusy(true);setError('');stop.current=false;
    try {
      if(!onlyAssembly){
        const {data:ready}=await supabase.from('scenes').select('id').eq('project_id',p.id).eq('episode',p.episode_number).limit(1);
        await stage('scenario');if(!ready?.length)check(await plan({data:{projectId:p.id,instruction:'Préparer cet épisode pour une vidéo, conserver tous les personnages fournis.'}}));
        await stage('characters');const {data:chars}=await supabase.from('characters').select('id,image_url').eq('project_id',p.id);for(const c of chars??[]){if(stop.current)throw new Error('Arrêt demandé.');if(!c.image_url)check(await visual({data:{target:'character',id:c.id}}));}
        await stage('scenes');const {data:scenes}=await supabase.from('scenes').select('*').eq('project_id',p.id).eq('episode',p.episode_number).order('position');if(!scenes?.length)throw new Error('Le scénario ne contient aucune scène.');
        for(const s of scenes){if(stop.current)throw new Error('Arrêt demandé.');if(!s.image_url)check(await visual({data:{target:'scene',id:s.id}}));}
        await stage('sound');for(const s of scenes){if(!s.video_url)await makeVideo('scene',`${s.visual_prompt || s.description}. Dialogue en français : ${s.dialogue}. Music: ${p.music_style}; ${p.music_description}.`,s.id);}
        const first=scenes[0],last=scenes.at(-1);if(first&&!p.intro_audio_url&&!p.intro_video_url)await makeVideo('intro',`${first.visual_prompt}. Opening credits, best cinematic highlights.`);if(last&&!p.outro_audio_url&&!p.outro_video_url)await makeVideo('outro',`${last.visual_prompt}. Ending credits, best cinematic highlights.`);
      }
      await assemble();
    }catch(e){setError(e instanceof Error?e.message:'Génération interrompue.');await onSaved();}finally{setBusy(false);}
  };
  return <section className="mt-8 max-w-3xl space-y-4 border-t pt-6"><h3 className="text-xl font-semibold">Génération de l’épisode {p.episode_number}</h3><ol className="space-y-3">{GENERATION_STAGES.map((s,i)=><li key={s.id} className="flex items-center gap-3"><span className="grid size-8 shrink-0 place-items-center rounded-full border text-sm">{active==='completed'?<Check size={16}/>:busy&&active===s.id?<LoaderCircle size={16} className="animate-spin"/>:i+1}</span><span>{s.label}</span></li>)}</ol>{active==='assembly'&&busy&&<progress value={progress} max={100} className="w-full"/>}{error&&<p role="alert" className="text-destructive">{error}</p>}<div className="flex flex-wrap gap-2"><Button disabled={busy||!p.steps_saved} onClick={()=>void run()}><Play/>Générer l’épisode étape par étape</Button><Button variant="outline" disabled={busy} onClick={()=>void run(true)}>Assembler les vidéos existantes</Button>{busy&&<Button variant="outline" onClick={()=>{stop.current=true;}}><Square/>Arrêter après la tâche en cours</Button>}</div>{p.final_video_url&&<><video src={p.final_video_url} controls playsInline className="w-full"/><Button asChild variant="outline"><a href={p.final_video_url} download><Download/>Télécharger la vidéo finale</a></Button></>}</section>;
}

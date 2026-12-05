import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { videoRequest } from './video-models';
export const requestVideo = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
.inputValidator((d: unknown) => z.object({ projectId:z.string().uuid(),sceneId:z.string().uuid().optional(),purpose:z.enum(['scene','intro','outro']).default('scene'),prompt:z.string().trim().min(3).max(4000),model:z.enum(['alibaba/wan-3.0','alibaba/wan-3.0-prime','google/gemini-omni-1.1-flash']),duration:z.union([z.literal(4),z.literal(6),z.literal(8)]),ratio:z.enum(['16:9','9:16']) }).parse(d))
.handler(async ({ data, context }) => {
  const {data:p} = await context.supabase.from('projects').select('*').eq('id',data.projectId).eq('user_id',context.userId).maybeSingle();
  if (!p) throw new Error('Projet introuvable.');
  if (data.sceneId) { const {data:s}=await context.supabase.from('scenes').select('id').eq('id',data.sceneId).eq('project_id',p.id).eq('episode',p.episode_number).maybeSingle(); if(!s)throw new Error('Scène introuvable.'); }
  const {supabaseAdmin:db}=await import('@/integrations/supabase/client.server');
  const {data:q,error:qe}=await db.rpc('reserve_ai_quota',{p_user:context.userId});if(qe||!q)throw new Error('Limite quotidienne de générations atteinte.');
  const prompt = data.purpose === 'scene' ? data.prompt : `Opening or ending credits for ${p.publication_title || p.title}. Music style: ${p.music_style}. ${p.music_description}. Compose original music, sung French lyrics: ${data.purpose === 'intro' ? p.intro_lyrics : p.outro_lyrics}. ${data.prompt}`;
  const {data:job,error}=await db.from('video_jobs').insert({user_id:context.userId,project_id:p.id,scene_id:data.sceneId??null,purpose:data.purpose,episode_number:p.episode_number,prompt:prompt.slice(0,4000),model:data.model,duration:data.duration,aspect_ratio:data.ratio,status:'queued'}).select('id').single();
  if(error||!job)throw new Error(error?.code==='23505'?'Une vidéo est déjà en préparation.':'Demande vidéo non enregistrée.');
  return {id:job.id};
});
export const pollVideoJob=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator((d:unknown)=>z.object({id:z.string().uuid()}).parse(d)).handler(async({data,context})=>{
  const {data:row,error}=await context.supabase.from('video_jobs').select('*').eq('id',data.id).eq('user_id',context.userId).maybeSingle();
  if(error||!row)throw new Error('Vidéo introuvable.');
  if(['completed','failed','paused'].includes(row.status))return row;
  const {supabaseAdmin:db}=await import('@/integrations/supabase/client.server');
  const {createVideo,pollVideo,downloadVideo,normalizedVideoStatus}=await import('./video-gateway.server');
  const {EngineError}=await import('./engine.server');
  try {
    if(row.status==='queued'){
      const {data:claimed,error:e}=await db.rpc('claim_video_job',{p_id:row.id});if(e)throw new Error('File vidéo indisponible.');if(!claimed)return row;
      let prompt = row.prompt;
      const {data:chars}=await context.supabase.from('characters').select('name,visual_prompt,image_url').eq('project_id',row.project_id??'');
      prompt += `\nKeep characters consistent: ${(chars??[]).map(c=>`${c.name}: ${c.visual_prompt}`).join('; ')}. Include spoken dialogue, sound effects and original background music.`;
      const refs=(chars??[]).filter(c=>c.image_url).slice(0,1).map(c=>({type:'image_url',image_url:{url:c.image_url,role:'first_frame'}}));
      const job=await createVideo({...videoRequest(row.model,prompt,row.duration,row.aspect_ratio),...(refs.length?{input_references:refs}:{})});
      const {data:u,error:ue}=await db.from('video_jobs').update({gateway_id:job.id,status:normalizedVideoStatus(job.status),progress:job.progress??0}).eq('id',row.id).select('*').single();if(ue||!u)throw new Error('État vidéo non enregistré.');return u;
    }
    if(!row.gateway_id)throw new Error('Résultat de soumission inconnu. Aucune relance automatique pour éviter une double facturation.');
    const job=await pollVideo(row.gateway_id);const status=normalizedVideoStatus(job.status);
    if(status==='failed')throw new Error('OpenRouter n’a pas terminé la génération vidéo.');
    let url=row.output_url;
    if(status==='completed'&&!url){
      const bytes=await downloadVideo(job);const path=`${context.userId}/studio/${row.project_id}/${row.id}.mp4`;
      const {error:up}=await db.storage.from('media').upload(path,bytes,{contentType:'video/mp4',upsert:true});if(up)throw new Error('Stockage de la vidéo impossible.');
      const {data:s}=await db.storage.from('media').createSignedUrl(path,60*60*24*365);if(!s)throw new Error('Lien vidéo indisponible.');url=s.signedUrl;
      if(row.scene_id){const {error:e}=await context.supabase.from('scenes').update({video_url:url}).eq('id',row.scene_id);if(e)throw e;}
      if(row.purpose==='intro'||row.purpose==='outro'){const {error:e}=await context.supabase.from('projects').update(row.purpose==='intro'?{intro_video_url:url}:{outro_video_url:url}).eq('id',row.project_id??'').eq('episode_number',row.episode_number);if(e)throw e;}
    }
    const {data:u,error:e}=await db.from('video_jobs').update({status,progress:job.progress??(status==='completed'?100:0),output_url:url,updated_at:new Date().toISOString()}).eq('id',row.id).select('*').single();if(e||!u)throw new Error('État vidéo non enregistré.');return u;
  }catch(e){
    const msg=e instanceof Error?e.message:'Génération indisponible.';
    // Preserve jobs with remote IDs for download recovery; never resubmit unknown outcomes.
    const status=e instanceof EngineError&&e.kind==='credits'?'paused':row.gateway_id?'paused':'failed';
    const {data:u}=await db.from('video_jobs').update({status,error:msg}).eq('id',row.id).select('*').single();return u??{...row,status,error:msg};
  }
});

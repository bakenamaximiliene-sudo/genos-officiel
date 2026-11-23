import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { videoRequest } from './video-models';

export const requestVideo = createServerFn({method:'POST'}).middleware([requireSupabaseAuth])
.inputValidator((d:unknown)=>z.object({projectId:z.string().uuid(),sceneId:z.string().uuid().optional(),prompt:z.string().trim().min(3).max(4000),model:z.enum(['google/gemini-omni-1.1-flash','google/veo-3.1','google/veo-3.1-fast','google/veo-3.1-lite']),duration:z.union([z.literal(4),z.literal(6),z.literal(8)]),ratio:z.enum(['16:9','9:16'])}).parse(d))
.handler(async({data,context})=>{
 const {data:p}=await context.supabase.from('projects').select('id').eq('id',data.projectId).eq('user_id',context.userId).maybeSingle();
 if(!p)throw new Error('Projet introuvable.');
 if(data.sceneId){const {data:s}=await context.supabase.from('scenes').select('id').eq('id',data.sceneId).eq('project_id',p.id).maybeSingle();if(!s)throw new Error('Scène introuvable.');}
 const {assertGatewayReady}=await import('./gateway-state.server');await assertGatewayReady();
 const {supabaseAdmin:db}=await import('@/integrations/supabase/client.server');
 const {data:q,error:qe}=await db.rpc('reserve_ai_quota',{p_user:context.userId});if(qe||!q)throw new Error('Limite quotidienne de générations atteinte.');
 const {data:job,error}=await db.from('video_jobs').insert({user_id:context.userId,project_id:p.id,scene_id:data.sceneId??null,prompt:data.prompt,model:data.model,duration:data.duration,aspect_ratio:data.ratio,status:'queued'}).select('id').single();
 if(error||!job)throw new Error(error?.code==='23505'?'Une vidéo est déjà en préparation sur votre compte.':'Demande vidéo non enregistrée.');
 return {id:job.id};
});
export const pollVideoJob=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator((d:unknown)=>z.object({id:z.string().uuid()}).parse(d)).handler(async({data,context})=>{
 const {data:row,error}=await context.supabase.from('video_jobs').select('*').eq('id',data.id).eq('user_id',context.userId).maybeSingle();
 if(error||!row)throw new Error('Vidéo introuvable.');
 if(['completed','failed','paused'].includes(row.status))return row;
 const {supabaseAdmin:db}=await import('@/integrations/supabase/client.server');
 const {assertGatewayReady,pauseGateway}=await import('./gateway-state.server');
 const {createVideo,pollVideo,storeCompletedVideo,VideoGatewayError}=await import('./video-gateway.server');
 const apiKey=process.env['LOVABLE_API_KEY'];if(!apiKey)throw new Error('Service IA non configuré.');
 const config={baseURL:'https://ai.gateway.lovable.dev',apiKey,model:row.model};
 try{
 await assertGatewayReady();
 if(row.status==='queued'){
  const {data:claimed,error:claimError}=await db.rpc('claim_video_job',{p_id:row.id});if(claimError)throw new Error('File vidéo indisponible.');if(!claimed)return row;
  const job=await createVideo(config,videoRequest(row.model,row.prompt,row.duration,row.aspect_ratio));
  const {data:updated,error:e}=await db.from('video_jobs').update({gateway_id:job.id,status:job.status,progress:job.progress??0,updated_at:new Date().toISOString()}).eq('id',row.id).select('*').single();if(e||!updated)throw new Error('État vidéo non enregistré.');return updated;
 }
 if(!row.gateway_id)return row;
 const job=await pollVideo(config,row.gateway_id);
 if(job.status==='failed')throw new Error(job.error?.message??'La génération vidéo a échoué.');
 let url:string|null=null;
 if(job.status==='completed'){
 url=await storeCompletedVideo(config,job,async(_id,download)=>{
  const path=`${context.userId}/studio/${row.project_id}/${row.id}.mp4`;
  const existing=await db.storage.from('media').list(`${context.userId}/studio/${row.project_id}`,{search:`${row.id}.mp4`});
  if(!existing.data?.some(o=>o.name===`${row.id}.mp4`)){
   const bytes=await new Response(await download()).arrayBuffer();
   const up=await db.storage.from('media').upload(path,bytes,{contentType:'video/mp4',upsert:true});if(up.error)throw new Error('Vidéo générée mais stockage impossible.');
  }
  const {data:s,error:e}=await db.storage.from('media').createSignedUrl(path,60*60*24*365);if(e||!s)throw new Error('Lien vidéo indisponible.');
  const publicOrigin=process.env['VITE_SUPABASE_URL'];return publicOrigin?s.signedUrl.replace(process.env['SUPABASE_URL']??publicOrigin,publicOrigin):s.signedUrl;
 });
 if(row.scene_id){const {error:e}=await context.supabase.from('scenes').update({video_url:url}).eq('id',row.scene_id);if(e)throw new Error('Vidéo non rattachée à la scène.');}
 }
 const {data:updated,error:e}=await db.from('video_jobs').update({status:job.status,progress:job.progress??(job.status==='completed'?100:0),output_url:url,updated_at:new Date().toISOString()}).eq('id',row.id).select('*').single();if(e||!updated)throw new Error('État vidéo non enregistré.');return updated;
 }catch(e){
 const msg=e instanceof Error?e.message:'Génération indisponible.';const status=e instanceof VideoGatewayError?e.status:0;
 if(status===402||status===403)await pauseGateway(status,msg);
 const patch={status:status===402||status===403?'paused':'failed',error:msg,updated_at:new Date().toISOString()};
 const {data:updated}=await db.from('video_jobs').update(patch).eq('id',row.id).select('*').single();return updated??{...row,...patch};
 }
});

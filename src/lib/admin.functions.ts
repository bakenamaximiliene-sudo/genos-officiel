import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';

export const getAdminAccess=createServerFn({method:'GET'}).middleware([requireSupabaseAuth]).handler(async({context})=>{
 const {data,error}=await context.supabase.rpc('has_role',{_user_id:context.userId,_role:'admin'});if(error)throw new Error('Accès administrateur indisponible.');return {isAdmin:data===true};
});
export const adminOverview=createServerFn({method:'GET'}).middleware([requireSupabaseAuth]).handler(async({context})=>{
 const {data:allowed,error}=await context.supabase.rpc('has_role',{_user_id:context.userId,_role:'admin'});if(error||!allowed)throw new Error('Accès administrateur refusé.');
 const {supabaseAdmin:db}=await import('@/integrations/supabase/client.server');
 const [profiles,contents,reports,jobs,ai]=await Promise.all([
 db.from('profiles').select('id,username,display_name,status,is_verified,is_official').order('created_at',{ascending:false}).limit(100),
 db.from('published_contents').select('id,title,status,creator_profile_id').order('created_at',{ascending:false}).limit(100),
 db.from('reports').select('id,reason,target_content_id,target_profile_id,created_at').order('created_at',{ascending:false}).limit(100),
 db.from('video_jobs').select('id,model,status,error,progress,created_at').order('created_at',{ascending:false}).limit(30),
 db.from('ai_gateway_state').select('status,message,requires').eq('id','workspace').maybeSingle()]);
 for(const r of [profiles,contents,reports,jobs,ai])if(r.error)throw new Error('Tableau de bord indisponible.');
 return {profiles:profiles.data??[],contents:contents.data??[],reports:reports.data??[],jobs:jobs.data??[],ai:ai.data};
});
export const adminAction=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator((d:unknown)=>z.discriminatedUnion('action',[
 z.object({action:z.literal('verify'),id:z.number().int(),value:z.boolean()}),
 z.object({action:z.literal('profileStatus'),id:z.number().int(),value:z.enum(['active','suspended'])}),
 z.object({action:z.literal('contentStatus'),id:z.number().int(),value:z.enum(['published','rejected'])}),
 z.object({action:z.literal('resumeAI')})]).parse(d)).handler(async({data,context})=>{
 const {data:allowed,error}=await context.supabase.rpc('has_role',{_user_id:context.userId,_role:'admin'});if(error||!allowed)throw new Error('Accès administrateur refusé.');
 const {supabaseAdmin:db}=await import('@/integrations/supabase/client.server');
 if(data.action==='resumeAI'){
 const {data:s}=await db.from('ai_gateway_state').select('requires').eq('id','workspace').maybeSingle();if(s?.requires==='provider_access')throw new Error('Rétablissez l’accès fournisseur avant de relancer le service.');
 const {error:e}=await db.from('ai_gateway_state').upsert({id:'workspace',status:'ready',message:null,requires:null,updated_at:new Date().toISOString()});if(e)throw new Error('Reprise impossible.');return {ok:true};
 }
 if(data.action==='contentStatus'){const {error:e}=await db.from('published_contents').update({status:data.value}).eq('id',data.id);if(e)throw new Error('Modification impossible.');}
 else {const {data:p}=await db.from('profiles').select('user_id,is_official').eq('id',data.id).single();if(!p)throw new Error('Profil introuvable.');if(p.is_official||p.user_id===context.userId)throw new Error('La page officielle et votre compte sont protégés.');const {error:e}=await db.from('profiles').update(data.action==='verify'?{is_verified:data.value}:{status:data.value}).eq('id',data.id);if(e)throw new Error('Modification impossible.');}
 return {ok:true};
});

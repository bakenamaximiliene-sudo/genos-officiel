import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';

async function isOfficialGenosAccount(userId:string) {
 const {supabaseAdmin:db}=await import('@/integrations/supabase/client.server');
 const {data,error}=await db.from('profiles').select('id').eq('user_id',userId).eq('username','genos').eq('is_official',true).eq('is_verified',true).eq('status','active').maybeSingle();
 if(error)throw new Error('Vérification du compte officiel indisponible.');
 return Boolean(data);
}


export const getAdminAccess=createServerFn({method:'GET'}).middleware([requireSupabaseAuth]).handler(async({context})=>{
 const {data,error}=await context.supabase.rpc('has_role',{_user_id:context.userId,_role:'admin'});if(error)throw new Error('Accès administrateur indisponible.');
 const isAdmin=data===true||await isOfficialGenosAccount(context.userId);return {isAdmin};
});
export const adminOverview=createServerFn({method:'GET'}).middleware([requireSupabaseAuth]).handler(async({context})=>{
 const {data:allowed,error}=await context.supabase.rpc('has_role',{_user_id:context.userId,_role:'admin'});if(error)throw new Error('Accès administrateur indisponible.');if(allowed!==true&&!(await isOfficialGenosAccount(context.userId)))throw new Error('Accès administrateur refusé.');
 const {supabaseAdmin:db}=await import('@/integrations/supabase/client.server');
 const [profiles,contents,reports,jobs,ai]=await Promise.all([
 db.from('profiles').select('id,username,display_name,status,is_verified,is_official').order('created_at',{ascending:false}).limit(100),
 db.from('published_contents').select('id,title,status,creator_profile_id').order('created_at',{ascending:false}).limit(100),
 db.from('reports').select('id,reason,target_content_id,target_profile_id,created_at').order('created_at',{ascending:false}).limit(100),
 db.from('video_jobs').select('id,model,status,error,progress,created_at').order('created_at',{ascending:false}).limit(30),
 db.from('ai_gateway_state').select('status,message,requires').eq('id','workspace').maybeSingle()]);
 for(const r of [profiles,contents,reports,jobs,ai])if(r.error)throw new Error('Tableau de bord indisponible.');
 let users=0,active7Days=0,active30Days=0;const now=Date.now(),weekAgo=now-7*24*60*60*1000,monthAgo=now-30*24*60*60*1000;
 for(let page=1;;page++){const {data,error}=await db.auth.admin.listUsers({page,perPage:1000});if(error)throw new Error('Statistiques utilisateurs indisponibles.');const batch=data.users??[];users+=batch.length;for(const account of batch){const last=account.last_sign_in_at?Date.parse(account.last_sign_in_at):0;if(last>=weekAgo)active7Days++;if(last>=monthAgo)active30Days++;}if(batch.length<1000)break;}
 let publications=0,views=0;for(let offset=0;;offset+=1000){const {data,error}=await db.from('published_contents').select('id,views_count').eq('status','published').eq('rights_confirmed',true).order('id',{ascending:true}).range(offset,offset+999);if(error)throw new Error('Statistiques publications indisponibles.');const batch=data??[];publications+=batch.length;for(const row of batch)views+=Number(row.views_count??0);if(batch.length<1000)break;}
 return {profiles:profiles.data??[],contents:contents.data??[],reports:reports.data??[],jobs:jobs.data??[],ai:ai.data,metrics:{users,active7Days,active30Days,publications,views,premiumAccounts:null,unsubscribedAccounts:null,monthlyRevenue:null}};
});
export const adminAction=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator((d:unknown)=>z.discriminatedUnion('action',[
 z.object({action:z.literal('verify'),id:z.number().int(),value:z.boolean()}),
 z.object({action:z.literal('profileStatus'),id:z.number().int(),value:z.enum(['active','suspended'])}),
 z.object({action:z.literal('contentStatus'),id:z.number().int(),value:z.enum(['published','rejected'])}),
 z.object({action:z.literal('resumeAI')})]).parse(d)).handler(async({data,context})=>{
 const {data:allowed,error}=await context.supabase.rpc('has_role',{_user_id:context.userId,_role:'admin'});if(error)throw new Error('Accès administrateur indisponible.');if(allowed!==true&&!(await isOfficialGenosAccount(context.userId)))throw new Error('Accès administrateur refusé.');
 const {supabaseAdmin:db}=await import('@/integrations/supabase/client.server');
 if(data.action==='resumeAI'){
 const {data:s}=await db.from('ai_gateway_state').select('requires').eq('id','workspace').maybeSingle();if(s?.requires==='provider_access')throw new Error('Rétablissez l’accès fournisseur avant de relancer le service.');
 const {error:e}=await db.from('ai_gateway_state').upsert({id:'workspace',status:'ready',message:null,requires:null,updated_at:new Date().toISOString()});if(e)throw new Error('Reprise impossible.');return {ok:true};
 }
 if(data.action==='contentStatus'){const {error:e}=await db.from('published_contents').update({status:data.value}).eq('id',data.id);if(e)throw new Error('Modification impossible.');}
 else {const {data:p}=await db.from('profiles').select('user_id,is_official').eq('id',data.id).single();if(!p)throw new Error('Profil introuvable.');if(p.is_official||p.user_id===context.userId)throw new Error('La page officielle et votre compte sont protégés.');const {error:e}=await db.from('profiles').update(data.action==='verify'?{is_verified:data.value}:{status:data.value}).eq('id',data.id);if(e)throw new Error('Modification impossible.');}
 return {ok:true};
});


const adPlacementSchema=z.array(z.object({
 placement_key:z.enum(['home','feed','shorts','moviebox','video']),
 network:z.enum(['off','aads','monetag']),
 enabled:z.boolean(),
 aads_unit_id:z.string().max(40),
 monetag_zone_id:z.string().max(80),
 monetag_script_url:z.string().max(500),
 frequency:z.number().int().min(1).max(100),
})).length(5);

export const getAdPlacementSettings=createServerFn({method:'GET'}).handler(async()=>{
 const {supabaseAdmin}=await import('@/integrations/supabase/client.server');
 const db=supabaseAdmin as any;
 const {data,error}=await db.from('ad_placement_settings').select('placement_key,network,enabled,aads_unit_id,monetag_zone_id,monetag_script_url,frequency');
 if(error)throw new Error('Configuration publicitaire indisponible.');
 return data??[];
});

export const saveAdPlacementSettings=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator((d:unknown)=>adPlacementSchema.parse(d)).handler(async({data,context})=>{
 const {data:allowed,error}=await context.supabase.rpc('has_role',{_user_id:context.userId,_role:'admin'});
 if(error)throw new Error('Accès administrateur indisponible.');
 if(allowed!==true&&!(await isOfficialGenosAccount(context.userId)))throw new Error('Accès administrateur refusé.');
 const {supabaseAdmin}=await import('@/integrations/supabase/client.server');
 const db=supabaseAdmin as any;
 const {error:saveError}=await db.from('ad_placement_settings').upsert(data.map(item=>({...item,updated_at:new Date().toISOString()})),{onConflict:'placement_key'});
 if(saveError)throw new Error('Enregistrement des emplacements publicitaires impossible.');
 return {ok:true};
});


const adPlacementSchema=z.array(z.object({
 placement_key:z.enum(['home','feed','shorts','moviebox','video']),
 network:z.enum(['off','aads','monetag']),
 enabled:z.boolean(),
 aads_unit_id:z.string().max(40),
 monetag_zone_id:z.string().max(80),
 monetag_script_url:z.string().max(500),
 frequency:z.number().int().min(1).max(100),
})).length(5);

export const getAdPlacementSettings=createServerFn({method:'GET'}).handler(async()=>{
 const {supabaseAdmin:db}=await import('@/integrations/supabase/client.server');
 const {data,error}=await db.from('ad_placement_settings').select('placement_key,network,enabled,aads_unit_id,monetag_zone_id,monetag_script_url,frequency');
 if(error)throw new Error('Configuration publicitaire indisponible.');
 return data??[];
});

export const saveAdPlacementSettings=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator((d:unknown)=>adPlacementSchema.parse(d)).handler(async({data,context})=>{
 const {data:allowed,error}=await context.supabase.rpc('has_role',{_user_id:context.userId,_role:'admin'});
 if(error)throw new Error('Accès administrateur indisponible.');
 if(allowed!==true&&!(await isOfficialGenosAccount(context.userId)))throw new Error('Accès administrateur refusé.');
 const {supabaseAdmin:db}=await import('@/integrations/supabase/client.server');
 const {error:saveError}=await db.from('ad_placement_settings').upsert(data.map(item=>({...item,updated_at:new Date().toISOString()})),{onConflict:'placement_key'});
 if(saveError)throw new Error('Enregistrement des emplacements publicitaires impossible.');
 return {ok:true};
});

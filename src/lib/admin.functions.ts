import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { getAdminDashboardStatus, requireAdminDashboard } from '@/lib/admin-dashboard-security.functions';

export const getAdminAccess=createServerFn({method:'GET'}).middleware([requireSupabaseAuth]).inputValidator((d:unknown)=>z.object({adminToken:z.string().min(32).max(128).optional()}).parse(d)).handler(async({data,context})=>{
 return await getAdminDashboardStatus(context,data.adminToken);
});
export const adminOverview=createServerFn({method:'GET'}).middleware([requireSupabaseAuth]).inputValidator((d:unknown)=>z.object({adminToken:z.string().min(32).max(128)}).parse(d)).handler(async({data,context})=>{
 await requireAdminDashboard(context,data.adminToken);
 const {supabaseAdmin}=await import('@/integrations/supabase/client.server');
 const db: import('@supabase/supabase-js').SupabaseClient = supabaseAdmin;
 const [profiles,contents,reports,jobs,ai,restoreRequests,appeals]=await Promise.all([
 db.from('profiles').select('id,username,display_name,status,is_verified,is_official,suspension_reason').order('created_at',{ascending:false}).limit(100),
 db.from('published_contents').select('id,title,status,creator_profile_id').order('created_at',{ascending:false}).limit(100),
 db.from('reports').select('id,reason,target_content_id,target_profile_id,created_at').order('created_at',{ascending:false}).limit(100),
 db.from('video_jobs').select('id,model,status,error,progress,created_at').order('created_at',{ascending:false}).limit(30),
 db.from('ai_gateway_state').select('status,message,requires').eq('id','workspace').maybeSingle(),
 db.from('studio_project_restore_requests').select('id,project_id,user_id,reason,status,created_at,projects!studio_project_restore_requests_project_id_fkey(title,deleted_at)').eq('status','pending').order('created_at',{ascending:true}).limit(100),
 db.from('account_appeals').select('id,user_id,full_name,age,appeal_reason,additional_details,fee_amount,payment_status,status,created_at').order('created_at',{ascending:false}).limit(100)]);
 for(const r of [profiles,contents,reports,jobs,ai,restoreRequests,appeals])if(r.error)throw new Error('Tableau de bord indisponible.');
 let users=0,active7Days=0,active30Days=0;const now=Date.now(),weekAgo=now-7*24*60*60*1000,monthAgo=now-30*24*60*60*1000;
 for(let page=1;;page++){const {data,error}=await db.auth.admin.listUsers({page,perPage:1000});if(error)throw new Error('Statistiques utilisateurs indisponibles.');const batch=data.users??[];users+=batch.length;for(const account of batch){const last=account.last_sign_in_at?Date.parse(account.last_sign_in_at):0;if(last>=weekAgo)active7Days++;if(last>=monthAgo)active30Days++;}if(batch.length<1000)break;}
 let publications=0,views=0;for(let offset=0;;offset+=1000){const {data,error}=await db.from('published_contents').select('id,views_count').eq('status','published').eq('rights_confirmed',true).order('id',{ascending:true}).range(offset,offset+999);if(error)throw new Error('Statistiques publications indisponibles.');const batch=data??[];publications+=batch.length;for(const row of batch)views+=Number(row.views_count??0);if(batch.length<1000)break;}
 return {profiles:profiles.data??[],contents:contents.data??[],reports:reports.data??[],jobs:jobs.data??[],ai:ai.data,restoreRequests:restoreRequests.data??[],appeals:appeals.data??[],metrics:{users,active7Days,active30Days,publications,views,premiumAccounts:null as number | null,unsubscribedAccounts:null,monthlyRevenue:null}};
});
export const adminAction=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator((d:unknown)=>z.discriminatedUnion('action',[
 z.object({action:z.literal('verify'),id:z.number().int(),value:z.boolean()}),
 z.object({action:z.literal('profileStatus'),id:z.number().int(),value:z.enum(['active','suspended']),reason:z.string().trim().max(1000).optional()}),
 z.object({action:z.literal('contentStatus'),id:z.number().int(),value:z.enum(['published','rejected'])}),
 z.object({action:z.literal('resumeAI')}),
 z.object({action:z.literal('restoreProjectRequest'),requestId:z.string().uuid(),decision:z.enum(['approved','rejected'])}),
 z.object({action:z.literal('reviewAccountAppeal'),appealId:z.string().uuid(),decision:z.enum(['approved','rejected']),response:z.string().trim().max(1000).optional()})]).and(z.object({adminToken:z.string().min(32).max(128)})).parse(d)).handler(async({data,context})=>{
 await requireAdminDashboard(context,data.adminToken);
 const {supabaseAdmin}=await import('@/integrations/supabase/client.server');
 const db: import('@supabase/supabase-js').SupabaseClient = supabaseAdmin;
 if(data.action==='reviewAccountAppeal'){
 const {data:appeal,error:appealError}=await db.from('account_appeals').select('id,user_id,status').eq('id',data.appealId).maybeSingle();
 if(appealError||!appeal||appeal.status!=='pending')throw new Error('Recours introuvable ou déjà traité.');
 if(data.decision==='approved'){
  const {error:profileError}=await db.from('profiles').update({status:'active',suspension_reason:null,suspended_at:null}).eq('user_id',appeal.user_id);
  if(profileError)throw new Error('Le compte n’a pas pu être réactivé.');
 }
 const {error:updateError}=await db.from('account_appeals').update({status:data.decision,admin_response:data.response?.trim()||null,reviewed_at:new Date().toISOString(),updated_at:new Date().toISOString()}).eq('id',appeal.id).eq('status','pending');
 if(updateError)throw new Error('Décision du recours impossible à enregistrer.');
 return {ok:true};
 }
 if(data.action==='restoreProjectRequest'){
 const {data:req,error:reqError}=await db.from('studio_project_restore_requests').select('id,project_id,status').eq('id',data.requestId).maybeSingle();if(reqError||!req||req.status!=='pending')throw new Error('Demande introuvable ou déjà traitée.');
 if(data.decision==='approved'){const {data:p,error:pe}=await db.from('projects').select('id,deleted_at').eq('id',req.project_id).maybeSingle();if(pe||!p?.deleted_at||Date.now()-Date.parse(p.deleted_at)>=180*86400000)throw new Error('Le délai de restauration est expiré.');const {error:e1}=await db.from('projects').update({deleted_at:null,updated_at:new Date().toISOString()}).eq('id',req.project_id);if(e1)throw new Error('Restauration du projet impossible.');const {error:e2}=await db.from('published_contents').update({creator_deleted_at:null,expires_at:null,status:'published'}).eq('project_id',req.project_id).eq('creator_deleted_at',p.deleted_at);if(e2)throw new Error('Publication non restaurée.');}
 const {error:e3}=await db.from('studio_project_restore_requests').update({status:data.decision,admin_user_id:context.userId,reviewed_at:new Date().toISOString()}).eq('id',req.id).eq('status','pending');if(e3)throw new Error('Décision non enregistrée.');return {ok:true};
 }
 if(data.action==='resumeAI'){
 const {data:s}=await db.from('ai_gateway_state').select('requires').eq('id','workspace').maybeSingle();if(s?.requires==='provider_access')throw new Error('Rétablissez l’accès fournisseur avant de relancer le service.');
 const {error:e}=await db.from('ai_gateway_state').upsert({id:'workspace',status:'ready',message:null,requires:null,updated_at:new Date().toISOString()});if(e)throw new Error('Reprise impossible.');return {ok:true};
 }
 if(data.action==='contentStatus'){const {error:e}=await db.from('published_contents').update({status:data.value}).eq('id',data.id);if(e)throw new Error('Modification impossible.');}
 else {const {data:p}=await db.from('profiles').select('user_id,is_official').eq('id',data.id).single();if(!p)throw new Error('Profil introuvable.');if(p.is_official||p.user_id===context.userId)throw new Error('La page officielle et votre compte sont protégés.');const profileUpdate=data.action==='verify'?{is_verified:data.value}:data.value==='suspended'?{status:'suspended',suspension_reason:data.reason?.trim(),suspended_at:new Date().toISOString()}:{status:'active',suspension_reason:null,suspended_at:null};if(data.action==='profileStatus'&&data.value==='suspended'&&!profileUpdate.suspension_reason)throw new Error('Un motif de suspension est obligatoire.');const {error:e}=await (db as any).from('profiles').update(profileUpdate).eq('id',data.id);if(e)throw new Error('Modification impossible.');}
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

export const saveAdPlacementSettings=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator((d:unknown)=>z.object({rows:adPlacementSchema,adminToken:z.string().min(32).max(128)}).parse(d)).handler(async({data,context})=>{
 await requireAdminDashboard(context,data.adminToken);
 const {supabaseAdmin}=await import('@/integrations/supabase/client.server');
 const db=supabaseAdmin as any;
 const {error:saveError}=await db.from('ad_placement_settings').upsert(data.rows.map(item=>({...item,updated_at:new Date().toISOString()})),{onConflict:'placement_key'});
 if(saveError)throw new Error('Enregistrement des emplacements publicitaires impossible.');
 return {ok:true};
});

export const saveAdminAnimeVote=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator((d:unknown)=>z.object({
 adminToken:z.string().min(32).max(128),
 p_month_key:z.string().regex(/^\d{4}-\d{2}-01$/),
 p_left_name:z.string().min(1).max(200),p_left_image_url:z.string().max(2000),p_left_tagline:z.string().max(2000),
 p_right_name:z.string().min(1).max(200),p_right_image_url:z.string().max(2000),p_right_tagline:z.string().max(2000),
 p_starts_at:z.string().datetime(),p_ends_at:z.string().datetime(),p_results_at:z.string().datetime(),
}).parse(d)).handler(async({data,context})=>{
 await requireAdminDashboard(context,data.adminToken);
 const {adminToken,...params}=data;
 const {data:result,error}=await (context.supabase as any).rpc('admin_set_monthly_anime_vote',{
  ...params,p_admin_session_token:adminToken,
 });
 if(error)throw new Error(error.message||'Impossible d’enregistrer le duel.');
 return {ok:true,id:result};
});

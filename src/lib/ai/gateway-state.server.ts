export async function assertGatewayReady() {
 const {supabaseAdmin:db}=await import('@/integrations/supabase/client.server');
 const {data,error}=await db.from('ai_gateway_state').select('*').eq('id','workspace').maybeSingle();
 if(error)throw new Error('État du service IA indisponible.');
 if(data?.status==='paused')throw new Error(data.message??'Service IA en pause.');
}
export async function pauseGateway(status:number,message:string,requires?:string) {
 if(status!==402&&status!==403)return;
 const {supabaseAdmin:db}=await import('@/integrations/supabase/client.server');
 const {error}=await db.from('ai_gateway_state').upsert({id:'workspace',status:'paused',message,requires:requires??'admin_action',updated_at:new Date().toISOString()});
 if(error)throw new Error('État du service IA non enregistré.');
}

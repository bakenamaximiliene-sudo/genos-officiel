import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
const cors={"Access-Control-Allow-Origin":"https://genos-officiel.lovable.app","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS","Content-Type":"application/json"};
const json=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:cors});

async function detectIpCountry(req: Request): Promise<{ name: string; code: string } | null> {
  const ip = req.headers.get("x-real-ip")?.trim()
    || req.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  if (!ip || ip.length > 64 || /[^0-9a-fA-F:.]/.test(ip)) return null;
  try {
    const response = await fetch(`https://ipapi.co/${encodeURIComponent(ip)}/json/`, {
      headers: { "Accept": "application/json", "User-Agent": "GENOS-Country-Detection/1.0" },
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) return null;
    const data = await response.json();
    if (data?.error || typeof data?.country_name !== "string" || typeof data?.country_code !== "string" || !/^[A-Z]{2}$/.test(data.country_code)) return null;
    return { name: data.country_name, code: data.country_code };
  } catch { return null; }
}

async function sha256(v:string){const d=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(v));return [...new Uint8Array(d)].map(b=>b.toString(16).padStart(2,"0")).join("");}
function token(){return [...crypto.getRandomValues(new Uint8Array(32))].map(b=>b.toString(16).padStart(2,"0")).join("");}
const african=["cameroon","cameroun","cote d'ivoire","ivory coast","senegal","nigeria","ghana","gabon","congo","democratic republic of the congo","republique democratique du congo","mali","niger","togo","benin","burkina faso","guinea","guinee","kenya","uganda","tanzania","rwanda","south africa","afrique du sud","morocco","maroc","algeria","algerie","tunisia","tunisie","egypt","egypte","angola","zambia","zimbabwe","ethiopia","ethiopie","madagascar","mozambique","namibia","botswana","liberia","sierra leone","gambia","gambie","chad","tchad","central african republic","republique centrafricaine","equatorial guinea","guinee equatoriale","mauritania","mauritanie","somalia","somalie","sudan","soudan","south sudan","soudan du sud"];

function getSupabaseAdminKey(): string | undefined {
  for (const name of ["SUPABASE_SERVICE_ROLE_KEY", "SUPABASE_SECRET_KEY", "SUPABASE_DB_SECRET_KEY", "SUPABASE_SERVICE_ROLE"]) {
    const value = Deno.env.get(name);
    if (value?.trim()) return value.trim();
  }
  const plural = Deno.env.get("SUPABASE_SECRET_KEYS");
  if (plural) {
    try {
      const keys = JSON.parse(plural);
      if (keys && typeof keys === "object") {
        const preferred = keys.default;
        if (typeof preferred === "string" && preferred.trim()) return preferred.trim();
        const first = Object.values(keys).find((value) => typeof value === "string" && value.trim());
        if (typeof first === "string") return first.trim();
      }
    } catch (error) {
      console.error("SUPABASE_SECRET_KEYS is not valid JSON", error);
    }
  }
  return undefined;
}

Deno.serve(async(req)=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:cors});
 if(req.method!=="POST")return json({error:"Method not allowed"},405);
 const url=(Deno.env.get("SUPABASE_URL") ?? Deno.env.get("SUPABASE_DB_URL")),key=getSupabaseAdminKey(),pub=Deno.env.get("VIAZIPAY_PUBLIC_KEY"),priv=(Deno.env.get("VIAZIPAY_PRIVATE_KEY") ?? Deno.env.get("VIAZIPAY_PRIMATE_KEY") ?? Deno.env.get("VIAZIPAY_SECRET_KEY"));
 if(!url||!key||!pub||!priv){const missing=[!url&&"SUPABASE_URL",!key&&"SUPABASE_SERVICE_ROLE_KEY/SUPABASE_SECRET_KEY",!pub&&"VIAZIPAY_PUBLIC_KEY",!priv&&"VIAZIPAY_PRIVATE_KEY"].filter(Boolean);console.error("Payment checkout configuration missing:",missing.join(", "));return json({error:"Configuration serveur de paiement incomplète.",missing},503);}
 const jwt=(req.headers.get("Authorization")??"").replace(/^Bearer\s+/i,"");if(!jwt)return json({error:"Connexion requise"},401);
 const admin=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
 const {data:auth,error:authErr}=await admin.auth.getUser(jwt);if(authErr||!auth.user)return json({error:"Session invalide"},401);
 let b:any;try{b=await req.json()}catch{return json({error:"Requête invalide"},400)}
 const type=String(b.productType??"");
 if(!["boost","advertising","club_creation","club_renewal"].includes(type))return json({error:"Produit non pris en charge"},400);
 const ipCountry=await detectIpCountry(req);
 if(!ipCountry)return json({error:"Impossible de détecter votre pays depuis votre adresse IP. Réessayez sans proxy ou VPN."},503);
 const country=ipCountry.name.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
 let amount=0,currency="USD",productRef:string|null=null,metadata:any={};
 if(type==="boost"){
   const contentId=Number(b.contentId),duration=Number(b.durationDays),budget=Number(b.amount);
   if(!Number.isSafeInteger(contentId)||duration<2||duration>38||budget<5||budget>450||(duration>=7&&budget<10))return json({error:"Durée ou budget Boost invalide"},400);
   const {data:profile}=await admin.from("profiles").select("id,is_official").eq("user_id",auth.user.id).maybeSingle();
   if(!profile)return json({error:"Profil créateur introuvable"},400);
   const {data:content}=await admin.from("published_contents").select("id").eq("id",contentId).eq("creator_profile_id",profile.id).eq("status","published").eq("rights_confirmed",true).not("playback_url","is",null).neq("content_type","post").maybeSingle();
   if(!content)return json({error:"Cette vidéo n'est pas éligible au Boost"},403);
   const {data:boost,error}=await admin.from("movie_box_boosts").insert({owner_user_id:auth.user.id,content_id:contentId,episode_id:b.episodeId??null,duration_days:duration,amount:budget,currency:"USD",status:"pending_payment"}).select("id").single();
   if(error||!boost)return json({error:"Impossible de créer la demande de Boost"},500);
   amount=budget;productRef=boost.id;metadata={duration_days:duration,content_id:contentId};
 } else if(type==="advertising"){
   const africa=african.includes(country);currency=africa?"XAF":"USD";const rate=africa?1000:2;
   const budget=Number(b.budget);
   if(!Number.isFinite(budget)||budget<rate)return json({error:"Le budget doit couvrir au moins 1 000 impressions"},400);
   const destination=String(b.destinationUrl??"").trim();let dest:URL;try{dest=new URL(destination)}catch{return json({error:"URL de destination invalide"},400)}
   if(!["https:","http:"].includes(dest.protocol))return json({error:"URL de destination invalide"},400);
   const name=String(b.name??"").trim();if(name.length<2||name.length>100)return json({error:"Nom de campagne invalide"},400);const contentId=b.contentId==null||b.contentId===""?null:Number(b.contentId);if(contentId!==null){if(!Number.isSafeInteger(contentId))return json({error:"Création Movie Box invalide"},400);const {data:profile}=await admin.from("profiles").select("id").eq("user_id",auth.user.id).maybeSingle();if(!profile)return json({error:"Profil créateur introuvable"},400);const {data:creation}=await admin.from("published_contents").select("id").eq("id",contentId).eq("creator_profile_id",profile.id).eq("status","published").eq("rights_confirmed",true).not("project_id","is",null).not("playback_url","is",null).maybeSingle();if(!creation)return json({error:"Cette création Movie Box ne vous appartient pas ou n’est pas publiée"},403);}
   const {data:campaign,error}=await admin.from("ad_campaigns").insert({owner_user_id:auth.user.id,content_id:contentId,name,creative_description:String(b.description??"").slice(0,500),destination_url:dest.toString(),call_to_action:String(b.callToAction??"En savoir plus"),target_age_min:b.ageMin==null?null:Number(b.ageMin),target_age_max:b.ageMax==null?null:Number(b.ageMax),target_countries:Array.isArray(b.countries)?b.countries.map((x:unknown)=>String(x).slice(0,80)).slice(0,50):[],target_gender:String(b.gender??"all"),target_person_type:String(b.personType??"").slice(0,100)||null,currency,price_per_1000:rate,budget,estimated_impressions:Math.floor(budget/rate*1000),status:"pending_payment"}).select("id").single();
   if(error||!campaign)return json({error:"Impossible d'enregistrer la campagne publicitaire"},500);
   amount=budget;productRef=campaign.id;metadata={price_per_1000:rate,estimated_impressions:Math.floor(budget/rate*1000),content_id:contentId};
 } else {
   const clubId=String(b.clubId??"");
   if(!clubId)return json({error:"Club manquant"},400);
   const {data:club}=await admin.from("creator_clubs").select("id,status").eq("id",clubId).eq("owner_user_id",auth.user.id).maybeSingle();
   if(!club)return json({error:"Club introuvable"},404);
   if(type==="club_creation"&&club.status!=="pending_payment")return json({error:"État du Club invalide"},409);
   if(type==="club_renewal"&&club.status==="suspended")return json({error:"Club suspendu"},403);
   amount=type==="club_creation"?5:3;productRef=clubId;metadata={club_id:clubId,period_months:2};
 }
 const merchant="GENOS-"+type.toUpperCase()+"-"+crypto.randomUUID(),secret=token();
 const {data:order,error:insertErr}=await admin.from("genos_payment_orders").insert({user_id:auth.user.id,product_type:type,product_ref:productRef,amount,currency,country_code:ipCountry.code,merchant_order_id:merchant,provider_reference:merchant,callback_secret_hash:await sha256(secret),metadata}).select("id").single();
 if(insertErr||!order)return json({error:"Impossible de créer la commande de paiement"},500);
 if(type==="boost")await admin.from("movie_box_boosts").update({payment_order_id:order.id}).eq("id",productRef);
 if(type==="advertising")await admin.from("ad_campaigns").update({payment_order_id:order.id}).eq("id",productRef);
 const notif=url+"/functions/v1/viazipay-genos-webhook?token="+secret;
 let response:Response;try{response=await fetch("https://pay.small-deals.com/api/external/checkout",{method:"POST",headers:{"Authorization":"Basic "+btoa(pub+":"+priv),"Content-Type":"application/json"},body:JSON.stringify({order_id:merchant,amount,currency,return_url:"https://genos-officiel.lovable.app/profile?payment=return",cancel_url:"https://genos-officiel.lovable.app/profile?payment=cancel",notif_url:notif,description:"GENOS "+type}),signal:AbortSignal.timeout(15000)})}catch{await admin.from("genos_payment_orders").update({status:"failed"}).eq("id",order.id);return json({error:"ViaziPay est momentanément indisponible"},502)}
 const payload=await response.json().catch(()=>({})),data=payload?.datas??{};const checkoutUrl=String(data.checkout_url??"");
 let parsed:URL|null=null;try{parsed=new URL(checkoutUrl)}catch{}
 if(!response.ok||Number(payload.status)!==200||!parsed||parsed.protocol!=="https:"||parsed.hostname!=="pay.small-deals.com"){await admin.from("genos_payment_orders").update({status:"failed"}).eq("id",order.id);return json({error:"ViaziPay n'a pas fourni un lien de paiement valide"},502)}
 await admin.from("genos_payment_orders").update({checkout_url:checkoutUrl}).eq("id",order.id);
 return json({checkoutUrl,orderId:order.id,amount,currency,productType:type});
});
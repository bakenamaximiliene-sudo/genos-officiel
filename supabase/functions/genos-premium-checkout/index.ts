import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
const cors={"Access-Control-Allow-Origin":"https://genos-officiel.lovable.app","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS","Content-Type":"application/json"};
const json=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:cors});
const plans={
 premium_africa_14d:{amount:3,currency:"USD",days:14},
 premium_weekly:{amount:10,currency:"USD",days:7},
 premium_monthly:{amount:15,currency:"USD",days:30}
} as const;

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
 const bearer=req.headers.get("Authorization")??"";
 const jwt=bearer.replace(/^Bearer\s+/i,"");if(!jwt)return json({error:"Connexion requise"},401);
 const admin=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
 const {data:auth,error:authErr}=await admin.auth.getUser(jwt);if(authErr||!auth.user)return json({error:"Session invalide"},401);
 let body:any;try{body=await req.json()}catch{return json({error:"Requête invalide"},400)}
 const requestedPlan=String(body.plan??"");
 const planAliases:Record<string,keyof typeof plans>={"africa-14d":"premium_africa_14d","weekly":"premium_weekly","monthly":"premium_monthly"};
 const planKey=(planAliases[requestedPlan]??requestedPlan) as keyof typeof plans;
 const plan=plans[planKey];if(!plan)return json({error:"Formule Premium inconnue"},400);
 const ipCountry=await detectIpCountry(req);
 if(!ipCountry)return json({error:"Impossible de détecter votre pays depuis votre adresse IP. Réessayez sans proxy ou VPN."},503);
 const country=ipCountry.name.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
 const africa=["cameroon","cameroun","cote d'ivoire","ivory coast","senegal","nigeria","ghana","gabon","congo","democratic republic of the congo","republique democratique du congo","mali","niger","togo","benin","burkina faso","guinea","guinee","kenya","uganda","tanzania","rwanda","south africa","afrique du sud","morocco","maroc","algeria","algerie","tunisia","tunisie","egypt","egypte","angola","zambia","zimbabwe","ethiopia","ethiopie","madagascar","mozambique","namibia","botswana","liberia","sierra leone","gambia","gambie","chad","tchad","central african republic","republique centrafricaine","equatorial guinea","guinee equatoriale","mauritania","mauritanie","somalia","somalie","sudan","soudan","south sudan","soudan du sud"];
 if(planKey==="premium_africa_14d"&&!africa.includes(country))return json({error:"Cette formule est réservée aux comptes situés en Afrique."},403);
 const merchant="GENOS-PREMIUM-"+crypto.randomUUID(),secret=token();
 const {data:order,error:insertErr}=await admin.from("genos_payment_orders").insert({user_id:auth.user.id,product_type:planKey,amount:plan.amount,currency:plan.currency,country_code:ipCountry.code,merchant_order_id:merchant,provider_reference:merchant,callback_secret_hash:await sha256(secret),metadata:{duration_days:plan.days}}).select("id").single();
 if(insertErr||!order)return json({error:"Impossible de créer la commande"},500);
 const notif=url+"/functions/v1/viazipay-genos-webhook?token="+secret;
 const basic=btoa(pub+":"+priv);
 let response:Response;try{response=await fetch("https://pay.small-deals.com/api/external/checkout",{method:"POST",headers:{"Authorization":"Basic "+basic,"Content-Type":"application/json"},body:JSON.stringify({order_id:merchant,amount:plan.amount,currency:plan.currency,return_url:"https://genos-officiel.lovable.app/premium?payment=return",cancel_url:"https://genos-officiel.lovable.app/premium?payment=cancel",notif_url:notif,description:"GENOS "+planKey}),signal:AbortSignal.timeout(15000)})}catch{await admin.from("genos_payment_orders").update({status:"failed"}).eq("id",order.id);return json({error:"ViaziPay est momentanément indisponible"},502)}
 const payload=await response.json().catch(()=>({}));const data=payload?.datas??{};
 const checkoutUrl=String(data.checkout_url??"");
 let parsed:URL;try{parsed=new URL(checkoutUrl)}catch{parsed=null as any}
 if(!response.ok||Number(payload.status)!==200||!parsed||parsed.protocol!=="https:"||parsed.hostname!=="pay.small-deals.com"){await admin.from("genos_payment_orders").update({status:"failed"}).eq("id",order.id);return json({error:"ViaziPay n'a pas fourni un lien de paiement valide"},502)}
 await admin.from("genos_payment_orders").update({checkout_url:checkoutUrl}).eq("id",order.id);
 return json({checkoutUrl,orderId:order.id});
});
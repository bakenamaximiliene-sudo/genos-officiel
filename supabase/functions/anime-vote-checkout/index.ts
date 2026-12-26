import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: cors });

const africanCountries: Record<string, string> = {
  "algeria":"DZ","algerie":"DZ","angola":"AO","benin":"BJ","botswana":"BW","burkina faso":"BF",
  "burundi":"BI","cabo verde":"CV","cape verde":"CV","cameroun":"CM","cameroon":"CM",
  "central african republic":"CF","republique centrafricaine":"CF","tchad":"TD","chad":"TD",
  "comoros":"KM","comores":"KM","congo":"CG","republique du congo":"CG","democratic republic of the congo":"CD",
  "republique democratique du congo":"CD","cote d'ivoire":"CI","ivory coast":"CI","djibouti":"DJ",
  "egypt":"EG","egypte":"EG","equatorial guinea":"GQ","guinee equatoriale":"GQ","eritrea":"ER",
  "erythree":"ER","eswatini":"SZ","swaziland":"SZ","ethiopia":"ET","ethiopie":"ET","gabon":"GA",
  "gambia":"GM","gambie":"GM","ghana":"GH","guinea":"GN","guinee":"GN","guinea-bissau":"GW",
  "guinee-bissau":"GW","kenya":"KE","lesotho":"LS","liberia":"LR","libye":"LY","libya":"LY",
  "madagascar":"MG","malawi":"MW","mali":"ML","mauritania":"MR","mauritanie":"MR","mauritius":"MU",
  "maurice":"MU","morocco":"MA","maroc":"MA","mozambique":"MZ","namibia":"NA","namibie":"NA",
  "niger":"NE","nigeria":"NG","rwanda":"RW","sao tome and principe":"ST","senegal":"SN",
  "seychelles":"SC","sierra leone":"SL","somalia":"SO","somalie":"SO","south africa":"ZA",
  "afrique du sud":"ZA","south sudan":"SS","soudan du sud":"SS","sudan":"SD","soudan":"SD",
  "tanzania":"TZ","tanzanie":"TZ","togo":"TG","tunisia":"TN","tunisie":"TN","uganda":"UG",
  "zambia":"ZM","zambie":"ZM","zimbabwe":"ZW"
};

const packs = [
  { votes: 100, XAF: 300, USD: 1.00 },
  { votes: 400, XAF: 500, USD: 1.70 },
  { votes: 800, XAF: 700, USD: 3.99 },
  { votes: 1000, XAF: 1500, USD: 5.00 },
];

function normalizeCountry(value: string) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLowerCase();
}

function countryInfo(country: string) {
  const normalized = normalizeCountry(country);
  const code = africanCountries[normalized] ?? (/^[A-Z]{2}$/.test(country.trim()) ? country.trim().toUpperCase() : "INTL");
  const isAfrica = code ? Object.values(africanCountries).includes(code) : false;
  return { code, currency: isAfrica ? "XAF" : "USD" };
}

function randomSecret() {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function sha256(value: string) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}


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

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? Deno.env.get("SUPABASE_DB_URL");
  const serviceKey = getSupabaseAdminKey();
  const publicKey = Deno.env.get("VIAZIPAY_PUBLIC_KEY");
  const privateKey = Deno.env.get("VIAZIPAY_PRIVATE_KEY") ?? Deno.env.get("VIAZIPAY_PRIMATE_KEY") ?? Deno.env.get("VIAZIPAY_SECRET_KEY");
  if (!supabaseUrl || !serviceKey || !publicKey || !privateKey) {
    const missing = [!supabaseUrl && "SUPABASE_URL", !serviceKey && "SUPABASE_SERVICE_ROLE_KEY/SUPABASE_SECRET_KEY", !publicKey && "VIAZIPAY_PUBLIC_KEY", !privateKey && "VIAZIPAY_PRIVATE_KEY"].filter(Boolean);
    console.error("Payment checkout configuration missing:", missing.join(", "));
    return json({ error: "Configuration serveur de paiement incomplète.", missing }, 503);
  }

  const authHeader = req.headers.get("Authorization") ?? "";
  const accessToken = authHeader.replace(/^Bearer\s+/i, "");
  if (!accessToken) return json({ error: "Connexion requise" }, 401);

  const admin = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: authData, error: authError } = await admin.auth.getUser(accessToken);
  const user = authData?.user;
  if (authError || !user) return json({ error: "Session invalide. Reconnectez-vous." }, 401);

  let body: Record<string, unknown>;
  try {
    body = await req.json();
    if (!body || typeof body !== "object" || Array.isArray(body)) throw new Error("invalid");
  } catch {
    return json({ error: "Requête invalide" }, 400);
  }

  const { data: demographics, error: demographicsError } = await admin
    .from("user_demographics")
    .select("country")
    .eq("user_id", user.id)
    .maybeSingle();
  if (demographicsError) return json({ error: "Impossible de vérifier le pays du compte" }, 500);
  const country = String(demographics?.country ?? "").trim();
  if (!country) return json({ error: "Ajoutez votre pays dans votre profil avant d'acheter des votes." }, 400);

  const region = countryInfo(country);
  if (!region.code) return json({ error: "Pays non reconnu. Mettez à jour le pays de votre profil." }, 400);

  if (body.action === "catalog") {
    return json({
      countryCode: region.code,
      currency: region.currency,
      packs: packs.map((pack) => ({
        votes: pack.votes,
        amount: region.currency === "XAF" ? pack.XAF : pack.USD,
        currency: region.currency,
        displayAmount: region.currency === "XAF" ? `${pack.XAF.toLocaleString("fr-FR")} FCFA` : `$${pack.USD.toFixed(2)}`,
      })),
    });
  }

  const packVotes = Number(body.packVotes);
  const pack = packs.find((item) => item.votes === packVotes);
  if (!pack) return json({ error: "Pack de votes invalide" }, 400);

  const amount = region.currency === "XAF" ? pack.XAF : pack.USD;
  const merchantOrderId = `GENOS-VOTE-${crypto.randomUUID()}`;
  const callbackSecret = randomSecret();
  const callbackSecretHash = await sha256(callbackSecret);
  const callbackUrl = `${supabaseUrl}/functions/v1/viazipay-anime-vote-webhook?token=${callbackSecret}`;
  const returnUrl = "https://genos-officiel.lovable.app/vote?payment=return";
  const cancelUrl = "https://genos-officiel.lovable.app/vote?payment=cancel";

  const { data: order, error: insertError } = await admin
    .from("anime_vote_payment_orders")
    .insert({
      user_id: user.id,
      pack_votes: pack.votes,
      amount,
      currency: region.currency,
      country_code: region.code,
      provider: "viazipay",
      provider_reference: merchantOrderId,
      merchant_order_id: merchantOrderId,
      callback_secret_hash: callbackSecretHash,
      status: "pending",
    })
    .select("id")
    .single();

  if (insertError || !order) return json({ error: "Impossible de créer la commande de paiement" }, 500);

  const basic = btoa(`${publicKey}:${privateKey}`);
  let providerResponse: Record<string, unknown>;
  try {
    const response = await fetch("https://pay.small-deals.com/api/external/checkout", {
      method: "POST",
      headers: { "Authorization": `Basic ${basic}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        order_id: merchantOrderId,
        amount,
        currency: region.currency,
        return_url: returnUrl,
        cancel_url: cancelUrl,
        notif_url: callbackUrl,
        description: `GENOS - Pack de ${pack.votes} votes Anime`,
      }),
      signal: AbortSignal.timeout(15000),
    });
    providerResponse = await response.json().catch(() => ({}));
    if (!response.ok || Number(providerResponse.status) !== 200) {
      await admin.from("anime_vote_payment_orders").update({ status: "failed", updated_at: new Date().toISOString() }).eq("id", order.id);
      return json({ error: "ViaziPay n'a pas accepté la création du paiement. Aucun vote n'a été débité.", providerStatus: response.status }, 502);
    }
  } catch {
    await admin.from("anime_vote_payment_orders").update({ status: "failed", updated_at: new Date().toISOString() }).eq("id", order.id);
    return json({ error: "ViaziPay est momentanément injoignable. Aucun vote n'a été débité." }, 502);
  }

  const datas = (providerResponse.datas && typeof providerResponse.datas === "object")
    ? providerResponse.datas as Record<string, unknown> : {};
  const checkoutUrl = String(datas.checkout_url ?? datas.payment_url ?? "");
  if (!checkoutUrl) {
    await admin.from("anime_vote_payment_orders").update({ status: "failed", updated_at: new Date().toISOString() }).eq("id", order.id);
    return json({ error: "ViaziPay n'a pas retourné de lien de paiement valide." }, 502);
  }
  let parsedUrl: URL;
  try { parsedUrl = new URL(checkoutUrl); } catch {
    await admin.from("anime_vote_payment_orders").update({ status: "failed", updated_at: new Date().toISOString() }).eq("id", order.id);
    return json({ error: "Lien de paiement ViaziPay invalide." }, 502);
  }
  if (parsedUrl.protocol !== "https:" || parsedUrl.hostname !== "pay.small-deals.com") {
    await admin.from("anime_vote_payment_orders").update({ status: "failed", updated_at: new Date().toISOString() }).eq("id", order.id);
    return json({ error: "Hôte de paiement ViaziPay non autorisé." }, 502);
  }

  const { error: updateError } = await admin
    .from("anime_vote_payment_orders")
    .update({ checkout_url: checkoutUrl, updated_at: new Date().toISOString() })
    .eq("id", order.id);
  if (updateError) return json({ error: "Le paiement a été créé mais sa commande n'a pas pu être enregistrée." }, 500);

  return json({ checkoutUrl, orderId: order.id, packVotes: pack.votes, amount, currency: region.currency });
});
// Detect the visitor's country using the client IP supplied by Supabase's ingress proxy.
// Never accept a country code sent by the browser and never return or persist the raw IP.
const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Content-Type": "application/json",
};

const json = (body: Record<string, unknown>, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: corsHeaders });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "GET" && req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  // Supabase's ingress supplies these forwarding headers. Do not read country/calling-code
  // values from request body or query parameters, which would be user-controlled.
  const ip = req.headers.get("x-real-ip")?.trim()
    || req.headers.get("x-forwarded-for")?.split(",")[0]?.trim();

  if (!ip || ip.length > 64 || /[^0-9a-fA-F:.]/.test(ip)) {
    return json({ country: null, country_code: null, calling_code: null, source: "unavailable" });
  }

  try {
    const response = await fetch(`https://ipapi.co/${encodeURIComponent(ip)}/json/`, {
      headers: { "Accept": "application/json", "User-Agent": "GENOS-Country-Detection/1.0" },
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) return json({ country: null, country_code: null, calling_code: null, source: "unavailable" });
    const data = await response.json();
    if (data?.error || typeof data?.country_name !== "string" || typeof data?.country_code !== "string" || !/^[A-Z]{2}$/.test(data.country_code)) {
      return json({ country: null, country_code: null, calling_code: null, source: "unavailable" });
    }
    return json({
      country: data.country_name,
      country_code: data.country_code,
      calling_code: typeof data.country_calling_code === "string" ? data.country_calling_code : null,
      source: "ip",
    });
  } catch {
    return json({ country: null, country_code: null, calling_code: null, source: "unavailable" });
  }
});

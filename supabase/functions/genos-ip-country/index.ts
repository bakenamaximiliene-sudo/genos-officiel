// Detect the visitor's country from trusted edge headers or the connecting IP.
// The raw IP is never returned to the browser or persisted by this function.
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

  // Cloudflare's country header is authoritative when the request is routed through Cloudflare.
  const edgeCountry = req.headers.get("cf-ipcountry")?.trim().toUpperCase();
  const validCode = (value: string | null | undefined) =>
    !!value && /^[A-Z]{2}$/.test(value) && value !== "XX" && value !== "T1";

  if (validCode(edgeCountry)) {
    try {
      const response = await fetch(`https://restcountries.com/v3.1/alpha/${edgeCountry}?fields=name,cca2,idd`, {
        headers: { "Accept": "application/json" },
        signal: AbortSignal.timeout(4500),
      });
      if (response.ok) {
        const rows = await response.json();
        const country = Array.isArray(rows) ? rows[0] : rows;
        if (country?.name?.common && country?.cca2) {
          const root = country.idd?.root ?? "";
          const suffix = Array.isArray(country.idd?.suffixes) && country.idd.suffixes.length === 1 ? country.idd.suffixes[0] : "";
          return json({ country: country.name.common, country_code: country.cca2, calling_code: root && suffix ? root + suffix : null, source: "edge" });
        }
      }
    } catch {
      // Fall through to IP lookup when country metadata is unavailable.
    }
  }

  // Prefer a single address supplied by the trusted hosting proxy.
  const ip = req.headers.get("cf-connecting-ip")?.trim()
    || req.headers.get("x-real-ip")?.trim()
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
    if (data?.error || typeof data?.country_name !== "string" || !validCode(data?.country_code)) {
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

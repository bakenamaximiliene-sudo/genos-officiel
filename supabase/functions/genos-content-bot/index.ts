import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-genos-bot-secret, x-genos-admin-session",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: cors });
const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
const db = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });

function plain(value: unknown): string {
  return String(value ?? "").replace(/<[^>]*>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\s+/g, " ").trim();
}
function safeLicense(name: string, url: string): boolean {
  const n = name.trim().toLowerCase();
  if (!url.startsWith("https://") || n.includes("non-commercial") || n.includes("noncommercial") || n.includes("no-derivatives") || n.includes("cc by-nc") || n.includes("cc by-nd")) return false;
  return n.startsWith("cc by") || n.startsWith("cc0") || n.includes("public domain");
}
async function sha256(value: string): Promise<string> {
  const bytes = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, "0")).join("");
}
async function authorize(req: Request, scheduled: boolean): Promise<boolean> {
  if (scheduled) {
    const secret = req.headers.get("x-genos-bot-secret") ?? "";
    if (!secret) return false;
    const [settings] = await Promise.all([
      db.from("genos_content_bot_settings").select("cron_secret_hash").eq("id", true).maybeSingle(),
    ]);
    return !!settings.data?.cron_secret_hash && await sha256(secret) === settings.data.cron_secret_hash;
  }
  const authorization = req.headers.get("Authorization");
  if (!authorization) return false;
  const userClient = createClient(supabaseUrl, anonKey, { global: { headers: { Authorization: authorization } }, auth: { persistSession: false } });
  const { data: { user } } = await userClient.auth.getUser();
  if (!user) return false;
  const sessionToken = req.headers.get("x-genos-admin-session") ?? "";
  if (!sessionToken || sessionToken.length < 32 || sessionToken.length > 128) return false;
  const { data: session, error: sessionError } = await db.from("admin_dashboard_sessions")
    .select("user_id").eq("token_hash", await sha256(sessionToken)).eq("user_id", user.id)
    .is("revoked_at", null).gt("expires_at", new Date().toISOString()).maybeSingle();
  return !sessionError && !!session;
}
type Box = "movie_box" | "box_officiel";
async function scanCommons(query: string, targetBox: Box, limit: number) {
  const searchParams = new URLSearchParams({
    action: "query", format: "json", list: "search", srnamespace: "6",
    srsearch: `filetype:video ${query.replace(/["\']/g, " ").trim()}`,
    srlimit: String(Math.min(Math.max(limit, 1), 30)),
  });
  const headers = { "User-Agent": "GENOSContentBot/1.0 (https://genos-officiel.lovable.app)", Accept: "application/json" };
  const searchResponse = await fetch(`https://commons.wikimedia.org/w/api.php?${searchParams}`, { headers });
  if (!searchResponse.ok) throw new Error(`Wikimedia Commons a répondu ${searchResponse.status}`);
  const searchPayload = await searchResponse.json();
  const titles = (searchPayload.query?.search ?? []).map((item: any) => item.title).filter(Boolean);
  if (!titles.length) return { found: 0, accepted: 0, rejected: 0, query, targetBox };
  const infoParams = new URLSearchParams({
    action: "query", format: "json", prop: "imageinfo", titles: titles.join("|"),
    iiprop: "url|size|mime|extmetadata", iiurlwidth: "640",
  });
  const infoResponse = await fetch(`https://commons.wikimedia.org/w/api.php?${infoParams}`, { headers });
  if (!infoResponse.ok) throw new Error(`Métadonnées Commons indisponibles (${infoResponse.status})`);
  const payload = await infoResponse.json();
  const pages = Object.values(payload.query?.pages ?? {}) as any[];
  let accepted = 0, rejected = 0;
  for (const page of pages) {
    const info = page.imageinfo?.[0];
    if (!info || !String(info.mime ?? "").startsWith("video/") || !info.url || !info.descriptionurl) { rejected++; continue; }
    const meta = info.extmetadata ?? {};
    const licenseName = plain(meta.LicenseShortName?.value);
    const licenseUrl = plain(meta.LicenseUrl?.value);
    if (!safeLicense(licenseName, licenseUrl)) { rejected++; continue; }
    const title = plain(String(page.title ?? "").replace(/^File:/, "").replace(/\\.[^.]+$/, ""));
    const artist = plain(meta.Artist?.value);
    const credit = plain(meta.Credit?.value);
    const attribution = [artist ? `Auteur : ${artist}` : "", credit, `Licence : ${licenseName}`, info.descriptionurl].filter(Boolean).join(" · ");
    const externalId = String(page.pageid ?? page.title);
    const { error } = await db.from("genos_content_bot_items").upsert({
      source: "wikimedia_commons", external_id: externalId, title: title || page.title,
      synopsis: plain(meta.ImageDescription?.value), media_url: info.url, poster_url: info.thumburl ?? null,
      source_url: info.descriptionurl, license_name: licenseName, license_url: licenseUrl,
      attribution, rights_evidence: "Licence et métadonnées vérifiées automatiquement sur la page du fichier Wikimedia Commons.",
      rights_confirmed: true, commercial_use: true, derivative_allowed: true,
      target_box: targetBox, genre: targetBox === "box_officiel" ? "Documentaire" : "Film indépendant",
      duration_seconds: info.duration ? Math.round(Number(info.duration)) : null,
      status: "approved", metadata: { mime: info.mime, width: info.width, height: info.height, timestamp: info.timestamp },
    }, { onConflict: "source,external_id", ignoreDuplicates: true });
    if (error) throw error;
    accepted++;
  }
  return { found: pages.length, accepted, rejected, query, targetBox };
}
async function publishApproved(limit: number) {
  const { data: settings } = await db.from("genos_content_bot_settings").select("weekly_target,daily_publish_limit,enabled").eq("id", true).single();
  if (!settings?.enabled) return { published: 0, reason: "Robot en pause" };
  const now = new Date();
  const monday = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const day = monday.getUTCDay();
  monday.setUTCDate(monday.getUTCDate() - ((day + 6) % 7));
  const { count: weeklyCount } = await db.from("genos_content_bot_items").select("id", { count: "exact", head: true })
    .eq("status", "published").gte("published_at", monday.toISOString());
  const utcDayStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())).toISOString();
  const { count: dailyCount } = await db.from("genos_content_bot_items").select("id", { count: "exact", head: true })
    .eq("status", "published").gte("published_at", utcDayStart);
  const remaining = Math.max(0, settings.weekly_target - (weeklyCount ?? 0));
  const dailyRemaining = Math.max(0, settings.daily_publish_limit - (dailyCount ?? 0));
  const cap = Math.min(limit, dailyRemaining, remaining);
  if (!cap) return { published: 0, weeklyCount: weeklyCount ?? 0, reason: "Objectif hebdomadaire atteint" };
  const { data: items, error } = await db.from("genos_content_bot_items").select("id,title,source")
    .eq("status", "approved").eq("rights_confirmed", true).eq("commercial_use", true)
    .is("published_content_id", null).order("created_at", { ascending: true }).limit(cap);
  if (error) throw error;
  let published = 0;
  const errors: string[] = [];
  for (const item of items ?? []) {
    const { error: publishError } = await db.rpc("publish_genos_bot_item", { _item_id: item.id });
    if (publishError) errors.push(`${item.title}: ${publishError.message}`);
    else published++;
  }
  return { published, weeklyCount: (weeklyCount ?? 0) + published, errors };
}
async function stats() {
  const { data: settings } = await db.from("genos_content_bot_settings").select("enabled,weekly_target,daily_publish_limit,last_run_at,last_run_status,last_run_message").eq("id", true).single();
  const now = new Date();
  const monday = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  monday.setUTCDate(monday.getUTCDate() - ((monday.getUTCDay() + 6) % 7));
  const [{ count: published }, { count: approved }, { count: pending }, { count: rejected }, { data: recent }] = await Promise.all([
    db.from("genos_content_bot_items").select("id", { count: "exact", head: true }).eq("status", "published").gte("published_at", monday.toISOString()),
    db.from("genos_content_bot_items").select("id", { count: "exact", head: true }).eq("status", "approved"),
    db.from("genos_content_bot_items").select("id", { count: "exact", head: true }).eq("status", "pending"),
    db.from("genos_content_bot_items").select("id", { count: "exact", head: true }).eq("status", "rejected"),
    db.from("genos_content_bot_items").select("id,title,source,target_box,status,license_name,created_at,published_at").order("created_at", { ascending: false }).limit(20),
  ]);
  return { settings, weekly: { published: published ?? 0, target: settings?.weekly_target ?? 100 }, queue: { approved: approved ?? 0, pending: pending ?? 0, rejected: rejected ?? 0 }, recent: recent ?? [] };
}
async function scheduledRun() {
  const { data: settings } = await db.from("genos_content_bot_settings").select("enabled").eq("id", true).single();
  if (!settings?.enabled) return { skipped: true, reason: "Robot en pause" };
  const searches = [
    { q: "short film", box: "movie_box" as Box },
    { q: "animated film", box: "movie_box" as Box },
    { q: "documentary film", box: "box_officiel" as Box },
    { q: "educational film", box: "box_officiel" as Box },
  ];
  const scans = [];
  for (const item of searches) {
    try { scans.push(await scanCommons(item.q, item.box, 20)); }
    catch (error) { scans.push({ query: item.q, error: error instanceof Error ? error.message : "Erreur" }); }
  }
  const publication = await publishApproved(15);
  const message = JSON.stringify({ scans, publication });
  await db.from("genos_content_bot_settings").update({
    last_run_at: new Date().toISOString(), last_run_status: "completed", last_run_message: message.slice(0, 4000), updated_at: new Date().toISOString(),
  }).eq("id", true);
  return { scans, publication };
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Méthode non autorisée" }, 405);
  try {
    const body = await req.json();
    const action = String(body.action ?? "");
    const scheduled = action === "scheduled_run";
    const publicAction = action === "public_search" || action === "public_catalog";
    if (!publicAction && !await authorize(req, scheduled)) return json({ error: "Accès refusé" }, 401);

    if (action === "stats") return json(await stats());
    if (action === "set_enabled") {
      const enabled = body.enabled === true;
      const { error } = await db.from("genos_content_bot_settings").update({ enabled, updated_at: new Date().toISOString() }).eq("id", true);
      if (error) throw error;
      return json({ enabled });
    }
    if (action === "scan_commons") {
      const result = await scanCommons(String(body.query ?? '"short film"'), body.target_box === "box_officiel" ? "box_officiel" : "movie_box", Number(body.limit ?? 20));
      return json(result);
    }
    if (action === "add_ifn") {
      const title = String(body.title ?? "").trim();
      const mediaUrl = String(body.media_url ?? "").trim();
      const sourceUrl = String(body.source_url ?? "").trim();
      const rightsEvidence = String(body.rights_evidence ?? "").trim();
      const licenseName = String(body.license_name ?? "Licence de distribution IFN").trim();
      if (!title || !mediaUrl.startsWith("https://") || !sourceUrl.startsWith("https://") || rightsEvidence.length < 8) {
        return json({ error: "Titre, URL HTTPS de lecture, page source et référence de l’accord écrit sont obligatoires." }, 400);
      }
      const externalId = await sha256(`${sourceUrl}| ${mediaUrl}`);
      const { error } = await db.from("genos_content_bot_items").upsert({
        source: "indie_film_network", external_id: externalId, title,
        synopsis: String(body.synopsis ?? ""), media_url: mediaUrl, poster_url: body.poster_url || null,
        source_url: sourceUrl, license_name: licenseName, license_url: sourceUrl,
        attribution: String(body.attribution ?? "The Indie Film Network"),
        rights_evidence: rightsEvidence, rights_confirmed: true, commercial_use: true,
        derivative_allowed: false, target_box: body.target_box === "box_officiel" ? "box_officiel" : "movie_box",
        genre: String(body.genre ?? "Film indépendant"), duration_seconds: Number(body.duration_seconds) || null,
        tvmaze_show_id: Number(body.tvmaze_show_id) || null, tvmaze_episode_id: Number(body.tvmaze_episode_id) || null,
        season_number: Number(body.season_number) || null, episode_number: Number(body.episode_number) || null,
        status: "approved", metadata: { imported_by_admin: true, rights_evidence: rightsEvidence, show_title: String(body.show_title ?? ""), show_synopsis: String(body.show_synopsis ?? "") },
      }, { onConflict: "source,external_id" });
      if (error) throw error;
      return json({ added: true, title });
    }
    if (action === "publish_now") return json(await publishApproved(Number(body.limit ?? 15)));
    if (action === "public_catalog") {
      const targetBox = body.target_box === "movie_box" ? "movie_box" : "box_officiel";
      const { data: contents, error: contentError } = await db.from("published_contents")
        .select("id,title,synopsis,content_type,poster_path,image_url,playback_url,genre,duration_seconds,tvmaze_show_id,published_at,catalog_box")
        .eq("catalog_box", targetBox).eq("status", "published").eq("rights_confirmed", true)
        .order("published_at", { ascending: false }).limit(100);
      if (contentError) throw contentError;
      const ids = (contents ?? []).map((item: any) => item.id);
      if (!ids.length) return json({ contents: [], episodes: [] });
      const { data: episodes, error: episodeError } = await db.from("episodes")
        .select("id,content_id,number,title,playback_url,duration_seconds,season_number,tvmaze_episode_id,source_url,license_name,license_url,attribution")
        .in("content_id", ids).order("season_number").order("number");
      if (episodeError) throw episodeError;
      return json({ contents: contents ?? [], episodes: episodes ?? [] });
    }
    if (action === "public_search") {
      const query = String(body.query ?? "").trim();
      const showId = Number(body.tvmaze_show_id) || null;
      if (query.length < 2 && !showId) return json({ episodes: [] });
      let parentQuery = db.from("published_contents").select("id,title,synopsis,catalog_box,tvmaze_show_id,poster_path")
        .eq("status", "published").eq("rights_confirmed", true);
      if (showId) parentQuery = parentQuery.eq("tvmaze_show_id", showId);
      else parentQuery = parentQuery.ilike("title", `%${query}%`);
      const { data: parents } = await parentQuery.limit(5);
      const ids = (parents ?? []).map((p: any) => p.id);
      if (!ids.length) return json({ episodes: [] });
      const { data: episodes } = await db.from("episodes")
        .select("id,content_id,number,title,playback_url,duration_seconds,season_number,tvmaze_episode_id,source_url,license_name,license_url,attribution")
        .in("content_id", ids).order("season_number").order("number");
      return json({ shows: parents ?? [], episodes: episodes ?? [] });
    }
    if (scheduled) return json(await scheduledRun());
    return json({ error: "Action inconnue" }, 400);
  } catch (error) {
    console.error("genos-content-bot", error);
    return json({ error: error instanceof Error ? error.message : "Erreur interne" }, 500);
  }
});

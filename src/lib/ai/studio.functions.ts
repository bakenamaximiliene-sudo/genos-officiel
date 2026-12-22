import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

type Outcome = { ok: true; message?: string } | { ok: false; waiting: boolean; error: string };

async function admin() {
  return (await import("@/integrations/supabase/client.server")).supabaseAdmin;
}

async function health(provider: string, ok: boolean, err?: string) {
  const db = await admin();
  await db.from("ai_providers").update({ status: ok ? "available" : "error", last_error: ok ? null : (err ?? null), last_checked_at: new Date().toISOString() }).eq("id", provider);
}

async function consumeQuota(userId: string): Promise<boolean> {
  const db = await admin();
  const { data, error } = await db.rpc('reserve_ai_quota', { p_user: userId });
  if (error) throw new Error('Quota indisponible.');
  return Boolean(data);
}

async function startGeneration(row: { user_id: string; project_id: string; kind: "text" | "image"; prompt: string; scene_id?: string; character_id?: string }) {
  const db = await admin();
  const { data, error } = await db.from("generations").insert({ ...row, status: "running" }).select("id").single();
  if (error) throw error;
  return data.id as string;
}
async function finishGeneration(id: string, patch: { status: "succeeded" | "failed" | "waiting"; provider?: string; model?: string; error?: string; output_url?: string }) {
  const db = await admin();
  await db.from("generations").update({ ...patch, finished_at: new Date().toISOString() }).eq("id", id);
}

const KIND_LABEL: Record<string, string> = { drama: "drama", anime: "animé", cartoon: "dessin animé", manga: "manga", video: "vidéo" };

const planSchema = {
  type: "object", additionalProperties: false, required: ["title", "synopsis", "characters", "scenes"],
  properties: {
    title: { type: "string" },
    synopsis: { type: "string" },
    characters: { type: "array", items: { type: "object", additionalProperties: false, required: ["name", "description", "visual_prompt", "voice"],
      properties: { name: { type: "string" }, description: { type: "string" }, visual_prompt: { type: "string" }, voice: { type: "string" } } } },
    scenes: { type: "array", items: { type: "object", additionalProperties: false, required: ["episode", "title", "description", "dialogue", "visual_prompt"],
      properties: { episode: { type: "integer" }, title: { type: "string" }, description: { type: "string" }, dialogue: { type: "string" }, visual_prompt: { type: "string" } } } },
  },
};

// Assistant: develops scenario, characters, dialogues, episodes, scenes and visual prompts.
export const planProject = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ projectId: z.string().uuid(), instruction: z.string().max(4000).default("") }).parse(d))
  .handler(async ({ data, context }): Promise<Outcome> => {
    const { supabase, userId } = context;
    const { data: project } = await supabase.from("projects").select("*").eq("id", data.projectId).maybeSingle();
    if (!project) return { ok: false, waiting: false, error: "Projet introuvable." };
    if (!(await consumeQuota(userId))) return { ok: false, waiting: false, error: "Limite quotidienne de générations atteinte. Réessayez demain." };
    const { data: existingCharacters } = await supabase.from('characters').select('name, description').eq('project_id', project.id);
    const prompt = `Type : ${KIND_LABEL[project.kind]} ${project.style ?? ''}\nÉcris uniquement l'épisode ${project.episode_number}, durée cible ${project.target_duration} secondes. Style musical : ${project.music_style}.\nIdée : ${project.brief}\nScénario fourni : ${project.synopsis}\nPersonnages à conserver : ${JSON.stringify(existingCharacters ?? [])}\n${data.instruction}`;
    const genId = await startGeneration({ user_id: userId, project_id: project.id, kind: "text", prompt });
    try {
      const r = await generateJsonSafe(prompt);
      const plan = JSON.parse(r.value) as { title: string; synopsis: string; characters: any[]; scenes: any[] };
      const saved = await supabase.from("projects").update({ synopsis: plan.synopsis, status: "planned", updated_at: new Date().toISOString() }).eq("id", project.id);
      if (saved.error) throw saved.error;
      const removed = await supabase.from("scenes").delete().eq("project_id", project.id).eq('episode', project.episode_number).is("image_url", null).is('video_url', null);
      if (removed.error) throw removed.error;
      const newCharacters = plan.characters.filter(c => !(existingCharacters ?? []).some(old => old.name.toLowerCase() === String(c.name).toLowerCase()));
      if (newCharacters.length) { const result = await supabase.from("characters").insert(newCharacters.slice(0, 12).map((c) => ({ project_id: project.id, user_id: userId, name: String(c.name).slice(0, 80), description: c.description, visual_prompt: c.visual_prompt, voice: String(c.voice).slice(0, 120) }))); if (result.error) throw result.error; }
      const { count } = await supabase.from("scenes").select("id", { count: "exact", head: true }).eq("project_id", project.id);
      if (plan.scenes.length) { const result = await supabase.from("scenes").insert(plan.scenes.slice(0, 60).map((s, i) => ({ project_id: project.id, user_id: userId, episode: project.episode_number, position: (count ?? 0) + i, title: String(s.title).slice(0, 160), description: s.description, dialogue: s.dialogue, visual_prompt: s.visual_prompt }))); if (result.error) throw result.error; }
      await finishGeneration(genId, { status: "succeeded", provider: r.provider, model: r.model });
      return { ok: true, message: `Plan créé par ${r.model}.` };
    } catch (e) {
      return fail(genId, e);
    }
  });

async function generateJsonSafe(prompt: string) {
  const { generateJson } = await import("./engine.server");
  return generateJson(
    "Tu es l'assistant scénariste de GENOS AI Studio. Écris en français. Développe un scénario original, des personnages cohérents (visage, vêtements, voix décrits précisément pour garder la cohérence), puis découpe en scènes par épisode avec dialogues et un prompt visuel cinématographique détaillé en anglais pour chaque scène. Maximum 8 scènes par épisode.",
    prompt, planSchema, health);
}

async function fail(genId: string, e: unknown): Promise<Outcome> {
  const { EngineError } = await import("./engine.server");
  const waiting = e instanceof EngineError && (e.kind === "credits" || e.kind === "unavailable");
  const msg = e instanceof Error ? e.message : "Erreur inconnue";
  await finishGeneration(genId, { status: waiting ? "waiting" : "failed", error: msg });
  return { ok: false, waiting, error: waiting && !(e instanceof EngineError && e.kind === "credits") ? "Tous les fournisseurs sont momentanément indisponibles. La tâche est enregistrée en attente." : msg };
}

const STYLE: Record<string, string> = {
  drama: "cinematic live-action drama film still, photorealistic, dramatic lighting",
  anime: "high quality Japanese anime key visual, detailed cel shading",
  cartoon: "polished 3D animated feature film still, vibrant colors",
  manga: "black and white manga panel, screentone, ink lines",
  video: "cinematic film still",
};

// Image generation for a scene, character or project cover. Stores the file and links it.
export const generateVisual = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ target: z.enum(["scene", "character", "cover"]), id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }): Promise<Outcome> => {
    const { supabase, userId } = context;
    let projectId: string; let prompt: string; let kind: string;
    const table = data.target === "scene" ? "scenes" : data.target === "character" ? "characters" : "projects";
    if (data.target === "cover") {
      const { data: p } = await supabase.from("projects").select("id, kind, title, synopsis").eq("id", data.id).maybeSingle();
      if (!p) return { ok: false, waiting: false, error: "Projet introuvable." };
      projectId = p.id; kind = p.kind; prompt = `Poster for "${p.title}". ${p.synopsis.slice(0, 600)}`;
    } else {
      const { data: row } = await supabase.from(table as "scenes").select("*").eq("id", data.id).maybeSingle();
      if (!row) return { ok: false, waiting: false, error: "Élément introuvable." };
      const { data: p } = await supabase.from("projects").select("kind").eq("id", row.project_id).single();
      projectId = row.project_id; kind = p?.kind ?? "video";
      if (data.target === "scene") {
        const { data: chars } = await supabase.from("characters").select("name, visual_prompt").eq("project_id", projectId);
        const refs = (chars ?? []).filter((c) => (row.description + row.dialogue).includes(c.name)).map((c) => `${c.name}: ${c.visual_prompt}`).join("; ");
        prompt = `${row.visual_prompt || row.description}${refs ? `. Characters (keep consistent): ${refs}` : ""}`;
      } else {
        const c = row as unknown as { name: string; visual_prompt: string; description: string };
        prompt = `Character reference sheet portrait of ${c.name}. ${c.visual_prompt || c.description}`;
      }
    }
    prompt = `${STYLE[kind] ?? STYLE["video"]}. ${prompt}`;
    if (!(await consumeQuota(userId))) return { ok: false, waiting: false, error: "Limite quotidienne de générations atteinte. Réessayez demain." };
    const genId = await startGeneration({ user_id: userId, project_id: projectId, kind: "image", prompt, ...(data.target === "scene" ? { scene_id: data.id } : data.target === "character" ? { character_id: data.id } : {}) });
    try {
      const { generateImageB64 } = await import("./engine.server");
      const r = await generateImageB64(prompt, health, data.target === 'cover');
      const bytes = Uint8Array.from(atob(r.value), (ch) => ch.charCodeAt(0));
      const db = await admin();
      const path = `${userId}/studio/${projectId}/${genId}.png`;
      const up = await db.storage.from("media").upload(path, bytes, { contentType: "image/png", upsert: true });
      if (up.error) throw new Error("Stockage de l’image impossible.");
      const signed = await db.storage.from("media").createSignedUrl(path, 60 * 60 * 24 * 365 * 10);
      if (!signed.data) throw new Error("Lien de l’image indisponible.");
      const url = signed.data.signedUrl;
      const col = data.target === "cover" ? "cover_url" : "image_url";
      const saved = await supabase.from(table as "scenes").update({ [col]: url } as never).eq("id", data.id);
      if (saved.error) throw new Error('Image non rattachée au projet.');
      await finishGeneration(genId, { status: "succeeded", provider: r.provider, model: r.model, output_url: url });
      return { ok: true };
    } catch (e) {
      return fail(genId, e);
    }
  });

// Publish a studio project to Movie Box (poster + synopsis; episodes added when video files exist).
export const publishProject = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ projectId: z.string().uuid(), rightsConfirmed: z.literal(true), seasonNumber: z.number().int().min(1).max(99).nullable().default(null), coverUrl: z.string().url().max(2000).nullable().default(null) }).parse(d))
  .handler(async ({ data, context }): Promise<Outcome> => {
    const { supabase, userId } = context;
    const { data: me } = await supabase.rpc("my_profile_id");
    if (!me) return { ok: false, waiting: false, error: "Créez d’abord votre profil." };
    const { data: p } = await supabase.from("projects").select("*").eq("id", data.projectId).eq("user_id", userId).maybeSingle();
    if (!p) return { ok: false, waiting: false, error: "Projet introuvable ou accès refusé." };
    if (!p.final_video_url) return { ok: false, waiting: false, error: "Ajoutez une vidéo finale ou importez un montage avant de publier dans Movie Box." };
    const typeMap: Record<string, string> = { drama: "drama", anime: "anime", cartoon: "cartoon", manga: "manga" };
    const projectGenres = Array.isArray(p.genres) && p.genres.length ? p.genres : p.subgenre ? p.subgenre.split(",").map((genre) => genre.trim()).filter(Boolean) : [p.kind];
    const slug = `${p.title.toLowerCase().normalize("NFD").replace(/[^a-z0-9]+/g, "-").slice(0, 100)}-${p.id.slice(0, 8)}`;
    const { error } = await supabase.from("published_contents").insert({
      creator_profile_id: me, slug, title: p.publication_title?.trim() || p.title, synopsis: p.synopsis, content_type: typeMap[p.kind] ?? "video",
      genre: projectGenres.join(", "), poster_path: data.coverUrl ?? p.cover_url, playback_url: p.final_video_url, duration_seconds: p.target_duration, season_number: data.seasonNumber, status: "published", rights_confirmed: true, published_at: new Date().toISOString(), project_id: p.id,
    });
    if (error) return { ok: false, waiting: false, error: error.code === "23505" ? "Ce projet est déjà publié." : `Publication impossible : ${error.message}` };
    await supabase.from("projects").update({ status: "published", ...(data.coverUrl ? { cover_url: data.coverUrl } : {}) }).eq("id", p.id);
    return { ok: true };
  });

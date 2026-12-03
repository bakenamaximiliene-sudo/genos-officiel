// GENOS AI ENGINE — server only. Independent adapters per provider, ordered fallback,
// provider health tracking. Keys never leave the server.
const BASE = "https://ai.gateway.lovable.dev";

export type EngineErrorKind = "credits" | "unavailable" | "invalid" | "refused";
export class EngineError extends Error {
  constructor(public kind: EngineErrorKind, message: string, public status?: number) { super(message); }
}

type Attempt = { provider: string; model: string; status: "ok" | "error"; error?: string };
export type EngineResult<T> = { value: T; provider: string; model: string; attempts: Attempt[] };

function key() {
  const k = process.env["LOVABLE_API_KEY"];
  if (!k) throw new EngineError("invalid", "Le moteur IA n’est pas configuré.");
  return k;
}

async function call(path: string, body: unknown): Promise<any> {
  const res = await fetch(`${BASE}${path}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${key()}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const text = await res.text();
  let json: any = null;
  try { json = JSON.parse(text); } catch { /* non-JSON */ }
  if (!res.ok) {
    const msg = json?.message ?? json?.error?.message ?? `Erreur ${res.status}`;
    if (res.status === 402 || (res.status === 403 && json?.props?.requires !== "model_change"))
      throw new EngineError("credits", "Les crédits IA de l’espace de travail sont épuisés ou bloqués. La tâche est mise en attente.", res.status);
    if (res.status === 429 || res.status >= 500) throw new EngineError("unavailable", msg, res.status);
    if (res.status === 403 || res.status === 404) throw new EngineError("unavailable", msg, res.status);
    throw new EngineError("invalid", msg, res.status);
  }
  return json;
}

// ---------- OpenRouter (user's own key), tried first when configured ----------
const OPENROUTER = "https://openrouter.ai/api/v1";
async function callOpenRouter(body: unknown): Promise<any> {
  const k = process.env["OPENROUTER_API_KEY"];
  if (!k) throw new EngineError("unavailable", "OpenRouter non configuré.");
  const res = await fetch(`${OPENROUTER}/chat/completions`, {
    method: "POST",
    headers: { Authorization: `Bearer ${k}`, "Content-Type": "application/json", "X-Title": "GENOS Studio" },
    body: JSON.stringify(body),
  });
  const text = await res.text();
  let json: any = null;
  try { json = JSON.parse(text); } catch { /* non-JSON */ }
  // OpenRouter failures (its own credits included) fall through to the next provider.
  if (!res.ok) throw new EngineError("unavailable", json?.error?.message ?? `OpenRouter ${res.status}`, res.status);
  return json;
}
const hasOpenRouter = () => Boolean(process.env["OPENROUTER_API_KEY"]);

// ---------- Text adapters (structured JSON) ----------
type ImageAdapter = { provider: string; model: string; run: (prompt: string) => Promise<string> };
type TextAdapter = { provider: string; model: string; run: (system: string, prompt: string, schema: object) => Promise<string> };

const openRouterText: TextAdapter = {
  provider: "openrouter", model: "openai/gpt-4o-mini",
  run: async (system, prompt, schema) => {
    const d = await callOpenRouter({
      model: "openai/gpt-4o-mini",
      messages: [{ role: "system", content: system }, { role: "user", content: prompt }],
      response_format: { type: "json_schema", json_schema: { name: "genos", strict: true, schema } },
    });
    const out = d.choices?.[0]?.message?.content;
    if (!out) throw new EngineError("unavailable", "Réponse vide d’OpenRouter.");
    return out;
  },
};
const openRouterImage: ImageAdapter = {
  provider: "openrouter", model: "google/gemini-2.5-flash-image",
  run: async (prompt) => {
    const d = await callOpenRouter({ model: "google/gemini-2.5-flash-image", messages: [{ role: "user", content: prompt }], modalities: ["image", "text"] });
    const url: string | undefined = d.choices?.[0]?.message?.images?.[0]?.image_url?.url;
    const b64 = url?.split(",")[1];
    if (!b64) throw new EngineError("unavailable", "Aucune image produite par OpenRouter.");
    return b64;
  },
};

const textAdapters: TextAdapter[] = [
  {
    provider: "lovable-openai", model: "openai/gpt-6-astra",
    run: async (system, prompt, schema) => {
      const d = await call("/v1/responses", {
        model: "openai/gpt-6-astra", store: false, reasoning: { effort: "low" },
        input: [{ role: "system", content: system }, { role: "user", content: prompt }],
        text: { format: { type: "json_schema", name: "genos", strict: true, schema } },
      });
      const out = d.output_text ?? d.output?.flatMap((o: any) => o.content ?? []).find((c: any) => c.type === "output_text")?.text;
      if (!out) throw new EngineError("refused", "Réponse vide du fournisseur.");
      return out;
    },
  },
  {
    provider: "lovable-google", model: "google/gemini-3.8-flash",
    run: async (system, prompt, schema) => {
      const d = await call("/v1/chat/completions", {
        model: "google/gemini-3.8-flash",
        messages: [{ role: "system", content: system }, { role: "user", content: prompt }],
        response_format: { type: "json_schema", json_schema: { name: "genos", strict: true, schema } },
      });
      const out = d.choices?.[0]?.message?.content;
      if (!out) throw new EngineError("refused", "Réponse vide du fournisseur.");
      return out;
    },
  },
  {
    provider: "lovable-anthropic", model: "anthropic/claude-sonnet-5",
    run: async (system, prompt, schema) => {
      const d = await call("/v1/messages", {
        model: "anthropic/claude-sonnet-5", max_tokens: 8000, system: `${system}\nRéponds uniquement avec un JSON valide respectant ce schéma : ${JSON.stringify(schema)}`,
        messages: [{ role: "user", content: prompt }],
      });
      const out: string | undefined = d.content?.find((c: any) => c.type === "text")?.text;
      if (!out) throw new EngineError("refused", "Réponse vide du fournisseur.");
      const m = out.match(/\{[\s\S]*\}/);
      return m ? m[0] : out;
    },
  },
];

// ---------- Image adapters ----------
const imageAdapters: ImageAdapter[] = [
  { provider: "lovable-openai", model: "openai/gpt-image-2.5-sunburst", run: async (prompt) => {
      const d = await call("/v1/images/generations", { model: "openai/gpt-image-2.5-sunburst", prompt });
      const b64 = d.data?.[0]?.b64_json; if (!b64) throw new EngineError("refused", "Aucune image produite."); return b64;
  } },
  { provider: "lovable-google", model: "google/gemini-3.1-flash-lite-image", run: async (prompt) => {
      const d = await call("/v1/images/generations", { model: "google/gemini-3.1-flash-lite-image", messages: [{ role: "user", content: prompt }], modalities: ["image", "text"] });
      const b64 = d.data?.[0]?.b64_json; if (!b64) throw new EngineError("refused", "Aucune image produite."); return b64;
  } },
];

async function withFallback<A extends { provider: string; model: string }, T>(
  adapters: A[], fn: (a: A) => Promise<T>, onHealth: (provider: string, ok: boolean, err?: string) => Promise<void>,
): Promise<EngineResult<T>> {
  const attempts: Attempt[] = [];
  let last: EngineError | null = null;
  for (const a of adapters) {
    try {
      const value = await fn(a);
      attempts.push({ provider: a.provider, model: a.model, status: "ok" });
      await onHealth(a.provider, true);
      return { value, provider: a.provider, model: a.model, attempts };
    } catch (e) {
      const err = e instanceof EngineError ? e : new EngineError("unavailable", e instanceof Error ? e.message : "Erreur réseau");
      attempts.push({ provider: a.provider, model: a.model, status: "error", error: err.message });
      await onHealth(a.provider, false, err.message);
      // Credits/refusals concern the whole account or the request itself: other providers can't fix them.
      if (err.kind === "credits" || err.kind === "refused") throw err;
      last = err;
    }
  }
  throw last ?? new EngineError("unavailable", "Aucun fournisseur disponible.");
}

export function generateJson(system: string, prompt: string, schema: object, onHealth: (p: string, ok: boolean, e?: string) => Promise<void>) {
  return withFallback(hasOpenRouter() ? [openRouterText, ...textAdapters] : textAdapters, (a) => a.run(system, prompt, schema), onHealth);
}
export function generateImageB64(prompt: string, onHealth: (p: string, ok: boolean, e?: string) => Promise<void>) {
  return withFallback(hasOpenRouter() ? [openRouterImage, ...imageAdapters] : imageAdapters, (a) => a.run(prompt), onHealth);
}

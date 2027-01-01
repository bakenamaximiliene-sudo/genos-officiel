import { z } from "zod";

export type OrchestratorProvider = "ollama-local";
export type OrchestratorResult = { value: string; provider: OrchestratorProvider; model: string };

const responseSchema = z.object({
  choices: z.array(z.object({
    message: z.object({ content: z.union([z.string(), z.array(z.object({ type: z.string().optional(), text: z.string().optional() }))]).nullish() }),
  })),
});

function localConfig() {
  const baseUrl = (process.env["GENOS_LOCAL_LLM_BASE_URL"] ?? "http://127.0.0.1:11434/v1").replace(/\/$/, "");
  const model = process.env["GENOS_LOCAL_LLM_MODEL"];
  if (!model) return null;
  // Deliberately accepts only loopback or explicitly private/self-hosted hosts.
  const host = new URL(baseUrl).hostname;
  const privateHost = host === "localhost" || host === "127.0.0.1" || host === "::1" ||
    /^10\./.test(host) || /^192\.168\./.test(host) || /^172\.(1[6-9]|2\d|3[01])\./.test(host);
  if (!privateHost && process.env["GENOS_ALLOW_REMOTE_SELF_HOSTED"] !== "true") {
    throw new Error("Le moteur GENOS doit être auto-hébergé. Pour autoriser explicitement votre propre serveur privé, configurez GENOS_ALLOW_REMOTE_SELF_HOSTED=true.");
  }
  return { baseUrl, model, apiKey: process.env["GENOS_LOCAL_LLM_API_KEY"] ?? "ollama" };
}

function extractText(content: unknown): string {
  if (typeof content === "string") return content.trim();
  if (Array.isArray(content)) return content.map((part) =>
    part && typeof part === "object" && "text" in part && typeof part.text === "string" ? part.text : "",
  ).join("").trim();
  return "";
}

/** Free-only local text inference. No hosted model providers and no paid fallback. */
export async function orchestrateJson(
  system: string,
  prompt: string,
  schema: Record<string, unknown>,
  onHealth?: (provider: string, ok: boolean, error?: string) => Promise<void>,
): Promise<OrchestratorResult> {
  const config = localConfig();
  if (!config) throw new Error("Aucun moteur texte open source auto-hébergé n'est configuré. Installez Ollama et définissez GENOS_LOCAL_LLM_MODEL.");
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 120_000);
  try {
    const response = await fetch(`${config.baseUrl}/chat/completions`, {
      method: "POST",
      redirect: "manual",
      signal: controller.signal,
      headers: { Authorization: `Bearer ${config.apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: config.model,
        messages: [
          { role: "system", content: `${system}\n\nRéponds uniquement avec un objet JSON valide, sans Markdown, conforme à ce schéma JSON : ${JSON.stringify(schema)}` },
          { role: "user", content: prompt },
        ],
        temperature: 0.4,
      }),
    });
    if (!response.ok) throw new Error(`Le moteur local a répondu HTTP ${response.status}.`);
    const parsed = responseSchema.parse(await response.json());
    const value = extractText(parsed.choices[0]?.message.content);
    if (!value) throw new Error("Le moteur local n'a retourné aucun texte.");
    JSON.parse(value);
    await onHealth?.("ollama-local", true);
    return { value, provider: "ollama-local", model: config.model };
  } catch (error) {
    await onHealth?.("ollama-local", false, "Moteur local indisponible");
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}

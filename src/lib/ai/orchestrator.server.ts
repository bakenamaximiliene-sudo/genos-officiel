import { z } from "zod";

export type OrchestratorProvider = "groq" | "cloudflare-workers-ai" | "openrouter";
export type OrchestratorResult = { value: string; provider: OrchestratorProvider; model: string };
type ProviderConfig = {
  id: OrchestratorProvider;
  baseUrl: string;
  apiKey: string;
  model: string;
  headers?: Record<string, string>;
};

const responseSchema = z.object({
  choices: z.array(z.object({
    message: z.object({ content: z.union([z.string(), z.array(z.object({ type: z.string().optional(), text: z.string().optional() }))]).nullish() }),
  })),
});

function configuredProviders(): ProviderConfig[] {
  const providers: ProviderConfig[] = [];
  const groqKey = process.env.GROQ_API_KEY;
  const groqModel = process.env.GENOS_GROQ_MODEL;
  if (groqKey && groqModel) providers.push({
    id: "groq", baseUrl: "https://api.groq.com/openai/v1", apiKey: groqKey, model: groqModel,
  });

  const cfKey = process.env.CLOUDFLARE_API_TOKEN;
  const cfAccount = process.env.CLOUDFLARE_ACCOUNT_ID;
  const cfModel = process.env.GENOS_CLOUDFLARE_MODEL;
  if (cfKey && cfAccount && cfModel) providers.push({
    id: "cloudflare-workers-ai",
    baseUrl: `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(cfAccount)}/ai/v1`,
    apiKey: cfKey, model: cfModel,
  });

  const routerKey = process.env.OPENROUTER_API_KEY;
  const routerModel = process.env.GENOS_OPENROUTER_FREE_MODEL;
  // Only route through an explicitly configured :free model to avoid surprise charges.
  if (routerKey && routerModel?.endsWith(":free")) providers.push({
    id: "openrouter", baseUrl: "https://openrouter.ai/api/v1", apiKey: routerKey, model: routerModel,
    headers: { "HTTP-Referer": process.env.GENOS_PUBLIC_URL ?? "https://genos-officiel.lovable.app", "X-Title": "GENOS AI Studio" },
  });
  return providers;
}

function extractText(content: unknown): string {
  if (typeof content === "string") return content.trim();
  if (Array.isArray(content)) return content.map((part) =>
    part && typeof part === "object" && "text" in part && typeof part.text === "string" ? part.text : "",
  ).join("").trim();
  return "";
}

/** Central text-model router. Keys stay server-side; only explicitly configured free models are eligible. */
export async function orchestrateJson(
  system: string,
  prompt: string,
  schema: Record<string, unknown>,
  onHealth?: (provider: string, ok: boolean, error?: string) => Promise<void>,
): Promise<OrchestratorResult> {
  const providers = configuredProviders();
  if (!providers.length) throw new Error("Aucun moteur texte gratuit n’est configuré. Ajoutez les clés API et les identifiants de modèles dans les variables serveur GENOS.");

  const schemaInstruction = `Réponds uniquement avec un objet JSON valide, sans Markdown, conforme à ce schéma JSON : ${JSON.stringify(schema)}`;
  const failures: string[] = [];
  for (const provider of providers) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 45_000);
    try {
      const response = await fetch(`${provider.baseUrl}/chat/completions`, {
        method: "POST",
        redirect: "manual",
        signal: controller.signal,
        headers: {
          Authorization: `Bearer ${provider.apiKey}`,
          "Content-Type": "application/json",
          ...provider.headers,
        },
        body: JSON.stringify({
          model: provider.model,
          messages: [
            { role: "system", content: `${system}\n\n${schemaInstruction}` },
            { role: "user", content: prompt },
          ],
          temperature: 0.4,
        }),
      });
      if (!response.ok) {
        await response.text();
        const reason = `${provider.id}: HTTP ${response.status}`;
        failures.push(reason);
        await onHealth?.(provider.id, false, reason);
        // 401/403 means a bad key or permission; don't retry this provider, continue to the next.
        continue;
      }
      const parsed = responseSchema.parse(await response.json());
      const value = extractText(parsed.choices[0]?.message.content);
      if (!value) throw new Error("Le fournisseur n’a retourné aucun texte.");
      // Reject non-JSON outputs before saving them into a project.
      JSON.parse(value);
      await onHealth?.(provider.id, true);
      return { value, provider: provider.id, model: provider.model };
    } catch (error) {
      const reason = error instanceof Error ? error.name === "AbortError" ? "délai dépassé" : error.message : "erreur inconnue";
      failures.push(`${provider.id}: ${reason}`);
      await onHealth?.(provider.id, false, "Fournisseur indisponible");
    } finally {
      clearTimeout(timeout);
    }
  }
  throw new Error(`Tous les moteurs texte configurés sont indisponibles. ${failures.join(" · ")}`);
}

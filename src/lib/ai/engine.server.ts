import { GatewayError, generateImage, streamResponse } from '@lovable.dev/ai-gateway';
import { z } from 'zod';

export type EngineErrorKind = 'credits' | 'unavailable' | 'invalid' | 'refused';
export class EngineError extends Error {
  constructor(public kind: EngineErrorKind, message: string, public status?: number) { super(message); }
}
export type EngineResult<T> = { value: T; provider: string; model: string };
const completionSchema = z.object({ choices: z.array(z.object({ message: z.object({ content: z.string().nullish(), images: z.array(z.object({ image_url: z.object({ url: z.string() }) })).optional() }) })) });

export async function openRouterFetch(path: string, body?: unknown) {
  const key = process.env['OPENROUTER_API_KEY'];
  if (!key) throw new EngineError('invalid', 'Ajoutez votre clé OpenRouter dans les paramètres du projet.');
  const response = await fetch(`https://openrouter.ai/api/v1${path}`, {
    method: body === undefined ? 'GET' : 'POST',
    // Keep the bearer key from being forwarded to an unexpected redirect target.
    redirect: 'manual',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', 'X-Title': 'GENOS Studio' },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  if (!response.ok) {
    // Never return provider response bodies (they may contain request details).
    await response.text();
    throw new EngineError(response.status === 402 ? 'credits' : 'unavailable', response.status === 402 ? 'Crédits OpenRouter insuffisants. La génération est en pause.' : `OpenRouter est indisponible (${response.status}). La demande n’est pas relancée automatiquement.`, response.status);
  }
  return response;
}
async function routerJson(system: string, prompt: string, schema: object): Promise<EngineResult<string>> {
  const response = await openRouterFetch('/chat/completions', {
    model: 'mistralai/mistral-small-24b-instruct-2501', messages: [{ role: 'system', content: system }, { role: 'user', content: prompt }],
    response_format: { type: 'json_schema', json_schema: { name: 'genos', strict: true, schema } },
  });
  const data = completionSchema.parse(await response.json());
  const value = data.choices[0]?.message.content;
  if (!value) throw new EngineError('refused', 'OpenRouter n’a pas fourni de scénario.');
  return { value, provider: 'openrouter', model: 'mistralai/mistral-small-24b-instruct-2501' };
}
function safeFallback(error: unknown) {
  // An ambiguous failure or provider refusal must never trigger a second billed call.
  return error instanceof GatewayError && error.outcome === 'not_started' && !['rate_limited'].includes(error.code);
}
export async function generateJson(system: string, prompt: string, schema: Record<string, unknown>, onHealth: (p: string, ok: boolean, e?: string) => Promise<void>) {
  try {
    const stream = await streamResponse({ model: 'openai/gpt-6-astra', reasoning: { effort: 'low' },
      input: [{ role: 'system', content: system }, { role: 'user', content: prompt }],
      text: { format: { type: 'json_schema', name: 'genos', strict: true, schema } } });
    let value = '';
    for await (const event of stream) {
      if (event.type === 'response.output_text.delta') value += event.delta;
      if (event.type === 'response.refusal.delta') throw new EngineError('refused', 'Le scénario a été refusé par le service IA.');
    }
    if (!value) throw new EngineError('refused', 'Aucun scénario produit.');
    await onHealth('lovable-openai', true);
    return { value, provider: 'lovable-openai', model: 'openai/gpt-6-astra' };
  } catch (error) {
    await onHealth('lovable-openai', false, 'Scénario indisponible');
    if (!safeFallback(error)) throw error;
    return routerJson(system, prompt, schema);
  }
}
export async function generateImageB64(prompt: string, onHealth: (p: string, ok: boolean, e?: string) => Promise<void>, preferLovable = true): Promise<EngineResult<string>> {
  if (preferLovable) {
    try {
      const data = await generateImage({ model: 'openai/gpt-image-2.5-sunburst', prompt });
      const value = data.data?.[0]?.b64_json;
      if (!value) throw new EngineError('refused', 'Aucune image produite.');
      await onHealth('lovable-openai', true);
      return { value, provider: 'lovable-openai', model: 'openai/gpt-image-2.5-sunburst' };
    } catch (error) { if (!safeFallback(error)) throw error; }
  }
  const response = await openRouterFetch('/chat/completions', { model: 'google/gemini-3.1-flash-lite-image', messages: [{ role: 'user', content: prompt }], modalities: ['image', 'text'] });
  const data = completionSchema.parse(await response.json());
  const url = data.choices[0]?.message.images?.[0]?.image_url.url;
  const value = url?.startsWith('data:image/') ? url.split(',')[1] : undefined;
  if (!value) throw new EngineError('refused', 'Aucune image produite par OpenRouter.');
  return { value, provider: 'openrouter', model: 'google/gemini-3.1-flash-lite-image' };
}

import { z } from 'zod';

export type EngineErrorKind = 'credits' | 'unavailable' | 'invalid' | 'refused';
export class EngineError extends Error {
  constructor(public kind: EngineErrorKind, message: string, public status?: number) { super(message); }
}
export type EngineResult<T> = { value: T; provider: string; model: string };

export async function generateJson(system: string, prompt: string, schema: Record<string, unknown>, onHealth: (p: string, ok: boolean, e?: string) => Promise<void>) {
  const { orchestrateJson } = await import('./orchestrator.server');
  try {
    const result = await orchestrateJson(system, prompt, schema, onHealth);
    return { value: result.value, provider: result.provider, model: result.model };
  } catch (error) {
    throw new EngineError('unavailable', error instanceof Error ? error.message : 'Moteur local open source indisponible.');
  }
}

/**
 * Image generation is intentionally fail-closed until a self-hosted ComfyUI worker
 * with a reviewed workflow is configured. Never call a hosted paid image API.
 */
export async function generateImageB64(_prompt: string, onHealth: (p: string, ok: boolean, e?: string) => Promise<void>, _preferLocal = true): Promise<EngineResult<string>> {
  await onHealth('comfyui-local', false, 'Worker ComfyUI local non configuré');
  throw new EngineError('unavailable', 'Génération d’image en pause : aucun worker ComfyUI open source auto-hébergé n’est configuré. Aucun service payant ne sera appelé.');
}

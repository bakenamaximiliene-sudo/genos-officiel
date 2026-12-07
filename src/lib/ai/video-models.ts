/**
 * GENOS free/open-source video model catalogue.
 * These are downloadable model weights, not hosted APIs. They require a self-hosted GPU worker.
 * Only Apache-2.0 model family is enabled by default; verify each checkpoint and derivative license.
 */
export const VIDEO_MODELS = [
  { id: 'wan2.2-ti2v-5b', name: 'Wan 2.2 TI2V-5B · open source (Apache-2.0)', runtime: 'comfyui-local', enabled: true },
  { id: 'open-sora', name: 'Open-Sora · open source (Apache-2.0)', runtime: 'comfyui-local', enabled: false },
] as const;
export type VideoModelId = typeof VIDEO_MODELS[number]['id'];
export const DEFAULT_VIDEO_MODEL: VideoModelId = 'wan2.2-ti2v-5b';
export function videoRequest(model: string, prompt: string, duration: number, ratio: string) {
  const selected = VIDEO_MODELS.find((item) => item.id === model && item.enabled);
  if (!selected) throw new Error('Modèle vidéo open source non activé ou non installé sur le worker GENOS.');
  return { model: selected.id, prompt, duration, aspect_ratio: ratio, runtime: 'comfyui-local' as const };
}

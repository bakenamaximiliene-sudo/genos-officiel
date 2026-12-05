// Studio video: Alibaba Wan (via OpenRouter) is the primary scene generator; the other model is the fallback.
export const VIDEO_MODELS = [
  { id: 'alibaba/wan-3.0', name: 'Wan 3.0 · scènes vidéo' },
  { id: 'alibaba/wan-3.0-prime', name: 'Wan 3.0 Prime · qualité supérieure' },
  { id: 'google/gemini-omni-1.1-flash', name: 'OpenRouter · secours vidéo et son' },
] as const;
export type VideoModelId = typeof VIDEO_MODELS[number]['id'];
export const DEFAULT_VIDEO_MODEL: VideoModelId = 'alibaba/wan-3.0';
export function videoRequest(model: string, prompt: string, duration: number, ratio: string) {
  if (!VIDEO_MODELS.some(m => m.id === model)) throw new Error('IA vidéo inconnue.');
  return { model, prompt, duration, resolution: '720p', aspect_ratio: ratio, generate_audio: true };
}

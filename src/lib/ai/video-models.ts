// Studio video: cheapest OpenRouter options. Wan 3.0 at 480p is primary; Gemini Omni at 360p is the low-cost fallback.
export const VIDEO_MODELS = [
  { id: 'alibaba/wan-3.0', name: 'Wan 3.0 · économique (480p)' },
  { id: 'google/gemini-omni-1.1-flash', name: 'Gemini Omni · secours économique (360p)' },
] as const;
export type VideoModelId = typeof VIDEO_MODELS[number]['id'];
export const DEFAULT_VIDEO_MODEL: VideoModelId = 'alibaba/wan-3.0';
const RESOLUTION: Record<VideoModelId, string> = { 'alibaba/wan-3.0': '480p', 'google/gemini-omni-1.1-flash': '360p' };
export function videoRequest(model: string, prompt: string, duration: number, ratio: string) {
  const m = VIDEO_MODELS.find(v => v.id === model);
  if (!m) throw new Error('IA vidéo inconnue.');
  return { model, prompt, duration, resolution: RESOLUTION[m.id], aspect_ratio: ratio, generate_audio: true };
}

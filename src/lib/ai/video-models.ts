// The Studio offers providers, not a catalogue of competing vendors.
export const VIDEO_MODELS = [{ id: 'google/gemini-omni-1.1-flash', name: 'OpenRouter · vidéo et son' }] as const;
export function videoRequest(model: string, prompt: string, duration: number, ratio: string) {
  if (!VIDEO_MODELS.some(m => m.id === model)) throw new Error('IA vidéo inconnue.');
  return { model, prompt, duration, resolution: '720p', aspect_ratio: ratio, generate_audio: true };
}

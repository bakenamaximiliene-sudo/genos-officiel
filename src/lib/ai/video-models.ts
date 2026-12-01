export const VIDEO_MODELS = [
  { id: 'google/gemini-omni-1.1-flash', name: 'Gemini Omni 1.1 Flash' },
  { id: 'google/veo-3.1', name: 'Veo 3.1' },
  { id: 'google/veo-3.1-fast', name: 'Veo 3.1 Fast' },
  { id: 'google/veo-3.1-lite', name: 'Veo 3.1 Lite' },
] as const;
export function videoRequest(model: string, prompt: string, duration: number, ratio: string) {
 if (!VIDEO_MODELS.some(m => m.id === model)) throw new Error('IA vidéo inconnue.');
 if (model === 'google/gemini-omni-1.1-flash') return { input: prompt, response_format: { type: 'video' as const, resolution: '720p', duration: `${duration}s`, aspect_ratio: ratio } };
 return { instances: [{ prompt }] as [{ prompt: string }], parameters: { durationSeconds: duration, resolution: '720p', sampleCount: 1 as const, generateAudio: true, aspectRatio: ratio } };
}

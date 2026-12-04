import { z } from 'zod';
import { openRouterFetch } from './engine.server';
const jobSchema = z.object({ id: z.string(), status: z.enum(['pending', 'queued', 'processing', 'in_progress', 'completed', 'failed', 'cancelled', 'expired']), progress: z.number().optional(), unsigned_urls: z.array(z.string()).optional(), error: z.unknown().optional() });
export type VideoJob = z.infer<typeof jobSchema>;
export function normalizedVideoStatus(status: VideoJob['status']) {
  if (['pending','queued','processing'].includes(status)) return 'in_progress';
  if (['cancelled','expired'].includes(status)) return 'failed';
  return status;
}
export async function createVideo(request: object) { return jobSchema.parse(await (await openRouterFetch('/videos', request)).json()); }
export async function pollVideo(id: string) { return jobSchema.parse(await (await openRouterFetch(`/videos/${encodeURIComponent(id)}`)).json()); }
export async function downloadVideo(job: VideoJob) {
  const link = job.unsigned_urls?.[0];
  if (!link) throw new Error('Le fichier vidéo est indisponible.');
  const url = new URL(link);
  if (url.origin !== 'https://openrouter.ai' || !url.pathname.startsWith('/api/v1/videos/')) throw new Error('Lien vidéo non reconnu.');
  return (await openRouterFetch(url.pathname.replace('/api/v1', '') + url.search)).arrayBuffer();
}

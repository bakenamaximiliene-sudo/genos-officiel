import { z } from 'zod';

const jobSchema = z.object({ id: z.string(), status: z.enum(['pending', 'queued', 'processing', 'in_progress', 'completed', 'failed', 'cancelled', 'expired']), progress: z.number().optional(), unsigned_urls: z.array(z.string()).optional(), error: z.unknown().optional() });
export type VideoJob = z.infer<typeof jobSchema>;
export function normalizedVideoStatus(status: VideoJob['status']) {
  if (['pending','queued','processing'].includes(status)) return 'in_progress';
  if (['cancelled','expired'].includes(status)) return 'failed';
  return status;
}

/**
 * Paid hosted video APIs are deliberately disabled.
 * A self-hosted ComfyUI/Wan worker adapter must replace this guard before enabling video jobs.
 */
export async function createVideo(_request: object): Promise<VideoJob> {
  throw new Error('Génération vidéo suspendue : le worker GPU ComfyUI avec Wan 2.2 open source n’est pas encore connecté. Aucun service vidéo payant ne sera appelé.');
}
export async function pollVideo(_id: string): Promise<VideoJob> {
  throw new Error('Aucun worker vidéo auto-hébergé n’est configuré.');
}
export async function downloadVideo(_job: VideoJob): Promise<ArrayBuffer> {
  throw new Error('Aucun fichier vidéo généré par un worker local n’est disponible.');
}

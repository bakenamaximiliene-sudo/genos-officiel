export const GENERATION_STAGES = [
  { id: 'scenario', label: 'Scénario à partir de votre idée' },
  { id: 'characters', label: 'Personnages et photos fournies' },
  { id: 'scenes', label: 'Scènes et décors' },
  { id: 'sound', label: 'Voix, musique, paroles et effets sonores' },
  { id: 'assembly', label: 'Assemblage de la vidéo finale' },
] as const;
export const MUSIC_STYLES = ['Cinématique', 'Afrobeat', 'Pop', 'Rap', 'Rock', 'Jazz', 'Orchestral', 'Électronique', 'Traditionnel', 'Personnalisé'] as const;
export function nextEpisodePatch(episode: number, scenario: string) {
  if (!Number.isInteger(episode) || episode < 1 || episode > 999) throw new Error('Numéro d’épisode invalide.');
  if (!scenario.trim()) throw new Error('Ajoutez le scénario du nouvel épisode.');
  return { episode_number: episode, synopsis: scenario.trim(), pipeline_stage: 'idle', final_video_url: null, montage_order: [] as string[] };
}
export function orderedSceneIds(scenes: { id: string; episode: number; video_url: string | null }[], episode: number, order: string[]) {
  const available = scenes.filter(s => s.episode === episode && s.video_url).map(s => s.id);
  return [...new Set([...order.filter(id => available.includes(id)), ...available])];
}

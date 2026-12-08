-- Ensure the December 2026 duel is configured as exactly two anime.
-- Preserve ballots: only refresh an existing event before the first vote.
INSERT INTO public.anime_vote_events (
  month_key, title,
  left_name, left_image_url, left_tagline,
  right_name, right_image_url, right_tagline,
  starts_at, ends_at, results_at
)
VALUES (
  DATE '2026-12-01',
  'Duel Anime de décembre 2026',
  'Naruto', NULL, 'Le duel anime de décembre',
  'One Piece', NULL, 'Le duel anime de décembre',
  TIMESTAMPTZ '2026-12-01 00:00:00+00',
  TIMESTAMPTZ '2026-12-19 23:59:59+00',
  TIMESTAMPTZ '2026-12-20 00:00:00+00'
)
ON CONFLICT (month_key) DO UPDATE SET
  title = EXCLUDED.title,
  left_name = EXCLUDED.left_name,
  left_image_url = EXCLUDED.left_image_url,
  left_tagline = EXCLUDED.left_tagline,
  right_name = EXCLUDED.right_name,
  right_image_url = EXCLUDED.right_image_url,
  right_tagline = EXCLUDED.right_tagline,
  starts_at = EXCLUDED.starts_at,
  ends_at = EXCLUDED.ends_at,
  results_at = EXCLUDED.results_at
WHERE NOT EXISTS (
  SELECT 1 FROM public.anime_vote_ballots b
  WHERE b.event_id = public.anime_vote_events.id
);

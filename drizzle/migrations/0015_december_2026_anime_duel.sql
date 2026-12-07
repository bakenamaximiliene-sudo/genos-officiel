-- December 2026 monthly anime duel.
-- Anime metadata and poster images are hydrated from Jikan REST API v4 by the client.
INSERT INTO public.anime_vote_events (
  month_key, title,
  left_name, left_image_url, left_tagline,
  right_name, right_image_url, right_tagline,
  starts_at, ends_at, results_at
)
VALUES (
  DATE '2026-12-01',
  'Duel Anime de décembre 2026',
  'Naruto', NULL, NULL,
  'One Piece', NULL, NULL,
  TIMESTAMPTZ '2026-12-01 00:00:00+00',
  TIMESTAMPTZ '2026-12-19 23:59:59+00',
  TIMESTAMPTZ '2026-12-20 00:00:00+00'
)
ON CONFLICT (month_key) DO NOTHING;

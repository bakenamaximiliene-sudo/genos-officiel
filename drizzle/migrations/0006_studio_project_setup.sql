ALTER TABLE public.projects
 ADD COLUMN IF NOT EXISTS style text,
 ADD COLUMN IF NOT EXISTS genres text[] NOT NULL DEFAULT '{}',
 ADD COLUMN IF NOT EXISTS publication_title text,
 ADD COLUMN IF NOT EXISTS intro_lyrics text NOT NULL DEFAULT '',
 ADD COLUMN IF NOT EXISTS outro_lyrics text NOT NULL DEFAULT '',
 ADD COLUMN IF NOT EXISTS intro_audio_url text,
 ADD COLUMN IF NOT EXISTS outro_audio_url text,
 ADD COLUMN IF NOT EXISTS target_duration integer NOT NULL DEFAULT 60,
 ADD COLUMN IF NOT EXISTS episode_number integer NOT NULL DEFAULT 1,
 ADD COLUMN IF NOT EXISTS montage_order uuid[] NOT NULL DEFAULT '{}';
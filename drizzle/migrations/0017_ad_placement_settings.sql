-- Central configuration for third-party advertising placements.
CREATE TABLE IF NOT EXISTS public.ad_placement_settings (
  placement_key text PRIMARY KEY CHECK (placement_key IN ('home','feed','shorts','moviebox','video')),
  network text NOT NULL DEFAULT 'off' CHECK (network IN ('off','aads','monetag')),
  enabled boolean NOT NULL DEFAULT false,
  aads_unit_id text NOT NULL DEFAULT '2464558',
  monetag_zone_id text NOT NULL DEFAULT '',
  monetag_script_url text NOT NULL DEFAULT '',
  frequency integer NOT NULL DEFAULT 6 CHECK (frequency BETWEEN 1 AND 100),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.ad_placement_settings ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.ad_placement_settings TO anon, authenticated;
GRANT ALL ON public.ad_placement_settings TO service_role;
CREATE POLICY "Public can read active ad placement configuration"
  ON public.ad_placement_settings FOR SELECT TO anon, authenticated USING (true);
INSERT INTO public.ad_placement_settings
  (placement_key, network, enabled, aads_unit_id, frequency)
VALUES
  ('home','aads',true,'2464558',6),
  ('feed','aads',true,'2464558',6),
  ('shorts','aads',true,'2464558',6),
  ('moviebox','aads',true,'2464558',6),
  ('video','off',false,'2464558',6)
ON CONFLICT (placement_key) DO NOTHING;

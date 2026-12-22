-- Enable automatic expiry for creator-deleted Studio publications.
CREATE EXTENSION IF NOT EXISTS pg_cron WITH SCHEMA pg_catalog;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM cron.job
    WHERE jobname = 'genos-expire-deleted-studio-publications'
  ) THEN
    PERFORM cron.schedule(
      'genos-expire-deleted-studio-publications',
      '*/10 * * * *',
      $job$
        UPDATE public.published_contents
        SET status = 'expired'
        WHERE expires_at IS NOT NULL
          AND expires_at <= now()
          AND status = 'published';
      $job$
    );
  END IF;
END $$;

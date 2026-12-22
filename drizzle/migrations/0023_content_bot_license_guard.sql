do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'genos_content_bot_commons_license_guard') then
    alter table public.genos_content_bot_items
      add constraint genos_content_bot_commons_license_guard
      check (
        source <> 'wikimedia_commons'
        or (
          license_name !~* 'cc by-nc|cc by-nd|non.?commercial|no.?derivatives'
          and license_name ~* '^(cc by(-sa)?|cc0|.*public domain)'
        )
      );
  end if;
  if not exists (select 1 from pg_constraint where conname = 'genos_content_bot_ifn_rights_evidence_guard') then
    alter table public.genos_content_bot_items
      add constraint genos_content_bot_ifn_rights_evidence_guard
      check (source <> 'indie_film_network' or length(trim(coalesce(rights_evidence, ''))) >= 8);
  end if;
end $$;

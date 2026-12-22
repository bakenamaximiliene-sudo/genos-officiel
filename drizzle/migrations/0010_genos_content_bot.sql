create extension if not exists pg_net with schema extensions;

alter table public.published_contents
  add column if not exists catalog_box text not null default 'movie_box',
  add column if not exists tvmaze_show_id bigint,
  add column if not exists external_source text,
  add column if not exists external_source_id text;

alter table public.episodes
  add column if not exists season_number integer,
  add column if not exists tvmaze_episode_id bigint,
  add column if not exists external_source text,
  add column if not exists external_source_id text,
  add column if not exists source_url text,
  add column if not exists license_name text,
  add column if not exists license_url text,
  add column if not exists attribution text;

create index if not exists published_contents_catalog_box_idx on public.published_contents(catalog_box, published_at desc);
create unique index if not exists published_contents_tvmaze_show_box_uidx
  on public.published_contents(catalog_box, tvmaze_show_id) where tvmaze_show_id is not null;
create unique index if not exists episodes_external_source_uidx
  on public.episodes(external_source, external_source_id)
  where external_source is not null and external_source_id is not null;

create table if not exists public.genos_content_bot_settings (
  id boolean primary key default true check (id),
  enabled boolean not null default true,
  weekly_target integer not null default 100 check (weekly_target between 1 and 500),
  daily_publish_limit integer not null default 15 check (daily_publish_limit between 1 and 50),
  cron_secret_hash text,
  last_run_at timestamptz,
  last_run_status text,
  last_run_message text,
  updated_at timestamptz not null default now()
);
insert into public.genos_content_bot_settings(id) values (true) on conflict (id) do nothing;

create table if not exists public.genos_content_bot_items (
  id uuid primary key default gen_random_uuid(),
  source text not null check (source in ('wikimedia_commons','indie_film_network')),
  external_id text not null,
  title text not null,
  synopsis text not null default '',
  media_url text not null,
  poster_url text,
  source_url text not null,
  license_name text not null,
  license_url text,
  attribution text not null default '',
  rights_evidence text,
  rights_confirmed boolean not null default false,
  commercial_use boolean not null default false,
  derivative_allowed boolean not null default false,
  target_box text not null default 'movie_box' check (target_box in ('movie_box','box_officiel')),
  genre text,
  duration_seconds integer,
  tvmaze_show_id bigint,
  tvmaze_episode_id bigint,
  season_number integer,
  episode_number integer,
  status text not null default 'pending' check (status in ('pending','approved','published','rejected')),
  published_content_id integer references public.published_contents(id) on delete set null,
  review_note text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  published_at timestamptz,
  unique(source, external_id),
  check (media_url ~ '^https?://'),
  check (source_url ~ '^https?://')
);

create index if not exists genos_content_bot_items_status_idx on public.genos_content_bot_items(status, created_at desc);
create index if not exists genos_content_bot_items_tvmaze_idx on public.genos_content_bot_items(tvmaze_show_id, season_number, episode_number);

alter table public.genos_content_bot_settings enable row level security;
alter table public.genos_content_bot_items enable row level security;

drop policy if exists "GENOS admins manage content bot settings" on public.genos_content_bot_settings;
create policy "GENOS admins manage content bot settings" on public.genos_content_bot_settings
  for all to authenticated
  using (exists (select 1 from public.user_roles r where r.user_id = auth.uid() and r.role = 'admin'))
  with check (exists (select 1 from public.user_roles r where r.user_id = auth.uid() and r.role = 'admin'));

drop policy if exists "GENOS admins manage content bot items" on public.genos_content_bot_items;
create policy "GENOS admins manage content bot items" on public.genos_content_bot_items
  for all to authenticated
  using (exists (select 1 from public.user_roles r where r.user_id = auth.uid() and r.role = 'admin'))
  with check (exists (select 1 from public.user_roles r where r.user_id = auth.uid() and r.role = 'admin'));

create or replace function public.publish_genos_bot_item(_item_id uuid)
returns integer language plpgsql security definer set search_path = public as $$
declare
  v_item public.genos_content_bot_items%rowtype;
  v_content_id integer;
  v_creator_id integer;
  v_title text;
  v_type text;
begin
  select * into v_item from public.genos_content_bot_items where id = _item_id for update;
  if not found then raise exception 'Contenu robot introuvable'; end if;
  if v_item.status = 'published' and v_item.published_content_id is not null then return v_item.published_content_id; end if;
  if v_item.status <> 'approved' or not v_item.rights_confirmed or not v_item.commercial_use then
    raise exception 'Droits commerciaux non confirmés ou contenu non approuvé';
  end if;
  if v_item.source = 'wikimedia_commons'
     and not (v_item.license_name ilike 'CC BY%' or v_item.license_name ilike 'CC0%' or v_item.license_name ilike '%public domain%')
  then raise exception 'Licence Commons non autorisée pour publication automatique'; end if;

  select id into v_creator_id from public.profiles where is_official = true and status = 'active' order by id limit 1;
  if v_creator_id is null then raise exception 'Profil GENOS Official introuvable'; end if;

  if v_item.tvmaze_show_id is not null and v_item.season_number is not null and v_item.episode_number is not null then
    select id into v_content_id from public.published_contents
      where catalog_box = v_item.target_box and tvmaze_show_id = v_item.tvmaze_show_id limit 1;
    if v_content_id is null then
      v_title := coalesce(nullif(v_item.metadata->>'show_title',''), v_item.title);
      v_type := case when v_item.target_box = 'box_officiel' then 'documentary_series' else 'series' end;
      insert into public.published_contents(
        creator_profile_id,slug,title,synopsis,content_type,status,rights_confirmed,poster_path,image_url,
        genre,body,catalog_box,tvmaze_show_id,external_source,external_source_id,published_at
      ) values (
        v_creator_id,'genos-bot-show-'||v_item.tvmaze_show_id::text||'-'||v_item.target_box,
        v_title,coalesce(v_item.metadata->>'show_synopsis',v_item.synopsis),v_type,'published',true,
        v_item.poster_url,v_item.poster_url,v_item.genre,
        'Informations de série issues de TVmaze ; chaque vidéo est publiée avec ses propres droits et crédits.',
        v_item.target_box,v_item.tvmaze_show_id,v_item.source,v_item.external_id,now()
      ) returning id into v_content_id;
    end if;
    insert into public.episodes(
      content_id,number,title,playback_url,duration_seconds,season_number,tvmaze_episode_id,
      external_source,external_source_id,source_url,license_name,license_url,attribution
    ) values (
      v_content_id,v_item.episode_number,v_item.title,v_item.media_url,v_item.duration_seconds,
      v_item.season_number,v_item.tvmaze_episode_id,v_item.source,v_item.external_id,
      v_item.source_url,v_item.license_name,v_item.license_url,v_item.attribution
    ) on conflict (external_source,external_source_id)
      where external_source is not null and external_source_id is not null do nothing;
  else
    v_type := case when v_item.target_box = 'box_officiel' then 'documentary' else 'movie' end;
    insert into public.published_contents(
      creator_profile_id,slug,title,synopsis,content_type,status,rights_confirmed,poster_path,playback_url,
      image_url,genre,body,duration_seconds,catalog_box,external_source,external_source_id,published_at
    ) values (
      v_creator_id,'genos-bot-'||replace(v_item.id::text,'-',''),v_item.title,v_item.synopsis,v_type,
      'published',true,v_item.poster_url,v_item.media_url,v_item.poster_url,v_item.genre,
      concat_ws(E'\n\n',v_item.attribution,'Source: '||v_item.source_url,'Licence: '||v_item.license_name||coalesce(' — '||v_item.license_url,'')),
      v_item.duration_seconds,v_item.target_box,v_item.source,v_item.external_id,now()
    ) on conflict (slug) do update set published_at = coalesce(public.published_contents.published_at,now())
      returning id into v_content_id;
  end if;

  update public.genos_content_bot_items set status='published',published_content_id=v_content_id,published_at=now(),updated_at=now()
    where id=_item_id;
  return v_content_id;
end;
$$;
revoke all on function public.publish_genos_bot_item(uuid) from public,anon,authenticated;
grant execute on function public.publish_genos_bot_item(uuid) to service_role;

alter table public.ad_campaigns
  add column if not exists content_id integer references public.published_contents(id) on delete set null;
create index if not exists ad_campaigns_content_id_idx on public.ad_campaigns(content_id);
create table if not exists public.ad_campaign_impressions (
  id bigint generated always as identity primary key,
  campaign_id uuid not null references public.ad_campaigns(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  impression_day date not null default current_date,
  created_at timestamptz not null default now(),
  unique (campaign_id, user_id, impression_day)
);
alter table public.ad_campaign_impressions enable row level security;
revoke all on public.ad_campaign_impressions from anon, authenticated;
grant all on public.ad_campaign_impressions to service_role;
create or replace function public.match_genos_ad_campaigns(p_limit integer default 2)
returns table(
  id uuid, name text, creative_description text, destination_url text, call_to_action text,
  content_id integer, content_title text, content_synopsis text, content_type text,
  poster_path text, image_url text, playback_url text
)
language sql stable security definer set search_path = public
as $$
  select c.id, c.name::text, c.creative_description, c.destination_url, c.call_to_action,
    pc.id, pc.title::text, pc.synopsis, pc.content_type::text, pc.poster_path, pc.image_url, pc.playback_url
  from public.ad_campaigns c
  left join public.profile_ad_demographics d on d.user_id = auth.uid()
  left join public.published_contents pc on pc.id = c.content_id
  where c.status = 'active'
    and c.impressions_count < c.estimated_impressions
    and (c.target_age_min is null or d.age >= c.target_age_min)
    and (c.target_age_max is null or d.age <= c.target_age_max)
    and (cardinality(c.target_countries) = 0 or exists (
      select 1 from unnest(c.target_countries) country_name
      where lower(btrim(country_name)) = lower(btrim(d.country))
    ))
    and (c.target_gender is null or c.target_gender = 'all' or d.gender = c.target_gender)
    and (c.content_id is null or (
      pc.status = 'published' and pc.rights_confirmed = true and pc.project_id is not null
    ))
  order by c.created_at asc
  limit least(greatest(coalesce(p_limit, 2), 1), 10);
$$;
revoke all on function public.match_genos_ad_campaigns(integer) from public;
grant execute on function public.match_genos_ad_campaigns(integer) to anon, authenticated;
create or replace function public.record_genos_ad_impression(p_campaign_id uuid)
returns boolean language plpgsql security definer set search_path = public
as $$
declare inserted_count integer;
begin
  if auth.uid() is null then return false; end if;
  insert into public.ad_campaign_impressions(campaign_id, user_id)
  select c.id, auth.uid()
  from public.ad_campaigns c
  where c.id = p_campaign_id and c.status = 'active'
    and c.impressions_count < c.estimated_impressions
  on conflict (campaign_id, user_id, impression_day) do nothing;
  get diagnostics inserted_count = row_count;
  if inserted_count > 0 then
    update public.ad_campaigns
      set impressions_count = impressions_count + 1, updated_at = now()
      where id = p_campaign_id and status = 'active';
  end if;
  return inserted_count > 0;
end;
$$;
revoke all on function public.record_genos_ad_impression(uuid) from public;
grant execute on function public.record_genos_ad_impression(uuid) to authenticated;
create or replace function public.record_genos_ad_click(p_campaign_id uuid)
returns boolean language plpgsql security definer set search_path = public
as $$
begin
  if auth.uid() is null then return false; end if;
  update public.ad_campaigns
    set clicks_count = clicks_count + 1, updated_at = now()
    where id = p_campaign_id and status = 'active';
  return found;
end;
$$;
revoke all on function public.record_genos_ad_click(uuid) from public;
grant execute on function public.record_genos_ad_click(uuid) to authenticated;

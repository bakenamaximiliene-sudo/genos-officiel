-- GENOS authentication bootstrap, private media storage, and client-side privilege hardening.
alter table public.profiles alter column status set default 'active';
alter table public.profiles alter column is_official set default false;
alter table public.profiles alter column is_verified set default false;
alter table public.published_contents alter column status set default 'draft';
alter table public.published_contents alter column views_count set default 0;
alter table public.published_contents alter column rights_confirmed set default false;

create or replace function public.genos_handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  base_username text;
begin
  base_username := regexp_replace(lower(split_part(coalesce(new.email, 'genos_user'), '@', 1)), '[^a-z0-9_]+', '_', 'g');
  if base_username = '' then base_username := 'genos_user'; end if;
  insert into public.profiles (user_id, username, display_name, status, is_official, is_verified)
  values (
    new.id,
    left(base_username, 24) || '_' || substr(replace(new.id::text, '-', ''), 1, 6),
    coalesce(new.raw_user_meta_data->>'display_name', new.raw_user_meta_data->>'full_name', split_part(coalesce(new.email, 'GENOS User'), '@', 1)),
    'active',
    false,
    false
  )
  on conflict (user_id) do nothing;
  return new;
end;
$$;

drop trigger if exists genos_on_auth_user_created on auth.users;
create trigger genos_on_auth_user_created
after insert on auth.users
for each row execute procedure public.genos_handle_new_user();

-- Restrict profile fields that users may change. Verification and official status remain server/admin controlled.
revoke insert, update, delete on public.profiles from authenticated;
grant insert (user_id, username, display_name, bio, avatar_url, banner_url) on public.profiles to authenticated;
grant update (username, display_name, bio, avatar_url, banner_url, updated_at, previous_username) on public.profiles to authenticated;

-- Keep view counters and moderation fields server-controlled.
revoke insert, update, delete on public.published_contents from authenticated;
grant insert (creator_profile_id, content_type, title, synopsis, body, genre, duration_seconds, image_url, playback_url, poster_path, project_id, published_at, rights_confirmed, season_number, slug, status) on public.published_contents to authenticated;
grant update (content_type, title, synopsis, body, genre, duration_seconds, image_url, playback_url, poster_path, project_id, published_at, rights_confirmed, season_number, slug, status) on public.published_contents to authenticated;

-- A user may mark only their own notification as read.
revoke update on public.notifications from authenticated;
grant update (read_at) on public.notifications to authenticated;

-- Payment, quota, and boost state must be changed by trusted server-side code only.
drop policy if exists genos_payment_orders_insert_self on public.genos_payment_orders;
drop policy if exists genos_payment_orders_update_self on public.genos_payment_orders;
drop policy if exists genos_payment_orders_delete_self on public.genos_payment_orders;
drop policy if exists anime_vote_payment_orders_insert_self on public.anime_vote_payment_orders;
drop policy if exists anime_vote_payment_orders_update_self on public.anime_vote_payment_orders;
drop policy if exists anime_vote_payment_orders_delete_self on public.anime_vote_payment_orders;
drop policy if exists movie_box_boosts_insert_self on public.movie_box_boosts;
drop policy if exists movie_box_boosts_update_self on public.movie_box_boosts;
drop policy if exists movie_box_boosts_delete_self on public.movie_box_boosts;
drop policy if exists ad_campaigns_insert_self on public.ad_campaigns;
drop policy if exists ad_campaigns_update_self on public.ad_campaigns;
drop policy if exists ad_campaigns_delete_self on public.ad_campaigns;
drop policy if exists ai_quotas_insert_self on public.ai_quotas;
drop policy if exists ai_quotas_update_self on public.ai_quotas;
drop policy if exists ai_quotas_delete_self on public.ai_quotas;
drop policy if exists recommendation_events_update_self on public.recommendation_events;
drop policy if exists recommendation_events_delete_self on public.recommendation_events;
drop policy if exists reports_update_self on public.reports;
drop policy if exists reports_delete_self on public.reports;
drop policy if exists monthly_anime_vote_ballots_update_self on public.monthly_anime_vote_ballots;
drop policy if exists monthly_anime_vote_ballots_delete_self on public.monthly_anime_vote_ballots;

-- Clubs can be created by their owner; activation and payment status are server-controlled.
drop policy if exists creator_clubs_update_owner on public.creator_clubs;
drop policy if exists creator_clubs_delete_owner on public.creator_clubs;

-- Private media bucket. Authenticated users may read media; writes/deletes are limited to their own first path segment.
insert into storage.buckets (id, name, public, file_size_limit)
values ('media', 'media', false, 52428800)
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit;

drop policy if exists genos_media_read_authenticated on storage.objects;
create policy genos_media_read_authenticated on storage.objects
for select to authenticated using (bucket_id = 'media');

drop policy if exists genos_media_insert_own on storage.objects;
create policy genos_media_insert_own on storage.objects
for insert to authenticated with check (bucket_id = 'media' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists genos_media_update_own on storage.objects;
create policy genos_media_update_own on storage.objects
for update to authenticated using (bucket_id = 'media' and (storage.foldername(name))[1] = auth.uid()::text)
with check (bucket_id = 'media' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists genos_media_delete_own on storage.objects;
create policy genos_media_delete_own on storage.objects
for delete to authenticated using (bucket_id = 'media' and (storage.foldername(name))[1] = auth.uid()::text);

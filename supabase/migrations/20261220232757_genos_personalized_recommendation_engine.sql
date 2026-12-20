create table if not exists public.recommendation_events (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  content_id integer not null references public.published_contents(id) on delete cascade,
  surface text not null check (surface in ('home','shorts','moviebox_drama')),
  event_type text not null check (event_type in ('impression','watch_start','watch_progress','watch_complete','replay','skip','like','comment','share','favorite','follow_creator','hide','not_interested')),
  watch_seconds numeric(10,2) not null default 0 check (watch_seconds >= 0),
  completion_ratio numeric(5,4) not null default 0 check (completion_ratio between 0 and 1),
  created_at timestamptz not null default now()
);
create index if not exists recommendation_events_user_time_idx on public.recommendation_events (user_id, created_at desc);
create index if not exists recommendation_events_user_content_idx on public.recommendation_events (user_id, content_id, created_at desc);
create index if not exists recommendation_events_content_type_idx on public.recommendation_events (content_id, event_type, created_at desc);
alter table public.recommendation_events enable row level security;
drop policy if exists "Users read own recommendation events" on public.recommendation_events;
create policy "Users read own recommendation events" on public.recommendation_events for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists "Users insert own recommendation events" on public.recommendation_events;
create policy "Users insert own recommendation events" on public.recommendation_events for insert to authenticated with check ((select auth.uid()) = user_id);
grant select on public.recommendation_events to anon, authenticated;
grant insert on public.recommendation_events to authenticated;
grant usage, select on sequence public.recommendation_events_id_seq to authenticated;

create or replace function public.record_recommendation_event(
  p_content_id integer, p_surface text, p_event_type text,
  p_watch_seconds numeric default 0, p_completion_ratio numeric default 0
)
returns void language plpgsql security invoker set search_path = public
as $$
declare v_user_id uuid := auth.uid();
begin
  if v_user_id is null then return; end if;
  if p_surface not in ('home','shorts','moviebox_drama') then raise exception 'Invalid recommendation surface'; end if;
  if p_event_type not in ('impression','watch_start','watch_progress','watch_complete','replay','skip','like','comment','share','favorite','follow_creator','hide','not_interested') then raise exception 'Invalid recommendation event'; end if;
  if not exists (select 1 from public.published_contents c where c.id=p_content_id and c.status='published' and c.rights_confirmed=true) then return; end if;
  insert into public.recommendation_events(user_id,content_id,surface,event_type,watch_seconds,completion_ratio)
  values(v_user_id,p_content_id,p_surface,p_event_type,greatest(coalesce(p_watch_seconds,0),0),greatest(0,least(coalesce(p_completion_ratio,0),1)));
end;
$$;
grant execute on function public.record_recommendation_event(integer,text,text,numeric,numeric) to authenticated;

create or replace function public.get_personalized_contents(
  p_surface text default 'home', p_type text default null, p_limit integer default 20, p_offset integer default 0
)
returns jsonb language sql stable security invoker set search_path = public
as $function$
with viewer as (select auth.uid() as user_id, public.my_profile_id() as profile_id),
recent_events as (
  select e.content_id,e.event_type,e.watch_seconds,e.completion_ratio,c.content_type,c.genre,c.creator_profile_id,
    case e.event_type when 'watch_complete' then 7 when 'replay' then 8 when 'share' then 7
      when 'favorite' then 6 when 'follow_creator' then 6 when 'like' then 4 when 'comment' then 4
      when 'watch_progress' then 2+least(e.completion_ratio,1)*3 when 'watch_start' then 1
      when 'impression' then 0.1 when 'skip' then -3 when 'hide' then -8 when 'not_interested' then -12 else 0 end as weight
  from public.recommendation_events e
  join public.published_contents c on c.id=e.content_id
  join viewer v on v.user_id=e.user_id
  where e.created_at>now()-interval '90 days'
),
type_affinity as (select content_type,sum(weight) score from recent_events group by content_type),
genre_affinity as (select lower(genre) genre_key,sum(weight) score from recent_events where nullif(trim(genre),'') is not null group by lower(genre)),
creator_affinity as (select creator_profile_id,sum(weight) score from recent_events group by creator_profile_id),
candidates as (
  select c.id,c.slug,c.title,c.synopsis,c.content_type as "contentType",c.genre,
    c.poster_path as "posterUrl",c.image_url as "imageUrl",c.playback_url as "playbackUrl",c.body,
    c.published_at as "publishedAt",p.id as "creatorId",p.username as "creatorUsername",
    p.display_name as "creatorName",p.avatar_url as "creatorAvatar",p.is_verified as "creatorVerified",
    (select count(*) from public.likes l where l.content_id=c.id) as "likesCount",
    (select count(*) from public.comments m where m.content_id=c.id) as "commentsCount",
    (select count(*) from public.watch_history w where w.content_id=c.id) as "viewsCount",
    (select count(*) from public.episodes ep where ep.content_id=c.id) as "episodesCount",
    exists(select 1 from public.likes l,viewer v where l.content_id=c.id and l.profile_id=v.profile_id) as "likedByMe",
    (18*exp(-greatest(0,extract(epoch from (now()-coalesce(c.published_at,c.created_at)))/86400)/18)
     +8*ln(1+(select count(*) from public.watch_history w where w.content_id=c.id))
     +5*ln(1+(select count(*) from public.likes l where l.content_id=c.id))
     +2*ln(1+(select count(*) from public.comments m where m.content_id=c.id))
     +coalesce((select least(18,greatest(-12,ta.score)) from type_affinity ta where ta.content_type=c.content_type),0)
     +coalesce((select least(12,greatest(-10,ga.score)) from genre_affinity ga where ga.genre_key=lower(c.genre)),0)
     +coalesce((select least(14,greatest(-12,ca.score)) from creator_affinity ca where ca.creator_profile_id=c.creator_profile_id),0)
     +case when exists(select 1 from public.follows f,viewer v where f.follower_profile_id=v.profile_id and f.followed_profile_id=c.creator_profile_id) then 9 else 0 end
     +case when not exists(select 1 from recent_events re where re.content_id=c.id) then 5 else 0 end
     +case when c.created_at>now()-interval '7 days' then 4 else 0 end
     +(abs(hashtext(c.id::text||coalesce((select user_id::text from viewer),'guest')||current_date::text))%1000)::numeric/1000
    ) as recommendation_score
  from public.published_contents c
  join public.profiles p on p.id=c.creator_profile_id and p.status='active'
  cross join viewer v
  where c.status='published' and c.rights_confirmed=true
    and (p_type is null or c.content_type=p_type)
    and ((p_surface='home' and c.content_type<>'short')
      or (p_surface='shorts' and c.content_type='short')
      or (p_surface='moviebox_drama' and c.content_type='drama' and c.project_id is not null))
    and p_surface in ('home','shorts','moviebox_drama')
    and (v.profile_id is null or not public.is_blocked_between(v.profile_id,p.id))
    and not exists(select 1 from public.recommendation_events bad
      where bad.user_id=v.user_id and bad.content_id=c.id and bad.event_type in ('hide','not_interested')
        and bad.created_at>now()-interval '30 days')
),
ranked as (
  select candidates.*,row_number() over(partition by "creatorId" order by recommendation_score desc) creator_rank from candidates
),
diversified as (select ranked.*,recommendation_score-greatest(creator_rank-1,0)*5 final_score from ranked)
select coalesce(jsonb_agg(to_jsonb(d)-'recommendation_score'-'creator_rank'-'final_score' order by final_score desc,"publishedAt" desc),'[]'::jsonb)
from (select * from diversified order by final_score desc,"publishedAt" desc
  limit least(greatest(coalesce(p_limit,20),1),50) offset greatest(coalesce(p_offset,0),0)) d;
$function$;
grant execute on function public.get_personalized_contents(text,text,integer,integer) to anon,authenticated;

-- GENOS Pro creator monetization.
-- Aggregates stay inside a private SECURITY DEFINER function; clients receive only their own summary.
create table if not exists public.creator_monetization_accounts (
  user_id uuid primary key references auth.users(id) on delete cascade,
  status text not null default 'not_applied' check (status in ('not_applied','pending_review','active','suspended')),
  applied_at timestamptz, activated_at timestamptz, suspended_at timestamptz, review_reason text,
  followers_snapshot integer not null default 0, qualified_views_snapshot bigint not null default 0,
  engaged_users_snapshot integer not null default 0, engagement_rate_snapshot numeric(7,4) not null default 0,
  recent_followers_ratio_snapshot numeric(7,4) not null default 0, updated_at timestamptz not null default now()
);
alter table public.creator_monetization_accounts enable row level security;
drop policy if exists "Creator reads own monetization account" on public.creator_monetization_accounts;
create policy "Creator reads own monetization account" on public.creator_monetization_accounts
  for select to authenticated using ((select auth.uid()) = user_id);
grant select on public.creator_monetization_accounts to authenticated;

create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

create or replace function private.get_creator_monetization_status()
returns jsonb language plpgsql stable security definer set search_path=public,pg_temp as $$
declare
  v_user uuid:=auth.uid(); v_profile_id integer; v_created_at timestamptz;
  v_followers integer:=0; v_views bigint:=0; v_engaged integer:=0; v_recent integer:=0;
  v_rate numeric(7,4):=0; v_recent_rate numeric(7,4):=0; v_premium boolean:=false;
  v_account record; v_reasons text[]:=array[]::text[];
begin
  if v_user is null then raise exception 'Authentication required'; end if;
  select id,created_at into v_profile_id,v_created_at from public.profiles where user_id=v_user and status='active';
  if v_profile_id is null then return jsonb_build_object('eligible',false,'reasons',jsonb_build_array('Complétez votre profil GENOS.'),'followers',0,'qualifiedViews',0,'engagedUsers',0,'engagementRate',0,'premiumActive',false,'status','not_applied'); end if;
  select count(*) into v_followers from public.follows f join public.profiles p on p.id=f.follower_profile_id
    where f.followed_profile_id=v_profile_id and p.status='active' and f.follower_profile_id<>v_profile_id;
  select count(distinct (w.user_id::text||':'||w.content_id::text)) into v_views from public.watch_history w
    join public.published_contents c on c.id=w.content_id where c.creator_profile_id=v_profile_id and c.status='published' and w.user_id<>v_user and w.position_seconds>=3;
  select count(distinct x.user_id) into v_engaged from (
    select p.user_id from public.likes l join public.profiles p on p.id=l.profile_id join public.published_contents c on c.id=l.content_id
      where c.creator_profile_id=v_profile_id and l.created_at>now()-interval '30 days' and p.user_id<>v_user
    union
    select p.user_id from public.comments m join public.profiles p on p.id=m.profile_id join public.published_contents c on c.id=m.content_id
      where c.creator_profile_id=v_profile_id and m.created_at>now()-interval '30 days' and p.user_id<>v_user
    union
    select w.user_id from public.watch_history w join public.published_contents c on c.id=w.content_id
      where c.creator_profile_id=v_profile_id and w.updated_at>now()-interval '30 days' and w.user_id<>v_user
    union
    select e.user_id from public.recommendation_events e join public.published_contents c on c.id=e.content_id
      where c.creator_profile_id=v_profile_id and e.created_at>now()-interval '30 days'
      and e.event_type in ('share','favorite','comment','like','watch_complete','replay') and e.user_id<>v_user
  ) x;
  select count(*) into v_recent from public.follows f join public.profiles p on p.id=f.follower_profile_id
    where f.followed_profile_id=v_profile_id and p.status='active' and p.created_at>now()-interval '7 days';
  v_rate:=case when v_followers>0 then round(v_engaged::numeric/v_followers*100,2) else 0 end;
  v_recent_rate:=case when v_followers>0 then round(v_recent::numeric/v_followers*100,2) else 0 end;
  select exists(select 1 from public.genos_user_entitlements e where e.user_id=v_user
    and e.entitlement_key in ('premium_weekly','premium_monthly') and e.starts_at<=now() and e.ends_at>now()) into v_premium;
  if v_followers<5000 then v_reasons:=array_append(v_reasons,'Atteindre 5 000 abonnés authentiques.'); end if;
  if v_created_at>now()-interval '2 months' then v_reasons:=array_append(v_reasons,'Le compte doit avoir au moins 2 mois.'); end if;
  if not v_premium then v_reasons:=array_append(v_reasons,'Un Premium hebdomadaire ou mensuel doit être actif.'); end if;
  if v_views<15000 then v_reasons:=array_append(v_reasons,'Atteindre 15 000 vues cumulées admissibles.'); end if;
  if v_engaged<100 or v_rate<3 then v_reasons:=array_append(v_reasons,'Atteindre 100 personnes engagées et 3 % des abonnés actifs sur 30 jours.'); end if;
  if v_recent_rate>20 then v_reasons:=array_append(v_reasons,'Vérification manuelle nécessaire : forte proportion de comptes très récents.'); end if;
  select status,applied_at,activated_at,review_reason into v_account from public.creator_monetization_accounts where user_id=v_user;
  return jsonb_build_object('eligible',cardinality(v_reasons)=0,'reasons',to_jsonb(v_reasons),'followers',v_followers,
    'qualifiedViews',v_views,'engagedUsers',v_engaged,'engagementRate',v_rate,'recentFollowersRatio',v_recent_rate,
    'premiumActive',v_premium,'accountAgeMet',v_created_at<=now()-interval '2 months',
    'status',coalesce(v_account.status,'not_applied'),'appliedAt',v_account.applied_at,'activatedAt',v_account.activated_at,'reviewReason',v_account.review_reason);
end; $$;
revoke all on function private.get_creator_monetization_status() from public,anon;
grant execute on function private.get_creator_monetization_status() to authenticated;
create or replace function public.get_creator_monetization_status()
returns jsonb language sql stable security invoker set search_path=public,pg_temp
as $$ select private.get_creator_monetization_status(); $$;
revoke all on function public.get_creator_monetization_status() from public, anon;
grant execute on function public.get_creator_monetization_status() to authenticated;

create or replace function private.activate_genos_pro()
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare v_user uuid:=auth.uid(); v_status jsonb; v_recent numeric; v_reasons jsonb;
begin
  if v_user is null then raise exception 'Authentication required'; end if;
  v_status:=private.get_creator_monetization_status(); v_reasons:=coalesce(v_status->'reasons','[]'::jsonb);
  if coalesce((v_status->>'eligible')::boolean,false) then
    insert into public.creator_monetization_accounts(user_id,status,applied_at,activated_at,followers_snapshot,qualified_views_snapshot,engaged_users_snapshot,engagement_rate_snapshot,recent_followers_ratio_snapshot,updated_at)
    values(v_user,'active',now(),now(),(v_status->>'followers')::integer,(v_status->>'qualifiedViews')::bigint,
      (v_status->>'engagedUsers')::integer,(v_status->>'engagementRate')::numeric,(v_status->>'recentFollowersRatio')::numeric,now())
    on conflict(user_id) do update set status='active',applied_at=now(),activated_at=now(),followers_snapshot=excluded.followers_snapshot,
      qualified_views_snapshot=excluded.qualified_views_snapshot,engaged_users_snapshot=excluded.engaged_users_snapshot,
      engagement_rate_snapshot=excluded.engagement_rate_snapshot,recent_followers_ratio_snapshot=excluded.recent_followers_ratio_snapshot,
      review_reason=null,updated_at=now();
    return jsonb_build_object('success',true,'status','active','message','GENOS Pro est activé.');
  end if;
  v_recent:=coalesce((v_status->>'recentFollowersRatio')::numeric,0);
  if v_recent>20 and jsonb_array_length(v_reasons)=1 then
    insert into public.creator_monetization_accounts(user_id,status,applied_at,followers_snapshot,qualified_views_snapshot,engaged_users_snapshot,engagement_rate_snapshot,recent_followers_ratio_snapshot,review_reason,updated_at)
    values(v_user,'pending_review',now(),coalesce((v_status->>'followers')::integer,0),coalesce((v_status->>'qualifiedViews')::bigint,0),
      coalesce((v_status->>'engagedUsers')::integer,0),coalesce((v_status->>'engagementRate')::numeric,0),v_recent,'Contrôle anti-fraude manuel requis.',now())
    on conflict(user_id) do update set status='pending_review',applied_at=now(),followers_snapshot=excluded.followers_snapshot,
      qualified_views_snapshot=excluded.qualified_views_snapshot,engaged_users_snapshot=excluded.engaged_users_snapshot,
      engagement_rate_snapshot=excluded.engagement_rate_snapshot,recent_followers_ratio_snapshot=excluded.recent_followers_ratio_snapshot,
      review_reason=excluded.review_reason,updated_at=now();
    return jsonb_build_object('success',false,'status','pending_review','message','Votre compte nécessite une vérification anti-fraude manuelle.');
  end if;
  return jsonb_build_object('success',false,'status','not_eligible','message','Les critères de GENOS Pro ne sont pas encore remplis.','details',v_reasons);
end; $$;
revoke all on function private.activate_genos_pro() from public,anon;
grant execute on function private.activate_genos_pro() to authenticated;
create or replace function public.activate_genos_pro()
returns jsonb language sql security invoker set search_path=public,pg_temp
as $$ select private.activate_genos_pro(); $$;
revoke all on function public.activate_genos_pro() from public, anon;
grant execute on function public.activate_genos_pro() to authenticated;

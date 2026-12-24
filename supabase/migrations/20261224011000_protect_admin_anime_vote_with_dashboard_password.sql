create or replace function public.admin_set_monthly_anime_vote(
  p_month_key date,
  p_left_name text,
  p_left_image_url text,
  p_left_tagline text,
  p_right_name text,
  p_right_image_url text,
  p_right_tagline text,
  p_starts_at timestamptz,
  p_ends_at timestamptz,
  p_results_at timestamptz,
  p_admin_session_token text
) returns uuid
language plpgsql
security definer
set search_path = public
as $function$
declare
  v_id uuid;
begin
  if auth.uid() is null or coalesce(p_admin_session_token, '') = '' or not exists (
    select 1
    from public.admin_dashboard_sessions s
    where s.token_hash = encode(pg_catalog.sha256(convert_to(p_admin_session_token, 'UTF8')), 'hex')
      and s.user_id = auth.uid()
      and s.revoked_at is null
      and s.expires_at > now()
  ) then
    raise exception 'Session administrateur verrouillée ou expirée.';
  end if;

  if (
    not public.has_role(auth.uid(), 'admin'::public.app_role)
    and not exists (
      select 1 from public.profiles
      where user_id = auth.uid()
        and username = 'genos'
        and is_official = true
        and is_verified = true
        and status = 'active'
    )
  ) then
    raise exception 'Accès administrateur refusé.';
  end if;

  if p_month_key <> date_trunc('month', p_month_key)::date
    or coalesce(trim(p_left_name), '') = ''
    or coalesce(trim(p_right_name), '') = ''
    or lower(trim(p_left_name)) = lower(trim(p_right_name))
    or p_ends_at <= p_starts_at
    or p_results_at < p_ends_at
  then
    raise exception 'Configuration du duel invalide.';
  end if;

  if exists (
    select 1
    from public.monthly_anime_vote_ballots b
    join public.monthly_anime_vote_events e on e.id = b.event_id
    where e.month_key = to_char(p_month_key, 'YYYY-MM')
  ) then
    raise exception 'Ce duel ne peut plus être modifié après le premier vote.';
  end if;

  insert into public.monthly_anime_vote_events(
    month_key, title, left_name, left_image_url, left_tagline,
    right_name, right_image_url, right_tagline, starts_at, ends_at, results_at
  )
  values (
    to_char(p_month_key, 'YYYY-MM'),
    'Duel des animés populaires — ' || to_char(p_month_key, 'TMMonth YYYY'),
    trim(p_left_name), nullif(trim(p_left_image_url), ''), nullif(trim(p_left_tagline), ''),
    trim(p_right_name), nullif(trim(p_right_image_url), ''), nullif(trim(p_right_tagline), ''),
    p_starts_at, p_ends_at, p_results_at
  )
  on conflict (month_key) do update set
    title = excluded.title,
    left_name = excluded.left_name,
    left_image_url = excluded.left_image_url,
    left_tagline = excluded.left_tagline,
    right_name = excluded.right_name,
    right_image_url = excluded.right_image_url,
    right_tagline = excluded.right_tagline,
    starts_at = excluded.starts_at,
    ends_at = excluded.ends_at,
    results_at = excluded.results_at
  returning id into v_id;

  return v_id;
end
$function$;

revoke all on function public.admin_set_monthly_anime_vote(date,text,text,text,text,text,text,timestamptz,timestamptz,timestamptz) from public, anon, authenticated;
revoke all on function public.admin_set_monthly_anime_vote(date,text,text,text,text,text,text,timestamptz,timestamptz,timestamptz,text) from public, anon;
grant execute on function public.admin_set_monthly_anime_vote(date,text,text,text,text,text,text,timestamptz,timestamptz,timestamptz,text) to authenticated;
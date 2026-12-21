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
      set impressions_count = impressions_count + 1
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
    set clicks_count = clicks_count + 1
    where id = p_campaign_id and status = 'active';
  return found;
end;
$$;
revoke all on function public.record_genos_ad_click(uuid) from public;
grant execute on function public.record_genos_ad_click(uuid) to authenticated;

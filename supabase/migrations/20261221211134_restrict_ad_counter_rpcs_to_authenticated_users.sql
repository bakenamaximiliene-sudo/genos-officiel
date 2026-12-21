revoke all on function public.record_genos_ad_impression(uuid) from public, anon;
grant execute on function public.record_genos_ad_impression(uuid) to authenticated;
revoke all on function public.record_genos_ad_click(uuid) from public, anon;
grant execute on function public.record_genos_ad_click(uuid) to authenticated;

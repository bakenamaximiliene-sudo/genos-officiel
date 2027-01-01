-- Remove public RPC access from trigger-only SECURITY DEFINER function.
revoke all on function public.genos_handle_new_user() from public, anon, authenticated;

-- This helper does not need elevated privileges; it runs under the caller and observes profile RLS.
create or replace function public.genos_is_profile_owner(p_profile_id bigint)
returns boolean
language sql
stable
security invoker
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles p
    where p.id = p_profile_id
      and p.user_id = (select auth.uid())
  );
$$;
revoke all on function public.genos_is_profile_owner(bigint) from public, anon;
grant execute on function public.genos_is_profile_owner(bigint) to authenticated;

revoke all on table public.admin_dashboard_credentials from public, anon, authenticated;
revoke all on table public.admin_dashboard_sessions from public, anon, authenticated;
drop policy if exists admin_dashboard_credentials_deny_client_access on public.admin_dashboard_credentials;
create policy admin_dashboard_credentials_deny_client_access
  on public.admin_dashboard_credentials for all to anon, authenticated
  using (false) with check (false);
drop policy if exists admin_dashboard_sessions_deny_client_access on public.admin_dashboard_sessions;
create policy admin_dashboard_sessions_deny_client_access
  on public.admin_dashboard_sessions for all to anon, authenticated
  using (false) with check (false);
-- Dedicated admin dashboard password storage.
-- Passwords are PBKDF2-SHA256 hashes; session tokens are stored only as SHA-256 hashes.
create table if not exists public.admin_dashboard_credentials (
  user_id uuid primary key references auth.users(id) on delete cascade,
  password_salt text not null,
  password_hash text not null,
  failed_attempts integer not null default 0 check (failed_attempts >= 0 and failed_attempts <= 5),
  locked_until timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.admin_dashboard_sessions (
  token_hash text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  expires_at timestamptz not null,
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists admin_dashboard_sessions_user_expiry_idx
  on public.admin_dashboard_sessions(user_id, expires_at);
alter table public.admin_dashboard_credentials enable row level security;
alter table public.admin_dashboard_sessions enable row level security;
revoke all on table public.admin_dashboard_credentials from public, anon, authenticated;
revoke all on table public.admin_dashboard_sessions from public, anon, authenticated;
grant all on table public.admin_dashboard_credentials to service_role;
grant all on table public.admin_dashboard_sessions to service_role;
drop policy if exists admin_dashboard_credentials_deny_client_access on public.admin_dashboard_credentials;
create policy admin_dashboard_credentials_deny_client_access
  on public.admin_dashboard_credentials for all to anon, authenticated
  using (false) with check (false);
drop policy if exists admin_dashboard_sessions_deny_client_access on public.admin_dashboard_sessions;
create policy admin_dashboard_sessions_deny_client_access
  on public.admin_dashboard_sessions for all to anon, authenticated
  using (false) with check (false);

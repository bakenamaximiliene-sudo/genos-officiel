-- Supabase Auth executes the profile bootstrap trigger as supabase_auth_admin.
grant execute on function public.genos_handle_new_user() to supabase_auth_admin;

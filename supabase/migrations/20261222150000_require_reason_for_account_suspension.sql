alter table public.profiles
  add column if not exists suspension_reason text,
  add column if not exists suspended_at timestamptz;

drop policy if exists "Published content is public" on public.published_contents;
create policy "Published content is public"
on public.published_contents for select
using (
  status = 'published'::public.content_status
  and rights_confirmed
  and exists (
    select 1 from public.profiles p
    where p.id = published_contents.creator_profile_id
      and p.status = 'active'::public.profile_status
  )
);

create index if not exists profiles_suspended_at_idx
  on public.profiles (suspended_at) where status = 'suspended'::public.profile_status;

notify pgrst, 'reload schema';

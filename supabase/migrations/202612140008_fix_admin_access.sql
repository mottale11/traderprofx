alter table public.admin_users enable row level security;

drop policy if exists "admin_users_self_read" on public.admin_users;
create policy "admin_users_self_read"
  on public.admin_users
  for select
  using (user_id=auth.uid());

grant usage on schema public to authenticated;
grant select on public.admin_users to authenticated;
grant execute on function public.is_admin() to authenticated;

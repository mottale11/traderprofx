-- Allow admins to manage platform_settings (including active M-Pesa deposit provider toggle)
grant select, insert, update on public.platform_settings to authenticated;

drop policy if exists "platform_settings_admin_all" on public.platform_settings;
create policy "platform_settings_admin_all"
  on public.platform_settings
  for all
  using (public.is_admin())
  with check (public.is_admin());

insert into public.platform_settings (setting_key, setting_value)
values ('mpesa_provider', '{"provider":"payhero"}'::jsonb)
on conflict (setting_key) do nothing;

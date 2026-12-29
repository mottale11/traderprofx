create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path=public,auth
as $$
declare
  v_full_name text;
begin
  v_full_name := coalesce(
    nullif(btrim(new.raw_user_meta_data->>'full_name'), ''),
    nullif(btrim(new.raw_user_meta_data->>'name'), ''),
    nullif(btrim(new.raw_user_meta_data->>'display_name'), '')
  );

  if v_full_name is null then
    v_full_name := nullif(split_part(coalesce(new.email, ''), '@', 1), '');
  end if;

  insert into public.profiles(id,email,full_name)
  values(new.id,new.email,coalesce(v_full_name,''))
  on conflict(id) do update
    set email=excluded.email,
        full_name=case
          when nullif(btrim(public.profiles.full_name),'') is null then excluded.full_name
          else public.profiles.full_name
        end,
        updated_at=now();

  insert into public.wallets(user_id,currency)
  values(new.id,coalesce(new.raw_user_meta_data->>'currency','USD'))
  on conflict(user_id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

update public.profiles p
set full_name = coalesce(
      nullif(btrim(u.raw_user_meta_data->>'full_name'), ''),
      nullif(btrim(u.raw_user_meta_data->>'name'), ''),
      nullif(btrim(u.raw_user_meta_data->>'display_name'), ''),
      nullif(split_part(coalesce(u.email, p.email, ''), '@', 1), ''),
      ''
    ),
    updated_at = now()
from auth.users u
where p.id = u.id
  and nullif(btrim(coalesce(p.full_name, '')), '') is null;

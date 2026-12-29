alter table public.support_threads
  add column if not exists unread_for_admin boolean not null default false;

update public.support_threads t
set unread_for_admin = exists (
  select 1
  from public.support_messages m
  where m.thread_id = t.id
    and m.sender_role = 'user'
)
where t.status in ('open', 'pending');

create or replace function public.touch_support_thread()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.support_threads
  set updated_at = now(),
      unread_for_admin = case when new.sender_role = 'user' then true else false end,
      status = case
        when new.sender_role = 'user' then 'open'::public.support_thread_status
        else 'pending'::public.support_thread_status
      end
  where id = new.thread_id;
  return new;
end;
$$;

drop trigger if exists support_messages_touch_thread on public.support_messages;
create trigger support_messages_touch_thread
after insert on public.support_messages
for each row execute function public.touch_support_thread();

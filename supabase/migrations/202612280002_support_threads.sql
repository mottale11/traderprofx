do $$ begin
  create type public.support_thread_type as enum ('request','chat');
exception when duplicate_object then null;
end $$;

do $$ begin
  create type public.support_thread_status as enum ('open','pending','resolved','closed');
exception when duplicate_object then null;
end $$;

create table if not exists public.support_threads (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  type public.support_thread_type not null,
  subject text not null,
  status public.support_thread_status not null default 'open',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.support_messages (
  id uuid primary key default gen_random_uuid(),
  thread_id uuid not null references public.support_threads(id) on delete cascade,
  sender_id uuid references auth.users(id) on delete set null,
  sender_role text not null check (sender_role in ('user','support')),
  message text not null,
  created_at timestamptz not null default now()
);

create index if not exists support_threads_user_created_idx on public.support_threads(user_id,created_at desc);
create index if not exists support_threads_status_updated_idx on public.support_threads(status,updated_at desc);
create index if not exists support_messages_thread_created_idx on public.support_messages(thread_id,created_at);

alter table public.support_threads enable row level security;
alter table public.support_messages enable row level security;

drop policy if exists "support_threads_user_own" on public.support_threads;
create policy "support_threads_user_own" on public.support_threads
  for all using (user_id=auth.uid())
  with check (user_id=auth.uid());

drop policy if exists "support_threads_admin_all" on public.support_threads;
create policy "support_threads_admin_all" on public.support_threads
  for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "support_messages_user_thread" on public.support_messages;
create policy "support_messages_user_thread_select" on public.support_messages
  for select using (
    exists (
      select 1 from public.support_threads t
      where t.id=support_messages.thread_id and t.user_id=auth.uid()
    )
  );

drop policy if exists "support_messages_user_thread_insert" on public.support_messages;
create policy "support_messages_user_thread_insert" on public.support_messages
  for insert with check (
    sender_role='user'
    and sender_id=auth.uid()
    and exists (
      select 1 from public.support_threads t
      where t.id=support_messages.thread_id and t.user_id=auth.uid()
    )
  );

drop policy if exists "support_messages_admin_all" on public.support_messages;
create policy "support_messages_admin_all" on public.support_messages
  for all using (public.is_admin()) with check (public.is_admin());

grant select,insert,update on public.support_threads to authenticated;
grant select,insert on public.support_messages to authenticated;

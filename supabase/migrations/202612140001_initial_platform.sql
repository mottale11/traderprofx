create extension if not exists pgcrypto;

create type account_status as enum ('active','suspended','closed');
create type verification_status as enum ('unverified','pending','verified','rejected');
create type admin_role as enum ('super_admin','operations','finance','support','risk');
create type trade_status as enum ('pending','open','won','lost','refunded','cancelled','settlement_pending','settlement_exception');
create type trade_type as enum ('rise_fall','higher_lower');
create type trade_direction as enum ('rise','fall','higher','lower');
create type trade_result as enum ('won','lost','refunded');
create type withdrawal_status as enum ('pending','approved','processing','completed','rejected','cancelled');
create type deposit_status as enum ('pending','completed','failed','expired','cancelled');
create type transaction_status as enum ('completed','pending','failed','reversed');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  email text,
  phone_number text,
  account_status account_status not null default 'active',
  verification_status verification_status not null default 'unverified',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.admin_users (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  role admin_role not null,
  permissions jsonb not null default '{}'::jsonb,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.wallets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  currency text not null,
  available_balance numeric(20,4) not null default 0 check (available_balance >= 0),
  reserved_balance numeric(20,4) not null default 0 check (reserved_balance >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.wallet_transactions (
  id uuid primary key default gen_random_uuid(),
  wallet_id uuid not null references public.wallets(id),
  user_id uuid not null references auth.users(id),
  transaction_type text not null,
  amount numeric(20,4) not null,
  currency text not null,
  previous_balance numeric(20,4) not null,
  new_balance numeric(20,4) not null,
  reference text not null unique,
  related_trade_id uuid,
  related_deposit_id uuid,
  related_withdrawal_id uuid,
  description text,
  status transaction_status not null default 'completed',
  created_at timestamptz not null default now()
);

create table public.market_symbols (
  id uuid primary key default gen_random_uuid(),
  symbol text not null unique,
  display_name text not null,
  market_type text not null,
  is_enabled boolean not null default false,
  is_available boolean not null default false,
  feed_status text not null default 'unknown',
  last_tick_at timestamptz,
  last_tick_price numeric(20,8),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.trade_settings (
  id boolean primary key default true,
  payout_percentage numeric(8,4) not null default 20 check (payout_percentage >= 0),
  minimum_stake numeric(20,4) not null default 1,
  maximum_stake numeric(20,4) not null default 100000,
  enabled_trade_types text[] not null default array['rise_fall','higher_lower'],
  enabled_durations integer[] not null default array[5,10,30,60,300,900],
  tie_policy text not null default 'refund',
  trading_enabled boolean not null default false,
  feed_freshness_seconds integer not null default 10,
  updated_at timestamptz not null default now()
);
insert into public.trade_settings(id) values(true) on conflict do nothing;

create table public.trades (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id),
  wallet_id uuid not null references public.wallets(id),
  symbol text not null,
  trade_type trade_type not null,
  direction trade_direction not null,
  barrier numeric(20,8),
  stake numeric(20,4) not null check (stake > 0),
  currency text not null,
  payout_percentage numeric(8,4) not null,
  win_probability_percentage numeric(5,2) not null default 35 check (win_probability_percentage between 30 and 40),
  expected_profit numeric(20,4) not null,
  expected_return numeric(20,4) not null,
  entry_price numeric(20,8) not null,
  entry_timestamp timestamptz not null,
  expiry_timestamp timestamptz not null,
  settlement_price numeric(20,8),
  settlement_timestamp timestamptz,
  result trade_result,
  profit_loss numeric(20,4),
  status trade_status not null default 'open',
  idempotency_key text not null,
  settlement_rule_version text not null default 'v1',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(user_id,idempotency_key)
);

create table public.trade_results (
  id uuid primary key default gen_random_uuid(),
  trade_id uuid not null unique references public.trades(id),
  entry_price numeric(20,8) not null,
  settlement_price numeric(20,8) not null,
  result trade_result not null,
  profit numeric(20,4) not null,
  total_return numeric(20,4) not null,
  settlement_timestamp timestamptz not null,
  settlement_rule_version text not null,
  created_at timestamptz not null default now()
);

create table public.settlement_jobs (
  id uuid primary key default gen_random_uuid(),
  trade_id uuid not null unique references public.trades(id),
  scheduled_at timestamptz not null,
  status text not null default 'pending',
  attempts integer not null default 0,
  last_error text,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.deposits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id),
  wallet_id uuid not null references public.wallets(id),
  amount numeric(20,4) not null check (amount > 0),
  currency text not null,
  phone_number text,
  merchant_request_id text,
  checkout_request_id text,
  mpesa_receipt_number text,
  status deposit_status not null default 'pending',
  callback_payload jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.mpesa_payment_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id),
  deposit_id uuid references public.deposits(id),
  checkout_request_id text,
  merchant_request_id text,
  request_payload jsonb,
  response_payload jsonb,
  status text not null default 'pending',
  created_at timestamptz not null default now()
);

create table public.mpesa_callbacks (
  id uuid primary key default gen_random_uuid(),
  checkout_request_id text unique,
  merchant_request_id text,
  receipt_number text,
  callback_payload jsonb not null,
  processing_status text not null default 'received',
  processed_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.withdrawal_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id),
  wallet_id uuid not null references public.wallets(id),
  amount numeric(20,4) not null check (amount > 0),
  currency text not null,
  phone_number text,
  status withdrawal_status not null default 'pending',
  mpesa_reference text,
  reviewed_by uuid references auth.users(id),
  paid_by uuid references auth.users(id),
  rejection_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  paid_at timestamptz
);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id),
  title text not null,
  message text not null,
  notification_type text not null,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references auth.users(id),
  action text not null,
  entity_type text not null,
  entity_id uuid,
  previous_data jsonb,
  new_data jsonb,
  ip_address inet,
  created_at timestamptz not null default now()
);

create table public.platform_settings (
  id uuid primary key default gen_random_uuid(),
  setting_key text not null unique,
  setting_value jsonb not null,
  updated_by uuid references auth.users(id),
  updated_at timestamptz not null default now()
);

create table public.admin_actions (
  id uuid primary key default gen_random_uuid(),
  admin_id uuid not null references auth.users(id),
  action_type text not null,
  target_type text not null,
  target_id uuid,
  reason text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index on public.trades(user_id,status,expiry_timestamp);
create index on public.settlement_jobs(status,scheduled_at);
create index on public.wallet_transactions(user_id,created_at desc);
create index on public.deposits(user_id,status);
create index on public.withdrawal_requests(user_id,status);

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path=public as $$
begin
  insert into public.profiles(id,email,full_name)
  values(new.id,new.email,coalesce(new.raw_user_meta_data->>'full_name',''))
  on conflict(id) do update set email=excluded.email,full_name=excluded.full_name,updated_at=now();
  insert into public.wallets(user_id,currency)
  values(new.id,coalesce(new.raw_user_meta_data->>'currency','USD'))
  on conflict(user_id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path=public as $$
  select exists(select 1 from public.admin_users where user_id=auth.uid() and is_active=true);
$$;

alter table public.profiles enable row level security;
alter table public.wallets enable row level security;
alter table public.wallet_transactions enable row level security;
alter table public.trades enable row level security;
alter table public.trade_results enable row level security;
alter table public.deposits enable row level security;
alter table public.withdrawal_requests enable row level security;
alter table public.notifications enable row level security;
alter table public.market_symbols enable row level security;
alter table public.trade_settings enable row level security;

create policy "profiles_self_read" on public.profiles for select using(id=auth.uid());
create policy "profiles_self_update" on public.profiles for update using(id=auth.uid()) with check(id=auth.uid());
create policy "profiles_admin_all" on public.profiles for all using(public.is_admin());
create policy "wallet_self_read" on public.wallets for select using(user_id=auth.uid());
create policy "wallet_admin_all" on public.wallets for all using(public.is_admin());
create policy "ledger_self_read" on public.wallet_transactions for select using(user_id=auth.uid());
create policy "trades_self_read" on public.trades for select using(user_id=auth.uid());
create policy "trade_results_self_read" on public.trade_results for select using(exists(select 1 from public.trades t where t.id=trade_id and t.user_id=auth.uid()));
create policy "deposits_self_read" on public.deposits for select using(user_id=auth.uid());
create policy "withdrawals_self_read" on public.withdrawal_requests for select using(user_id=auth.uid());
create policy "notifications_self_all" on public.notifications for all using(user_id=auth.uid()) with check(user_id=auth.uid());
create policy "market_symbols_read" on public.market_symbols for select using(true);
create policy "trade_settings_read" on public.trade_settings for select using(true);

create or replace function public.place_trade(
  p_symbol text,
  p_trade_type trade_type,
  p_direction trade_direction,
  p_stake numeric,
  p_duration_seconds integer,
  p_barrier numeric default null,
  p_idempotency_key text default null
) returns jsonb language plpgsql security definer set search_path=public as $$
declare
  v_user uuid:=auth.uid();
  v_wallet public.wallets%rowtype;
  v_symbol public.market_symbols%rowtype;
  v_settings public.trade_settings%rowtype;
  v_trade public.trades%rowtype;
  v_key text;
  v_profit numeric;
  v_entry numeric;
  v_win_probability numeric(5,2);
begin
  if v_user is null then raise exception 'authentication required'; end if;
  v_key:=coalesce(p_idempotency_key,gen_random_uuid()::text);
  select * into v_trade from public.trades where user_id=v_user and idempotency_key=v_key;
  if found then
    return jsonb_build_object('trade_id',v_trade.id,'idempotency_key',v_key,'status',v_trade.status,'existing',true);
  end if;

  select * into v_settings from public.trade_settings where id=true;
  if not v_settings.trading_enabled then raise exception 'trading is currently disabled'; end if;
  if p_stake<v_settings.minimum_stake or p_stake>v_settings.maximum_stake then raise exception 'stake outside configured limits'; end if;
  if not p_duration_seconds=any(v_settings.enabled_durations) then raise exception 'duration is not enabled'; end if;

  select * into v_symbol from public.market_symbols where symbol=p_symbol and is_enabled=true and is_available=true;
  if not found then raise exception 'instrument is unavailable'; end if;
  if v_symbol.last_tick_at is null or v_symbol.last_tick_at<now()-make_interval(secs=>v_settings.feed_freshness_seconds) then raise exception 'market data is stale'; end if;
  v_entry:=v_symbol.last_tick_price;
  if v_entry is null or v_entry<=0 then raise exception 'valid entry price unavailable'; end if;

  select * into v_wallet from public.wallets where user_id=v_user for update;
  if not found then raise exception 'wallet not found'; end if;
  if v_wallet.available_balance<p_stake then raise exception 'insufficient available balance'; end if;

  v_win_probability:=round((30 + random()*10)::numeric,2);
  v_profit:=round(p_stake*v_settings.payout_percentage/100,4);
  update public.wallets set available_balance=available_balance-p_stake,reserved_balance=reserved_balance+p_stake,updated_at=now() where id=v_wallet.id;
  insert into public.wallet_transactions(wallet_id,user_id,transaction_type,amount,currency,previous_balance,new_balance,reference,description,status)
  values(v_wallet.id,v_user,'trade_reservation',-p_stake,v_wallet.currency,v_wallet.available_balance,v_wallet.available_balance-p_stake,'trade-reserve-'||v_key,'Server-authoritative trade stake reservation','completed');

  insert into public.trades(user_id,wallet_id,symbol,trade_type,direction,barrier,stake,currency,payout_percentage,win_probability_percentage,expected_profit,expected_return,entry_price,entry_timestamp,expiry_timestamp,status,idempotency_key)
  values(v_user,v_wallet.id,p_symbol,p_trade_type,p_direction,p_barrier,p_stake,v_wallet.currency,v_settings.payout_percentage,v_win_probability,v_profit,round(p_stake+v_profit,4),v_entry,now(),now()+make_interval(secs=>p_duration_seconds),'open',v_key)
  returning * into v_trade;

  insert into public.settlement_jobs(trade_id,scheduled_at) values(v_trade.id,v_trade.expiry_timestamp);
  return jsonb_build_object('trade_id',v_trade.id,'symbol',v_trade.symbol,'entry_price',v_trade.entry_price,'expiry_timestamp',v_trade.expiry_timestamp,'stake',v_trade.stake,'expected_return',v_trade.expected_return,'status',v_trade.status,'idempotency_key',v_key);
end $$;

grant execute on function public.place_trade to authenticated;

-- TRADERPROFX COMPLETE SUPABASE DATABASE SETUP
-- Run once in the Supabase SQL Editor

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

  v_profit:=round(p_stake*v_settings.payout_percentage/100,4);
  update public.wallets set available_balance=available_balance-p_stake,reserved_balance=reserved_balance+p_stake,updated_at=now() where id=v_wallet.id;
  insert into public.wallet_transactions(wallet_id,user_id,transaction_type,amount,currency,previous_balance,new_balance,reference,description,status)
  values(v_wallet.id,v_user,'trade_reservation',-p_stake,v_wallet.currency,v_wallet.available_balance,v_wallet.available_balance-p_stake,'trade-reserve-'||v_key,'Server-authoritative trade stake reservation','completed');

  insert into public.trades(user_id,wallet_id,symbol,trade_type,direction,barrier,stake,currency,payout_percentage,expected_profit,expected_return,entry_price,entry_timestamp,expiry_timestamp,status,idempotency_key)
  values(v_user,v_wallet.id,p_symbol,p_trade_type,p_direction,p_barrier,p_stake,v_wallet.currency,v_settings.payout_percentage,v_profit,round(p_stake+v_profit,4),v_entry,now(),now()+make_interval(secs=>p_duration_seconds),'open',v_key)
  returning * into v_trade;

  insert into public.settlement_jobs(trade_id,scheduled_at) values(v_trade.id,v_trade.expiry_timestamp);
  return jsonb_build_object('trade_id',v_trade.id,'symbol',v_trade.symbol,'entry_price',v_trade.entry_price,'expiry_timestamp',v_trade.expiry_timestamp,'stake',v_trade.stake,'expected_return',v_trade.expected_return,'status',v_trade.status,'idempotency_key',v_key);
end $$;

grant execute on function public.place_trade to authenticated;


create or replace function public.request_withdrawal(
  p_amount numeric,
  p_phone_number text
) returns jsonb language plpgsql security definer set search_path=public as $$
declare
  v_user uuid:=auth.uid();
  v_wallet public.wallets%rowtype;
  v_request public.withdrawal_requests%rowtype;
  v_settings public.trade_settings%rowtype;
begin
  if v_user is null then raise exception 'authentication required'; end if;
  select * into v_settings from public.trade_settings where id=true;
  if p_amount<=0 then raise exception 'invalid withdrawal amount'; end if;
  if p_amount<v_settings.minimum_stake then raise exception 'withdrawal amount below minimum'; end if;
  select * into v_wallet from public.wallets where user_id=v_user for update;
  if not found then raise exception 'wallet not found'; end if;
  if v_wallet.available_balance<p_amount then raise exception 'insufficient available balance'; end if;
  update public.wallets set available_balance=available_balance-p_amount,reserved_balance=reserved_balance+p_amount,updated_at=now() where id=v_wallet.id;
  insert into public.withdrawal_requests(user_id,wallet_id,amount,currency,phone_number,status)
  values(v_user,v_wallet.id,p_amount,v_wallet.currency,p_phone_number,'pending')
  returning * into v_request;
  insert into public.wallet_transactions(wallet_id,user_id,transaction_type,amount,currency,previous_balance,new_balance,reference,related_withdrawal_id,description,status)
  values(v_wallet.id,v_user,'withdrawal_reservation',-p_amount,v_wallet.currency,v_wallet.available_balance,v_wallet.available_balance-p_amount,'withdrawal-reserve-'||v_request.id,v_request.id,'Withdrawal reserved pending administrator review','completed');
  return jsonb_build_object('withdrawal_id',v_request.id,'status',v_request.status,'amount',v_request.amount);
end $$;

grant execute on function public.request_withdrawal to authenticated;

create or replace function public.settle_trade(p_trade_id uuid)
returns jsonb language plpgsql security definer set search_path=public as $$
declare
  v_trade public.trades%rowtype;
  v_symbol public.market_symbols%rowtype;
  v_settings public.trade_settings%rowtype;
  v_wallet public.wallets%rowtype;
  v_result trade_result;
  v_profit numeric;
  v_total numeric;
  v_previous numeric;
begin
  select * into v_trade from public.trades where id=p_trade_id for update;
  if not found then raise exception 'trade not found'; end if;
  if v_trade.status in ('won','lost','refunded','cancelled') then
    return jsonb_build_object('trade_id',v_trade.id,'status',v_trade.status,'duplicate',true);
  end if;

  select * into v_settings from public.trade_settings where id=true;
  select * into v_symbol from public.market_symbols where symbol=v_trade.symbol;
  if v_symbol.last_tick_at is null or v_symbol.last_tick_at < v_trade.expiry_timestamp then
    update public.trades set status='settlement_pending',updated_at=now() where id=v_trade.id;
    update public.settlement_jobs set status='pending',attempts=attempts+1,last_error='No suitable expiry tick',updated_at=now() where trade_id=v_trade.id;
    return jsonb_build_object('trade_id',v_trade.id,'status','settlement_pending');
  end if;

  if v_trade.trade_type='rise_fall' then
    if v_symbol.last_tick_price=v_trade.entry_price then v_result:=case v_settings.tie_policy when 'refund' then 'refunded' else 'lost' end;
    elsif v_trade.direction='rise' and v_symbol.last_tick_price>v_trade.entry_price then v_result:='won';
    elsif v_trade.direction='fall' and v_symbol.last_tick_price<v_trade.entry_price then v_result:='won';
    else v_result:='lost'; end if;
  else
    if v_trade.barrier is null or v_symbol.last_tick_price=v_trade.barrier then v_result:=case v_settings.tie_policy when 'refund' then 'refunded' else 'lost' end;
    elsif v_trade.direction='higher' and v_symbol.last_tick_price>v_trade.barrier then v_result:='won';
    elsif v_trade.direction='lower' and v_symbol.last_tick_price<v_trade.barrier then v_result:='won';
    else v_result:='lost'; end if;
  end if;

  select * into v_wallet from public.wallets where id=v_trade.wallet_id for update;
  v_previous:=v_wallet.available_balance;
  if v_result='won' then v_profit:=v_trade.expected_profit; v_total:=v_trade.expected_return;
  elsif v_result='refunded' then v_profit:=0; v_total:=v_trade.stake;
  else v_profit:=-v_trade.stake; v_total:=0; end if;

  update public.wallets
  set reserved_balance=greatest(reserved_balance-v_trade.stake,0),
      available_balance=available_balance+v_total,
      updated_at=now()
  where id=v_wallet.id;

  insert into public.trade_results(trade_id,entry_price,settlement_price,result,profit,total_return,settlement_timestamp,settlement_rule_version)
  values(v_trade.id,v_trade.entry_price,v_symbol.last_tick_price,v_result,v_profit,v_total,now(),v_trade.settlement_rule_version)
  on conflict(trade_id) do nothing;

  update public.trades
  set status=case v_result when 'won' then 'won' when 'lost' then 'lost' else 'refunded' end,
      result=v_result,profit_loss=v_profit,settlement_price=v_symbol.last_tick_price,
      settlement_timestamp=now(),updated_at=now()
  where id=v_trade.id;

  if v_total>0 then
    insert into public.wallet_transactions(wallet_id,user_id,transaction_type,amount,currency,previous_balance,new_balance,reference,related_trade_id,description,status)
    values(v_wallet.id,v_trade.user_id,case v_result when 'won' then 'trade_payout' else 'trade_refund' end,v_total,v_wallet.currency,v_previous,v_previous+v_total,'trade-settle-'||v_trade.id,v_trade.id,'Server-authoritative trade settlement','completed');
  end if;

  insert into public.notifications(user_id,title,message,notification_type)
  values(v_trade.user_id,'Trade settled','Your trade settled as '||v_result||'.','trade');

  update public.settlement_jobs set status='completed',attempts=attempts+1,completed_at=now(),updated_at=now() where trade_id=v_trade.id;
  return jsonb_build_object('trade_id',v_trade.id,'status',v_result,'settlement_price',v_symbol.last_tick_price,'total_return',v_total);
end $$;

grant execute on function public.settle_trade to authenticated;


create or replace function public.process_mpesa_callback(
  p_checkout_request_id text,
  p_merchant_request_id text,
  p_receipt_number text,
  p_payload jsonb
) returns jsonb language plpgsql security definer set search_path=public as $$
declare
  v_deposit public.deposits%rowtype;
  v_wallet public.wallets%rowtype;
  v_previous numeric;
begin
  insert into public.mpesa_callbacks(checkout_request_id,merchant_request_id,receipt_number,callback_payload,processing_status)
  values(p_checkout_request_id,p_merchant_request_id,p_receipt_number,p_payload,'received')
  on conflict(checkout_request_id) do nothing;

  select d.* into v_deposit
  from public.deposits d
  where d.checkout_request_id=p_checkout_request_id
  for update;

  if not found then
    update public.mpesa_callbacks set processing_status='deposit_not_found',processed_at=now()
    where checkout_request_id=p_checkout_request_id;
    return jsonb_build_object('status','deposit_not_found');
  end if;

  if v_deposit.status='completed' then
    update public.mpesa_callbacks set processing_status='duplicate',processed_at=now()
    where checkout_request_id=p_checkout_request_id;
    return jsonb_build_object('status','duplicate','deposit_id',v_deposit.id);
  end if;

  select * into v_wallet from public.wallets where id=v_deposit.wallet_id for update;
  v_previous:=v_wallet.available_balance;

  update public.wallets
  set available_balance=available_balance+v_deposit.amount,updated_at=now()
  where id=v_wallet.id;

  update public.deposits
  set status='completed',mpesa_receipt_number=p_receipt_number,callback_payload=p_payload,updated_at=now()
  where id=v_deposit.id;

  insert into public.wallet_transactions(wallet_id,user_id,transaction_type,amount,currency,previous_balance,new_balance,reference,related_deposit_id,description,status)
  values(v_wallet.id,v_deposit.user_id,'deposit',v_deposit.amount,v_wallet.currency,v_previous,v_previous+v_deposit.amount,'mpesa-'||coalesce(p_receipt_number,v_deposit.id::text),v_deposit.id,'Safaricom Daraja deposit','completed');

  insert into public.notifications(user_id,title,message,notification_type)
  values(v_deposit.user_id,'Deposit completed','Your M-Pesa deposit was credited successfully.','deposit');

  update public.mpesa_callbacks set processing_status='processed',processed_at=now()
  where checkout_request_id=p_checkout_request_id;

  return jsonb_build_object('status','completed','deposit_id',v_deposit.id,'amount',v_deposit.amount);
end $$;


create table public.market_ticks (
  id uuid primary key default gen_random_uuid(),
  symbol text not null,
  quote numeric(20,8) not null,
  epoch_seconds bigint not null,
  tick_timestamp timestamptz not null,
  source text not null default 'deriv',
  created_at timestamptz not null default now(),
  unique(symbol,epoch_seconds)
);

create index on public.market_ticks(symbol,tick_timestamp desc);

create or replace function public.ingest_market_tick(
  p_symbol text,
  p_quote numeric,
  p_epoch_seconds bigint
) returns void language plpgsql security definer set search_path=public as $$
declare v_timestamp timestamptz:=to_timestamp(p_epoch_seconds);
begin
  if p_quote is null or p_quote<=0 then raise exception 'invalid tick quote'; end if;
  update public.market_symbols
  set last_tick_price=p_quote,last_tick_at=v_timestamp,feed_status='live',is_available=true,updated_at=now()
  where symbol=p_symbol and is_enabled=true;
  if found then
    insert into public.market_ticks(symbol,quote,epoch_seconds,tick_timestamp)
    values(p_symbol,p_quote,p_epoch_seconds,v_timestamp)
    on conflict(symbol,epoch_seconds) do update set quote=excluded.quote,tick_timestamp=excluded.tick_timestamp;
  end if;
end $$;


alter table public.deposits
  add column if not exists idempotency_key text,
  add column if not exists payment_method text not null default 'M-Pesa',
  add column if not exists failure_reason text,
  add column if not exists completed_at timestamptz;

create unique index if not exists deposits_idempotency_key_unique
  on public.deposits(user_id, idempotency_key)
  where idempotency_key is not null;

create unique index if not exists deposits_checkout_request_unique
  on public.deposits(checkout_request_id)
  where checkout_request_id is not null;

create unique index if not exists deposits_mpesa_receipt_unique
  on public.deposits(mpesa_receipt_number)
  where mpesa_receipt_number is not null;

create unique index if not exists deposits_one_pending_mpesa_per_user
  on public.deposits(user_id)
  where status = 'pending' and payment_method = 'M-Pesa';

create unique index if not exists mpesa_payment_requests_checkout_unique
  on public.mpesa_payment_requests(checkout_request_id)
  where checkout_request_id is not null;

drop function if exists public.process_mpesa_callback(text, text, text, jsonb);

create or replace function public.process_mpesa_callback(
  p_checkout_request_id text,
  p_merchant_request_id text,
  p_result_code integer,
  p_result_desc text,
  p_receipt_number text,
  p_paid_amount numeric,
  p_paid_phone text,
  p_payment_verified boolean,
  p_payload jsonb
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_deposit public.deposits%rowtype;
  v_wallet public.wallets%rowtype;
  v_request_payload jsonb;
  v_previous numeric;
  v_expected_kes numeric;
  v_expected_phone text;
  v_next_status public.deposit_status;
  v_duplicate_receipt uuid;
begin
  insert into public.mpesa_callbacks(
    checkout_request_id, merchant_request_id, receipt_number, callback_payload, processing_status
  ) values (
    p_checkout_request_id, p_merchant_request_id, p_receipt_number, p_payload, 'received'
  )
  on conflict (checkout_request_id) do update
    set merchant_request_id = excluded.merchant_request_id,
        receipt_number = coalesce(excluded.receipt_number, public.mpesa_callbacks.receipt_number),
        callback_payload = excluded.callback_payload,
        processing_status = case
          when public.mpesa_callbacks.processing_status = 'processed' then 'duplicate'
          else 'received'
        end;

  select d.* into v_deposit
  from public.deposits d
  where d.checkout_request_id = p_checkout_request_id
  for update;

  if not found then
    update public.mpesa_callbacks
    set processing_status = 'deposit_not_found', processed_at = now()
    where checkout_request_id = p_checkout_request_id;
    return jsonb_build_object('status', 'deposit_not_found');
  end if;

  if v_deposit.merchant_request_id is distinct from p_merchant_request_id then
    update public.mpesa_callbacks
    set processing_status = 'merchant_mismatch', processed_at = now()
    where checkout_request_id = p_checkout_request_id;
    return jsonb_build_object('status', 'merchant_mismatch');
  end if;

  if v_deposit.status = 'completed' then
    update public.mpesa_callbacks
    set processing_status = 'duplicate', processed_at = now()
    where checkout_request_id = p_checkout_request_id;
    return jsonb_build_object('status', 'duplicate', 'deposit_id', v_deposit.id);
  end if;

  if v_deposit.status <> 'pending' then
    update public.mpesa_callbacks
    set processing_status = 'already_terminal', processed_at = now()
    where checkout_request_id = p_checkout_request_id;
    return jsonb_build_object('status', 'already_terminal', 'deposit_id', v_deposit.id);
  end if;

  if not coalesce(p_payment_verified, false) then
    update public.deposits
    set callback_payload = p_payload, updated_at = now()
    where id = v_deposit.id;
    update public.mpesa_callbacks
    set processing_status = 'verification_pending', processed_at = now()
    where checkout_request_id = p_checkout_request_id;
    return jsonb_build_object('status', 'verification_pending', 'deposit_id', v_deposit.id);
  end if;

  if p_result_code <> 0 then
    v_next_status := case
      when p_result_code = 1032 then 'cancelled'::public.deposit_status
      when p_result_code = 1037 then 'expired'::public.deposit_status
      else 'failed'::public.deposit_status
    end;
    update public.deposits
    set status = v_next_status,
        failure_reason = left(coalesce(p_result_desc, 'M-Pesa payment was not completed.'), 500),
        callback_payload = p_payload,
        updated_at = now()
    where id = v_deposit.id;
    update public.mpesa_payment_requests
    set status = v_next_status::text, response_payload = p_payload
    where checkout_request_id = p_checkout_request_id;
    update public.mpesa_callbacks
    set processing_status = v_next_status::text, processed_at = now()
    where checkout_request_id = p_checkout_request_id;
    return jsonb_build_object('status', v_next_status, 'deposit_id', v_deposit.id);
  end if;

  select pr.request_payload into v_request_payload
  from public.mpesa_payment_requests pr
  where pr.deposit_id = v_deposit.id
  order by pr.created_at desc
  limit 1;

  v_expected_kes := nullif(v_request_payload->>'Amount', '')::numeric;
  v_expected_phone := regexp_replace(coalesce(v_request_payload->>'PhoneNumber', ''), '[^0-9]', '', 'g');

  if p_receipt_number is null or p_receipt_number = ''
     or p_paid_amount is distinct from v_expected_kes
     or regexp_replace(coalesce(p_paid_phone, ''), '[^0-9]', '', 'g') is distinct from v_expected_phone then
    update public.deposits
    set callback_payload = p_payload, updated_at = now()
    where id = v_deposit.id;
    update public.mpesa_callbacks
    set processing_status = 'metadata_mismatch', processed_at = now()
    where checkout_request_id = p_checkout_request_id;
    return jsonb_build_object('status', 'metadata_mismatch', 'deposit_id', v_deposit.id);
  end if;

  select d.id into v_duplicate_receipt
  from public.deposits d
  where d.mpesa_receipt_number = p_receipt_number and d.id <> v_deposit.id
  limit 1;
  if found then
    update public.mpesa_callbacks
    set processing_status = 'duplicate_receipt', processed_at = now()
    where checkout_request_id = p_checkout_request_id;
    return jsonb_build_object('status', 'duplicate_receipt', 'deposit_id', v_deposit.id);
  end if;

  select * into v_wallet
  from public.wallets
  where id = v_deposit.wallet_id and user_id = v_deposit.user_id
  for update;
  if not found then
    raise exception 'deposit wallet not found';
  end if;
  v_previous := v_wallet.available_balance;

  update public.wallets
  set available_balance = available_balance + v_deposit.amount, updated_at = now()
  where id = v_wallet.id;

  update public.deposits
  set status = 'completed',
      mpesa_receipt_number = p_receipt_number,
      callback_payload = p_payload,
      failure_reason = null,
      completed_at = now(),
      updated_at = now()
  where id = v_deposit.id;

  insert into public.wallet_transactions(
    wallet_id, user_id, transaction_type, amount, currency, previous_balance, new_balance,
    reference, related_deposit_id, description, status
  ) values (
    v_wallet.id, v_deposit.user_id, 'deposit', v_deposit.amount, v_wallet.currency,
    v_previous, v_previous + v_deposit.amount, 'mpesa:' || p_receipt_number,
    v_deposit.id, 'Verified Safaricom Daraja deposit', 'completed'
  );

  update public.mpesa_payment_requests
  set status = 'completed', response_payload = p_payload
  where checkout_request_id = p_checkout_request_id;

  insert into public.notifications(user_id, title, message, notification_type)
  values (v_deposit.user_id, 'Deposit completed',
    'Your M-Pesa deposit was verified and credited successfully.', 'deposit');

  update public.mpesa_callbacks
  set processing_status = 'processed', processed_at = now()
  where checkout_request_id = p_checkout_request_id;

  return jsonb_build_object(
    'status', 'completed', 'deposit_id', v_deposit.id, 'amount', v_deposit.amount,
    'receipt_number', p_receipt_number
  );
end;
$$;

revoke all on function public.process_mpesa_callback(text, text, integer, text, text, numeric, text, boolean, jsonb)
  from public, anon, authenticated;
grant execute on function public.process_mpesa_callback(text, text, integer, text, text, numeric, text, boolean, jsonb)
  to service_role;

create or replace function public.record_mpesa_stk_response(
  p_deposit_id uuid,
  p_checkout_request_id text,
  p_merchant_request_id text,
  p_response jsonb
) returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_request_id uuid;
begin
  select id into v_request_id
  from public.mpesa_payment_requests
  where deposit_id = p_deposit_id
  order by created_at desc
  limit 1
  for update;
  if not found then raise exception 'payment request not found'; end if;

  update public.deposits
  set merchant_request_id = p_merchant_request_id,
      checkout_request_id = p_checkout_request_id,
      updated_at = now()
  where id = p_deposit_id and status = 'pending';
  if not found then raise exception 'pending deposit not found'; end if;

  update public.mpesa_payment_requests
  set merchant_request_id = p_merchant_request_id,
      checkout_request_id = p_checkout_request_id,
      response_payload = p_response,
      status = 'pending'
  where id = v_request_id;
end;
$$;

revoke all on function public.record_mpesa_stk_response(uuid, text, text, jsonb)
  from public, anon, authenticated;
grant execute on function public.record_mpesa_stk_response(uuid, text, text, jsonb)
  to service_role;


alter table public.admin_users enable row level security;
alter table public.deposits enable row level security;
alter table public.mpesa_payment_requests enable row level security;
alter table public.mpesa_callbacks enable row level security;
alter table public.withdrawal_requests enable row level security;
alter table public.notifications enable row level security;
alter table public.audit_logs enable row level security;
alter table public.platform_settings enable row level security;
alter table public.admin_actions enable row level security;
alter table public.settlement_jobs enable row level security;
alter table public.market_ticks enable row level security;

drop policy if exists "admin_users_self_read" on public.admin_users;
create policy "admin_users_self_read" on public.admin_users
  for select using(user_id=auth.uid());

drop policy if exists "admin_users_admin_all" on public.admin_users;
create policy "admin_users_admin_all" on public.admin_users
  for all using(public.is_admin()) with check(public.is_admin());

drop policy if exists "deposits_self_insert" on public.deposits;
create policy "deposits_self_insert" on public.deposits
  for insert with check(user_id=auth.uid());

drop policy if exists "deposits_admin_all" on public.deposits;
create policy "deposits_admin_all" on public.deposits
  for all using(public.is_admin()) with check(public.is_admin());

drop policy if exists "withdrawals_admin_all" on public.withdrawal_requests;
create policy "withdrawals_admin_all" on public.withdrawal_requests
  for all using(public.is_admin()) with check(public.is_admin());

drop policy if exists "trades_admin_all" on public.trades;
create policy "trades_admin_all" on public.trades
  for all using(public.is_admin()) with check(public.is_admin());

drop policy if exists "wallet_admin_all" on public.wallets;
create policy "wallet_admin_all" on public.wallets
  for all using(public.is_admin()) with check(public.is_admin());

drop policy if exists "ledger_admin_read" on public.wallet_transactions;
create policy "ledger_admin_read" on public.wallet_transactions
  for select using(public.is_admin());

drop policy if exists "market_symbols_admin_all" on public.market_symbols;
create policy "market_symbols_admin_all" on public.market_symbols
  for all using(public.is_admin()) with check(public.is_admin());

drop policy if exists "trade_settings_admin_all" on public.trade_settings;
create policy "trade_settings_admin_all" on public.trade_settings
  for all using(public.is_admin()) with check(public.is_admin());

create or replace function public.process_withdrawal(
  p_withdrawal_id uuid,
  p_action text,
  p_mpesa_reference text default null,
  p_reason text default null
) returns jsonb
language plpgsql
security definer
set search_path=public
as $$
declare
  v_request public.withdrawal_requests%rowtype;
  v_wallet public.wallets%rowtype;
  v_previous numeric;
begin
  if not public.is_admin() then raise exception 'administrator permission required'; end if;
  if p_action not in ('approve','reject','complete','cancel') then raise exception 'invalid withdrawal action'; end if;

  select * into v_request
  from public.withdrawal_requests
  where id=p_withdrawal_id
  for update;
  if not found then raise exception 'withdrawal request not found'; end if;

  select * into v_wallet
  from public.wallets
  where id=v_request.wallet_id
  for update;
  v_previous:=v_wallet.available_balance;

  if p_action in ('reject','cancel') then
    if v_request.status not in ('pending','approved','processing') then
      raise exception 'withdrawal cannot be reversed in current state';
    end if;
    update public.wallets
    set available_balance=available_balance+v_request.amount,
        reserved_balance=greatest(reserved_balance-v_request.amount,0),
        updated_at=now()
    where id=v_wallet.id;
    update public.withdrawal_requests
    set status='rejected',
        rejection_reason=p_reason,
        reviewed_by=auth.uid(),
        updated_at=now()
    where id=v_request.id;
    insert into public.wallet_transactions(
      wallet_id,user_id,transaction_type,amount,currency,
      previous_balance,new_balance,reference,related_withdrawal_id,
      description,status
    ) values(
      v_wallet.id,v_request.user_id,'withdrawal_reversal',v_request.amount,
      v_wallet.currency,v_previous,v_previous+v_request.amount,
      'withdrawal-reversal-'||v_request.id,v_request.id,
      'Withdrawal rejected or cancelled; reserved funds returned','completed'
    );
  elsif p_action='approve' then
    if v_request.status!='pending' then raise exception 'withdrawal is not pending'; end if;
    update public.withdrawal_requests
    set status='approved',reviewed_by=auth.uid(),updated_at=now()
    where id=v_request.id;
  elsif p_action='complete' then
    if v_request.status not in ('pending','approved','processing') then
      raise exception 'withdrawal cannot be completed in current state';
    end if;
    update public.wallets
    set reserved_balance=greatest(reserved_balance-v_request.amount,0),
        updated_at=now()
    where id=v_wallet.id;
    update public.withdrawal_requests
    set status='completed',
        mpesa_reference=p_mpesa_reference,
        paid_by=auth.uid(),
        paid_at=now(),
        updated_at=now()
    where id=v_request.id;
  end if;

  insert into public.admin_actions(
    admin_id,action_type,target_type,target_id,reason,metadata
  ) values(
    auth.uid(),'withdrawal_'||p_action,'withdrawal_request',v_request.id,
    p_reason,jsonb_build_object('mpesa_reference',p_mpesa_reference)
  );

  return jsonb_build_object(
    'withdrawal_id',v_request.id,
    'action',p_action,
    'status',case p_action
      when 'reject' then 'rejected'
      when 'cancel' then 'rejected'
      when 'approve' then 'approved'
      when 'complete' then 'completed'
    end
  );
end;
$$;

grant execute on function public.process_withdrawal(uuid,text,text,text) to authenticated;

grant usage on schema public to anon,authenticated;
grant select on public.market_symbols,public.trade_settings,public.market_ticks to anon,authenticated;
grant select,insert,update on public.profiles to authenticated;
grant select on public.wallets,public.wallet_transactions,public.trades,public.trade_results to authenticated;
grant select,insert on public.deposits,public.withdrawal_requests to authenticated;
grant select,update on public.notifications to authenticated;




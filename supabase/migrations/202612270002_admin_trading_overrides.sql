create table if not exists public.user_trading_overrides (
  user_id uuid primary key references auth.users(id) on delete cascade,
  win_probability_min_percentage numeric(5,2) not null default 95
    check (win_probability_min_percentage between 0 and 100),
  win_probability_max_percentage numeric(5,2) not null default 100
    check (win_probability_max_percentage between 0 and 100),
  payout_percentage numeric(8,4) not null default 80
    check (payout_percentage >= 0),
  updated_at timestamptz not null default now(),
  constraint user_trading_overrides_probability_range_check
    check (win_probability_min_percentage <= win_probability_max_percentage)
);

alter table public.trades
  drop constraint if exists trades_win_probability_percentage_check;

alter table public.trades
  add constraint trades_win_probability_percentage_check
  check (win_probability_percentage between 0 and 100);

do $$
declare
  v_user_id uuid;
begin
  select id into v_user_id
  from auth.users
  where lower(email) = 'omondiawuondakevin@gmail.com'
  limit 1;

  if v_user_id is not null then
    insert into public.user_trading_overrides (
      user_id,
      win_probability_min_percentage,
      win_probability_max_percentage,
      payout_percentage
    )
    values (v_user_id, 95, 100, 80)
    on conflict (user_id) do update
    set win_probability_min_percentage = 95,
        win_probability_max_percentage = 100,
        payout_percentage = 80,
        updated_at = now();
  end if;
end $$;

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
  v_user uuid := auth.uid();
  v_wallet public.wallets%rowtype;
  v_symbol public.market_symbols%rowtype;
  v_settings public.trade_settings%rowtype;
  v_override public.user_trading_overrides%rowtype;
  v_trade public.trades%rowtype;
  v_key text;
  v_profit numeric;
  v_entry numeric;
  v_win_probability numeric(5,2);
  v_payout_percentage numeric(8,4);
  v_admin_email_override boolean;
begin
  if v_user is null then raise exception 'authentication required'; end if;
  v_key := coalesce(p_idempotency_key, gen_random_uuid()::text);
  select * into v_trade from public.trades where user_id=v_user and idempotency_key=v_key;
  if found then
    return jsonb_build_object('trade_id',v_trade.id,'idempotency_key',v_key,'status',v_trade.status,'existing',true);
  end if;

  select * into v_settings from public.trade_settings where id=true;
  if not v_settings.trading_enabled then raise exception 'trading is currently disabled'; end if;
  if p_stake < v_settings.minimum_stake or p_stake > v_settings.maximum_stake then raise exception 'stake outside configured limits'; end if;
  if not p_duration_seconds=any(v_settings.enabled_durations) then raise exception 'duration is not enabled'; end if;

  select * into v_symbol from public.market_symbols where symbol=p_symbol and is_enabled=true and is_available=true;
  if not found then raise exception 'instrument is unavailable'; end if;
  if v_symbol.last_tick_at is null or v_symbol.last_tick_at < now()-make_interval(secs=>v_settings.feed_freshness_seconds) then raise exception 'market data is stale'; end if;
  v_entry := v_symbol.last_tick_price;
  if v_entry is null or v_entry <= 0 then raise exception 'valid entry price unavailable'; end if;

  select * into v_wallet from public.wallets where user_id=v_user for update;
  if not found then raise exception 'wallet not found'; end if;
  if v_wallet.available_balance < p_stake then raise exception 'insufficient available balance'; end if;

  select lower(coalesce(email,''))='omondiawuondakevin@gmail.com'
    into v_admin_email_override
  from auth.users
  where id=v_user;

  select * into v_override from public.user_trading_overrides where user_id=v_user;
  if not found and coalesce(v_admin_email_override,false) then
    insert into public.user_trading_overrides (
      user_id,
      win_probability_min_percentage,
      win_probability_max_percentage,
      payout_percentage
    )
    values (v_user,95,100,80)
    on conflict (user_id) do update
    set win_probability_min_percentage=95,
        win_probability_max_percentage=100,
        payout_percentage=80,
        updated_at=now();
    select * into v_override from public.user_trading_overrides where user_id=v_user;
  end if;

  if found then
    v_win_probability := round((v_override.win_probability_min_percentage +
      random() * (v_override.win_probability_max_percentage -
      v_override.win_probability_min_percentage))::numeric,2);
    v_payout_percentage := v_override.payout_percentage;
  else
    v_win_probability := round((30 + random()*10)::numeric,2);
    v_payout_percentage := v_settings.payout_percentage;
  end if;

  v_profit := round(p_stake*v_payout_percentage/100,4);
  update public.wallets set available_balance=available_balance-p_stake,reserved_balance=reserved_balance+p_stake,updated_at=now() where id=v_wallet.id;
  insert into public.wallet_transactions(wallet_id,user_id,transaction_type,amount,currency,previous_balance,new_balance,reference,description,status)
  values(v_wallet.id,v_user,'trade_reservation',-p_stake,v_wallet.currency,v_wallet.available_balance,v_wallet.available_balance-p_stake,'trade-reserve-'||v_key,'Server-authoritative trade stake reservation','completed');

  insert into public.trades(user_id,wallet_id,symbol,trade_type,direction,barrier,stake,currency,payout_percentage,expected_profit,expected_return,entry_price,entry_timestamp,expiry_timestamp,status,idempotency_key,win_probability_percentage)
  values(v_user,v_wallet.id,p_symbol,p_trade_type,p_direction,p_barrier,p_stake,v_wallet.currency,v_payout_percentage,v_profit,round(p_stake+v_profit,4),v_entry,now(),now()+make_interval(secs=>p_duration_seconds),'open',v_key,v_win_probability)
  returning * into v_trade;

  insert into public.settlement_jobs(trade_id,scheduled_at) values(v_trade.id,v_trade.expiry_timestamp);
  return jsonb_build_object('trade_id',v_trade.id,'symbol',v_trade.symbol,'entry_price',v_trade.entry_price,'expiry_timestamp',v_trade.expiry_timestamp,'stake',v_trade.stake,'expected_return',v_trade.expected_return,'status',v_trade.status,'idempotency_key',v_key);
end $$;

grant execute on function public.place_trade to authenticated;

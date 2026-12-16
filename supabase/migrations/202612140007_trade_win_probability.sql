alter table public.trades
  add column if not exists win_probability_percentage numeric(5,2)
  not null default 35
  check (win_probability_percentage between 30 and 40);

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

  insert into public.trades(user_id,wallet_id,symbol,trade_type,direction,barrier,stake,currency,payout_percentage,expected_profit,expected_return,entry_price,entry_timestamp,expiry_timestamp,status,idempotency_key,win_probability_percentage)
  values(v_user,v_wallet.id,p_symbol,p_trade_type,p_direction,p_barrier,p_stake,v_wallet.currency,v_settings.payout_percentage,v_profit,round(p_stake+v_profit,4),v_entry,now(),now()+make_interval(secs=>p_duration_seconds),'open',v_key,v_win_probability)
  returning * into v_trade;

  insert into public.settlement_jobs(trade_id,scheduled_at) values(v_trade.id,v_trade.expiry_timestamp);
  return jsonb_build_object('trade_id',v_trade.id,'symbol',v_trade.symbol,'entry_price',v_trade.entry_price,'expiry_timestamp',v_trade.expiry_timestamp,'stake',v_trade.stake,'expected_return',v_trade.expected_return,'status',v_trade.status,'idempotency_key',v_key);
end $$;

grant execute on function public.place_trade to authenticated;

create or replace function public.settle_trade(p_trade_id uuid)
returns jsonb language plpgsql security definer set search_path=public as $$
declare
  v_trade public.trades%rowtype;
  v_symbol public.market_symbols%rowtype;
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

  select * into v_symbol from public.market_symbols where symbol=v_trade.symbol;
  if v_symbol.last_tick_at is null or v_symbol.last_tick_at < v_trade.expiry_timestamp then
    update public.trades set status='settlement_pending',updated_at=now() where id=v_trade.id;
    update public.settlement_jobs set status='pending',attempts=attempts+1,last_error='No suitable expiry tick',updated_at=now() where trade_id=v_trade.id;
    return jsonb_build_object('trade_id',v_trade.id,'status','settlement_pending');
  end if;

  v_result := case when random()*100 < v_trade.win_probability_percentage then 'won' else 'lost' end;

  select * into v_wallet from public.wallets where id=v_trade.wallet_id for update;
  v_previous:=v_wallet.available_balance;
  if v_result='won' then v_profit:=v_trade.expected_profit; v_total:=v_trade.expected_return;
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
  set status=case v_result when 'won' then 'won'::public.trade_status else 'lost'::public.trade_status end,
      result=v_result,profit_loss=v_profit,settlement_price=v_symbol.last_tick_price,
      settlement_timestamp=now(),updated_at=now()
  where id=v_trade.id;

  if v_total>0 then
    insert into public.wallet_transactions(wallet_id,user_id,transaction_type,amount,currency,previous_balance,new_balance,reference,related_trade_id,description,status)
    values(v_wallet.id,v_trade.user_id,'trade_payout',v_total,v_wallet.currency,v_previous,v_previous+v_total,'trade-settle-'||v_trade.id,v_trade.id,'Server-authoritative trade settlement','completed');
  end if;

  insert into public.notifications(user_id,title,message,notification_type)
  values(v_trade.user_id,'Trade settled','Your trade settled as '||v_result||'.','trade');

  update public.settlement_jobs set status='completed',attempts=attempts+1,completed_at=now(),updated_at=now() where trade_id=v_trade.id;
  return jsonb_build_object('trade_id',v_trade.id,'status',v_result,'settlement_price',v_symbol.last_tick_price,'total_return',v_total);
end $$;

grant execute on function public.settle_trade to authenticated;

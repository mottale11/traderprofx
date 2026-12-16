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
  set status=case v_result when 'won' then 'won'::public.trade_status when 'lost' then 'lost'::public.trade_status else 'refunded'::public.trade_status end,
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

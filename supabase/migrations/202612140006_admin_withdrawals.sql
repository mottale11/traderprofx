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
grant select on public.admin_users to authenticated;
grant select on public.market_symbols,public.trade_settings,public.market_ticks to anon,authenticated;
grant select,insert,update on public.profiles to authenticated;
grant select on public.wallets,public.wallet_transactions,public.trades,public.trade_results to authenticated;
grant select,insert on public.deposits,public.withdrawal_requests to authenticated;
grant select,update on public.notifications to authenticated;

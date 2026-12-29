-- NOWPayments crypto deposit support (preserves existing M-Pesa/Daraja/PayHero flow)
alter table public.deposits
  add column if not exists provider text not null default 'mpesa',
  add column if not exists crypto_currency text,
  add column if not exists crypto_amount numeric(30,10),
  add column if not exists crypto_address text,
  add column if not exists crypto_expires_at timestamptz,
  add column if not exists external_payment_id text;

create unique index if not exists deposits_external_payment_id_unique
  on public.deposits(external_payment_id)
  where external_payment_id is not null;

create table if not exists public.crypto_payment_events (
  id uuid primary key default gen_random_uuid(),
  provider text not null default 'nowpayments',
  external_payment_id text not null,
  order_id text,
  payment_status text,
  payload jsonb not null,
  processing_status text not null default 'received',
  processed_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists crypto_payment_events_payment_id_idx
  on public.crypto_payment_events(external_payment_id, created_at desc);

alter table public.crypto_payment_events enable row level security;

create or replace function public.process_nowpayments_callback(
  p_payment_id text,
  p_order_id text,
  p_payment_status text,
  p_actually_paid numeric,
  p_pay_currency text,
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
  v_previous numeric;
  v_next_status public.deposit_status;
  v_event_id uuid;
  v_status_lower text := lower(coalesce(p_payment_status, ''));
begin
  insert into public.crypto_payment_events(
    provider, external_payment_id, order_id, payment_status, payload, processing_status
  ) values (
    'nowpayments', p_payment_id, p_order_id, v_status_lower, p_payload, 'received'
  ) returning id into v_event_id;

  select d.* into v_deposit
  from public.deposits d
  where d.external_payment_id = p_payment_id
     or (p_order_id is not null and d.id::text = p_order_id)
  order by case when d.external_payment_id = p_payment_id then 0 else 1 end
  limit 1
  for update;

  if not found then
    update public.crypto_payment_events
    set processing_status = 'deposit_not_found', processed_at = now()
    where id = v_event_id;
    return jsonb_build_object('status', 'deposit_not_found');
  end if;

  if v_deposit.status = 'completed' then
    update public.crypto_payment_events
    set processing_status = 'duplicate', processed_at = now()
    where id = v_event_id;
    return jsonb_build_object('status', 'duplicate', 'deposit_id', v_deposit.id);
  end if;

  if v_deposit.status <> 'pending' then
    update public.crypto_payment_events
    set processing_status = 'already_terminal', processed_at = now()
    where id = v_event_id;
    return jsonb_build_object('status', 'already_terminal', 'deposit_id', v_deposit.id);
  end if;

  if not coalesce(p_payment_verified, false) then
    update public.deposits
    set callback_payload = p_payload, updated_at = now()
    where id = v_deposit.id;
    update public.crypto_payment_events
    set processing_status = 'verification_pending', processed_at = now()
    where id = v_event_id;
    return jsonb_build_object('status', 'verification_pending', 'deposit_id', v_deposit.id);
  end if;

  if v_status_lower in ('failed', 'refunded', 'expired') then
    v_next_status := case
      when v_status_lower = 'expired' then 'expired'::public.deposit_status
      else 'failed'::public.deposit_status
    end;
    update public.deposits
    set status = v_next_status,
        failure_reason = case
          when v_status_lower = 'expired' then 'Crypto deposit invoice expired.'
          when v_status_lower = 'refunded' then 'Crypto deposit was refunded.'
          else 'Crypto deposit failed.'
        end,
        callback_payload = p_payload,
        updated_at = now()
    where id = v_deposit.id;
    update public.crypto_payment_events
    set processing_status = v_next_status::text, processed_at = now()
    where id = v_event_id;
    return jsonb_build_object('status', v_next_status, 'deposit_id', v_deposit.id);
  end if;

  if v_status_lower <> 'finished' then
    update public.deposits
    set callback_payload = p_payload,
        failure_reason = case
          when v_status_lower = 'partially_paid' then 'Partial payment received. Awaiting remaining balance.'
          else null
        end,
        updated_at = now()
    where id = v_deposit.id;
    update public.crypto_payment_events
    set processing_status = 'pending_' || coalesce(nullif(v_status_lower, ''), 'waiting'),
        processed_at = now()
    where id = v_event_id;
    return jsonb_build_object('status', 'pending', 'payment_status', v_status_lower, 'deposit_id', v_deposit.id);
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
  set available_balance = available_balance + v_deposit.amount,
      updated_at = now()
  where id = v_wallet.id;

  update public.deposits
  set status = 'completed',
      mpesa_receipt_number = coalesce(mpesa_receipt_number, 'NP-' || p_payment_id),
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
    v_previous, v_previous + v_deposit.amount, 'nowpayments:' || p_payment_id,
    v_deposit.id, 'Verified NOWPayments (' || upper(coalesce(p_pay_currency, v_deposit.crypto_currency, 'CRYPTO')) || ') deposit', 'completed'
  );

  insert into public.notifications(user_id, title, message, notification_type)
  values (
    v_deposit.user_id,
    'Deposit completed',
    'Your crypto deposit was verified and credited to your USD wallet.',
    'deposit'
  );

  update public.crypto_payment_events
  set processing_status = 'processed', processed_at = now()
  where id = v_event_id;

  return jsonb_build_object(
    'status', 'completed',
    'deposit_id', v_deposit.id,
    'amount', v_deposit.amount,
    'receipt_number', 'NP-' || p_payment_id
  );
end;
$$;

revoke all on function public.process_nowpayments_callback(text, text, text, numeric, text, boolean, jsonb)
  from public, anon, authenticated;
grant execute on function public.process_nowpayments_callback(text, text, text, numeric, text, boolean, jsonb)
  to service_role;

grant usage on schema public to service_role;
grant all privileges on table public.crypto_payment_events to service_role;

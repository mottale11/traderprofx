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

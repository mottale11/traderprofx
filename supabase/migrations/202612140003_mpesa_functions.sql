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

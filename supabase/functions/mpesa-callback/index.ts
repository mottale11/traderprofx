import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { queryStkPushStatus, readMpesaConfig } from "../_shared/mpesa.ts";
import {
  isPayheroCallbackPayload,
  parsePayheroCallback,
  queryPayheroTransactionStatus,
  readPayheroConfig,
} from "../_shared/payhero.ts";

function acknowledgement(resultCode = 0, resultDesc = "Accepted"): Response {
  return Response.json({ ResultCode: resultCode, ResultDesc: resultDesc });
}

async function handlePayheroCallback(
  admin: ReturnType<typeof createClient>,
  payload: Record<string, unknown>,
): Promise<Response> {
  const parsed = parsePayheroCallback(payload);
  if (!parsed.checkoutRequestId && !parsed.payheroReference && !parsed.externalReference) {
    console.warn(JSON.stringify({ event: "payhero_callback_rejected", category: "invalid_payload" }));
    return acknowledgement(1, "Invalid callback payload");
  }

  let deposit: { id: string; checkout_request_id: string | null; merchant_request_id: string | null } | null = null;
  if (parsed.checkoutRequestId) {
    const { data, error } = await admin
      .from("deposits")
      .select("id,checkout_request_id,merchant_request_id")
      .eq("checkout_request_id", parsed.checkoutRequestId)
      .maybeSingle();
    if (error) throw new Error("deposit_lookup_failed");
    deposit = data;
  }
  if (!deposit && parsed.payheroReference) {
    const { data, error } = await admin
      .from("deposits")
      .select("id,checkout_request_id,merchant_request_id")
      .eq("merchant_request_id", parsed.payheroReference)
      .maybeSingle();
    if (error) throw new Error("deposit_lookup_failed");
    deposit = data;
  }
  if (!deposit && parsed.externalReference) {
    const { data: reqRow, error: reqError } = await admin
      .from("mpesa_payment_requests")
      .select("deposit_id")
      .eq("request_payload->>AccountReference", parsed.externalReference)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (reqError) throw new Error("deposit_lookup_failed");
    if (reqRow?.deposit_id) {
      const { data, error } = await admin
        .from("deposits")
        .select("id,checkout_request_id,merchant_request_id")
        .eq("id", reqRow.deposit_id)
        .maybeSingle();
      if (error) throw new Error("deposit_lookup_failed");
      deposit = data;
    }
  }

  if (!deposit || !deposit.checkout_request_id || !deposit.merchant_request_id) {
    console.warn(JSON.stringify({ event: "payhero_callback_rejected", category: "unknown_checkout" }));
    return acknowledgement();
  }

  const { data: paymentRequest } = await admin
    .from("mpesa_payment_requests")
    .select("response_payload")
    .eq("deposit_id", deposit.id)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  const storedPayheroRef =
    typeof paymentRequest?.response_payload?.reference === "string" &&
    paymentRequest.response_payload.reference.trim()
      ? paymentRequest.response_payload.reference.trim()
      : deposit.merchant_request_id;

  let paymentVerified = false;
  let receiptNumber = parsed.receiptNumber;
  try {
    const config = readPayheroConfig();
    for (let attempt = 0; attempt < 2 && !paymentVerified; attempt += 1) {
      if (attempt > 0) await new Promise((resolve) => setTimeout(resolve, 2000));
      const { ok, data: query } = await queryPayheroTransactionStatus(config, storedPayheroRef);
      const status = typeof query.status === "string" ? query.status.trim().toUpperCase() : "";
      if (ok && status === "SUCCESS" && query.success === true && parsed.resultCode === 0) {
        paymentVerified = true;
        if (!receiptNumber) {
          const ref =
            typeof query.provider_reference === "string" && query.provider_reference.trim()
              ? query.provider_reference.trim()
              : typeof query.third_party_reference === "string" && query.third_party_reference.trim()
                ? query.third_party_reference.trim()
                : null;
          receiptNumber = ref;
        }
      } else if (ok && status === "FAILED" && parsed.resultCode !== 0) {
        paymentVerified = true;
      }
    }
  } catch {
    paymentVerified = false;
  }

  const { data: processing, error: processingError } = await admin.rpc("process_mpesa_callback", {
    p_checkout_request_id: deposit.checkout_request_id,
    p_merchant_request_id: deposit.merchant_request_id,
    p_result_code: parsed.resultCode,
    p_result_desc: parsed.resultDesc,
    p_receipt_number: receiptNumber,
    p_paid_amount: parsed.paidAmount,
    p_paid_phone: parsed.paidPhone,
    p_payment_verified: paymentVerified,
    p_payload: payload,
  });
  if (processingError) throw new Error("callback_database_update_failed");

  console.info(JSON.stringify({
    event: "payhero_callback_processed",
    deposit_id: deposit.id,
    status: processing?.status ?? "unknown",
    payment_verified: paymentVerified,
  }));
  return acknowledgement();
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return acknowledgement(1, "POST required");

  try {
    const payload = await req.json();

    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!supabaseUrl || !serviceRoleKey) {
      console.error(JSON.stringify({ event: "mpesa_callback_error", category: "missing_database_config" }));
      return new Response("Callback processing unavailable", { status: 500 });
    }
    const admin = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    if (isPayheroCallbackPayload(payload)) {
      return await handlePayheroCallback(admin, payload);
    }

    // Safaricom Daraja callback handling
    const callback = payload?.Body?.stkCallback;
    const checkoutRequestId = callback?.CheckoutRequestID;
    const merchantRequestId = callback?.MerchantRequestID;
    const resultCode = Number(callback?.ResultCode);
    const resultDesc = typeof callback?.ResultDesc === "string"
      ? callback.ResultDesc
      : "M-Pesa payment result received.";
    if (typeof checkoutRequestId !== "string" || !checkoutRequestId ||
        typeof merchantRequestId !== "string" || !merchantRequestId ||
        !Number.isInteger(resultCode)) {
      console.warn(JSON.stringify({ event: "mpesa_callback_rejected", category: "invalid_payload" }));
      return acknowledgement(1, "Invalid callback payload");
    }

    const { data: deposit, error: lookupError } = await admin
      .from("deposits")
      .select("id,merchant_request_id,checkout_request_id")
      .eq("checkout_request_id", checkoutRequestId)
      .maybeSingle();
    if (lookupError) throw new Error("deposit_lookup_failed");
    if (!deposit || deposit.merchant_request_id !== merchantRequestId) {
      console.warn(JSON.stringify({ event: "mpesa_callback_rejected", category: deposit ? "merchant_mismatch" : "unknown_checkout" }));
      return acknowledgement();
    }

    const items = Array.isArray(callback.CallbackMetadata?.Item)
      ? callback.CallbackMetadata.Item
      : [];
    const metadata = new Map<string, unknown>(
      items
        .filter((item: unknown) => item && typeof item === "object" && "Name" in item)
        .map((item: { Name: string; Value?: unknown }) => [item.Name, item.Value]),
    );
    const receiptValue = metadata.get("MpesaReceiptNumber");
    const amountValue = metadata.get("Amount");
    const phoneValue = metadata.get("PhoneNumber");
    const receiptNumber = typeof receiptValue === "string" && receiptValue.trim()
      ? receiptValue.trim()
      : null;
    const paidAmount = typeof amountValue === "number" || typeof amountValue === "string"
      ? Number(amountValue)
      : null;
    const paidPhone = typeof phoneValue === "number" || typeof phoneValue === "string"
      ? String(phoneValue)
      : null;

    let paymentVerified = false;
    try {
      const config = readMpesaConfig();
      for (let attempt = 0; attempt < 2 && !paymentVerified; attempt += 1) {
        if (attempt > 0) await new Promise((resolve) => setTimeout(resolve, 2000));
        const { ok, data: query } = await queryStkPushStatus(config, checkoutRequestId);
        paymentVerified = ok &&
          String(query.CheckoutRequestID) === checkoutRequestId &&
          String(query.MerchantRequestID) === merchantRequestId &&
          Number(query.ResultCode) === resultCode;
      }
    } catch {
      paymentVerified = false;
    }

    const { data: processing, error: processingError } = await admin.rpc("process_mpesa_callback", {
      p_checkout_request_id: checkoutRequestId,
      p_merchant_request_id: merchantRequestId,
      p_result_code: resultCode,
      p_result_desc: resultDesc,
      p_receipt_number: receiptNumber,
      p_paid_amount: Number.isFinite(paidAmount) ? paidAmount : null,
      p_paid_phone: paidPhone,
      p_payment_verified: paymentVerified,
      p_payload: payload,
    });
    if (processingError) throw new Error("callback_database_update_failed");

    console.info(JSON.stringify({
      event: "mpesa_callback_processed",
      deposit_id: deposit.id,
      status: processing?.status ?? "unknown",
      payment_verified: paymentVerified,
    }));
    return acknowledgement();
  } catch (error) {
    const category = error instanceof Error ? error.message : "unknown_error";
    console.error(JSON.stringify({ event: "mpesa_callback_error", category }));
    return new Response("Callback processing failed", { status: 500 });
  }
});

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { corsHeadersFor, json } from "../_shared/supabase.ts";
import { queryStkPushStatus, readMpesaConfig } from "../_shared/mpesa.ts";

const DEPOSIT_COLUMNS =
  "id,status,amount,currency,mpesa_receipt_number,failure_reason,completed_at,checkout_request_id,merchant_request_id,created_at,updated_at";

async function fetchDepositById(
  client: ReturnType<typeof createClient>,
  depositId: string,
  userId: string,
) {
  return client
    .from("deposits")
    .select(DEPOSIT_COLUMNS)
    .eq("id", depositId)
    .eq("user_id", userId)
    .maybeSingle();
}

Deno.serve(async (req) => {
  const headers = corsHeadersFor(req);
  const origin = req.headers.get("Origin");
  if (req.method === "OPTIONS") {
    if (origin && !headers["Access-Control-Allow-Origin"]) {
      return new Response("Origin not allowed", { status: 403, headers });
    }
    return new Response("ok", { status: 200, headers });
  }
  if (origin && !headers["Access-Control-Allow-Origin"]) {
    return json({ error: "Origin not allowed" }, 403, req);
  }
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405, req);

  try {
    const accessToken = req.headers.get("Authorization")?.match(/^Bearer\s+(.+)$/i)?.[1];
    if (!accessToken) return json({ error: "Authentication required" }, 401, req);
    const url = Deno.env.get("SUPABASE_URL");
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
    if (!url || !anonKey) return json({ error: "Deposit status is unavailable." }, 503, req);

    const client = createClient(url, anonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { headers: { Authorization: `Bearer ${accessToken}` } },
    });
    const { data: { user }, error: authError } = await client.auth.getUser(accessToken);
    if (authError || !user) return json({ error: "Authentication required" }, 401, req);

    let body: Record<string, unknown>;
    try {
      const parsed = await req.json();
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        return json({ error: "Invalid status request." }, 400, req);
      }
      body = parsed as Record<string, unknown>;
    } catch {
      return json({ error: "Invalid status request." }, 400, req);
    }
    const depositId = body.deposit_id;
    if (depositId != null && (typeof depositId !== "string" || !/^[0-9a-f-]{36}$/i.test(depositId))) {
      return json({ error: "A valid deposit ID is required." }, 400, req);
    }

    let deposit;
    if (depositId) {
      const { data, error } = await fetchDepositById(client, depositId, user.id);
      if (error) return json({ error: "Unable to check deposit status." }, 500, req);
      deposit = data;
    } else {
      const { data, error } = await client
        .from("deposits")
        .select(DEPOSIT_COLUMNS)
        .eq("user_id", user.id)
        .eq("status", "pending")
        .order("created_at", { ascending: false })
        .limit(1);
      if (error) return json({ error: "Unable to check deposit status." }, 500, req);
      deposit = data?.[0] ?? null;
    }
    if (!deposit) return json({ error: "Deposit not found." }, 404, req);

    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (deposit.status === "pending" && serviceRoleKey && deposit.checkout_request_id) {
      const admin = createClient(url, serviceRoleKey, {
        auth: { persistSession: false, autoRefreshToken: false },
      });
      const { data: callbackRow } = await admin
        .from("mpesa_callbacks")
        .select("callback_payload,processing_status,processed_at")
        .eq("checkout_request_id", deposit.checkout_request_id)
        .maybeSingle();
      const lastAttempt = callbackRow?.processed_at
        ? new Date(callbackRow.processed_at).getTime()
        : 0;
      const shouldRetryVerification = callbackRow &&
        callbackRow.processing_status === "verification_pending" &&
        Date.now() - lastAttempt >= 30000;

      if (shouldRetryVerification) {
        await admin
          .from("mpesa_callbacks")
          .update({ processed_at: new Date().toISOString() })
          .eq("checkout_request_id", deposit.checkout_request_id)
          .eq("processing_status", "verification_pending");
        try {
          const callback = callbackRow.callback_payload?.Body?.stkCallback;
          const resultCode = Number(callback?.ResultCode);
          if (callback?.CheckoutRequestID === deposit.checkout_request_id &&
              callback?.MerchantRequestID === deposit.merchant_request_id &&
              Number.isInteger(resultCode)) {
            const config = readMpesaConfig();
            const { ok: queryOk, data: queryResult } = await queryStkPushStatus(
              config,
              deposit.checkout_request_id,
            );
            const verified = queryOk &&
              String(queryResult.CheckoutRequestID) === deposit.checkout_request_id &&
              String(queryResult.MerchantRequestID) === deposit.merchant_request_id &&
              Number(queryResult.ResultCode) === resultCode;
            if (verified) {
              const items = Array.isArray(callback.CallbackMetadata?.Item)
                ? callback.CallbackMetadata.Item
                : [];
              const metadata = new Map<string, unknown>(
                items
                  .filter((item: unknown) => item && typeof item === "object" && "Name" in item)
                  .map((item: { Name: string; Value?: unknown }) => [item.Name, item.Value]),
              );
              const { error: processingError } = await admin.rpc("process_mpesa_callback", {
                p_checkout_request_id: deposit.checkout_request_id,
                p_merchant_request_id: deposit.merchant_request_id,
                p_result_code: resultCode,
                p_result_desc: String(callback.ResultDesc ?? "M-Pesa payment result received."),
                p_receipt_number: metadata.get("MpesaReceiptNumber") == null
                  ? null
                  : String(metadata.get("MpesaReceiptNumber")),
                p_paid_amount: Number.isFinite(Number(metadata.get("Amount")))
                  ? Number(metadata.get("Amount"))
                  : null,
                p_paid_phone: metadata.get("PhoneNumber") == null
                  ? null
                  : String(metadata.get("PhoneNumber")),
                p_payment_verified: true,
                p_payload: callbackRow.callback_payload,
              });
              if (processingError) {
                console.error(JSON.stringify({ event: "mpesa_status_reconciliation_error", deposit_id: deposit.id }));
              } else {
                const { data: refreshed } = await fetchDepositById(client, deposit.id, user.id);
                if (refreshed) deposit = refreshed;
              }
            }
          }
        } catch {
          // Keep the deposit pending; a later authenticated status check can retry verification.
        }
      } else if (!callbackRow && deposit.merchant_request_id) {
        const createdAgeMs = Date.now() - new Date(deposit.created_at).getTime();
        const lastUpdatedMs = Date.now() - new Date(deposit.updated_at).getTime();
        if (createdAgeMs >= 90_000 && lastUpdatedMs >= 30_000) {
          await admin.from("deposits").update({ updated_at: new Date().toISOString() }).eq("id", deposit.id);
          try {
            const config = readMpesaConfig();
            const { ok: queryOk, data: queryResult } = await queryStkPushStatus(
              config,
              deposit.checkout_request_id,
            );
            const resultCode = Number(queryResult.ResultCode);
            if (queryOk && Number.isInteger(resultCode) && resultCode !== 0 &&
                String(queryResult.CheckoutRequestID) === deposit.checkout_request_id) {
              const { error: terminalError } = await admin.rpc("process_mpesa_callback", {
                p_checkout_request_id: deposit.checkout_request_id,
                p_merchant_request_id: deposit.merchant_request_id,
                p_result_code: resultCode,
                p_result_desc: typeof queryResult.ResultDesc === "string"
                  ? queryResult.ResultDesc
                  : "M-Pesa payment was not completed.",
                p_receipt_number: null,
                p_paid_amount: null,
                p_paid_phone: null,
                p_payment_verified: true,
                p_payload: queryResult,
              });
              if (!terminalError) {
                const { data: refreshed } = await fetchDepositById(client, deposit.id, user.id);
                if (refreshed) deposit = refreshed;
              }
            }
          } catch {
            // Keep pending until Safaricom delivers callback or next status poll.
          }
        }
      }
    } else if (deposit.status === "pending" && serviceRoleKey && !deposit.checkout_request_id) {
      const createdAgeMs = Date.now() - new Date(deposit.created_at).getTime();
      if (createdAgeMs >= 60_000) {
        const admin = createClient(url, serviceRoleKey, {
          auth: { persistSession: false, autoRefreshToken: false },
        });
        await admin
          .from("deposits")
          .update({ status: "failed", failure_reason: "M-Pesa prompt did not start." })
          .eq("id", deposit.id)
          .eq("status", "pending");
        const { data: refreshed } = await fetchDepositById(client, deposit.id, user.id);
        if (refreshed) deposit = refreshed;
      }
    }

    let amountKes: number | null = null;
    if (serviceRoleKey) {
      const admin = createClient(url, serviceRoleKey, {
        auth: { persistSession: false, autoRefreshToken: false },
      });
      const { data: paymentRequest } = await admin
        .from("mpesa_payment_requests")
        .select("request_payload")
        .eq("deposit_id", deposit.id)
        .eq("user_id", user.id)
        .maybeSingle();
      const value = Number(paymentRequest?.request_payload?.Amount);
      if (Number.isFinite(value)) amountKes = value;
    }

    return json({
      deposit_id: deposit.id,
      status: deposit.status,
      amount: deposit.amount,
      currency: deposit.currency,
      receipt_number: deposit.mpesa_receipt_number,
      failure_reason: deposit.failure_reason,
      completed_at: deposit.completed_at,
      amount_kes: amountKes,
    }, 200, req);
  } catch {
    return json({ error: "Unable to check deposit status." }, 500, req);
  }
});

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { corsHeadersFor, json } from "../_shared/supabase.ts";
import {
  getNowpaymentsPaymentStatus,
  readNowpaymentsConfig,
} from "../_shared/nowpayments.ts";

const CRYPTO_DEPOSIT_COLUMNS =
  "id,status,amount,currency,mpesa_receipt_number,failure_reason,completed_at,external_payment_id,crypto_address,crypto_amount,crypto_currency,crypto_expires_at,callback_payload,created_at,updated_at";

async function fetchCryptoDeposit(
  client: ReturnType<typeof createClient>,
  userId: string,
  depositId?: string,
) {
  let query = client
    .from("deposits")
    .select(CRYPTO_DEPOSIT_COLUMNS)
    .eq("user_id", userId)
    .eq("provider", "nowpayments");
  if (depositId) {
    query = query.eq("id", depositId);
  } else {
    query = query.eq("status", "pending").order("created_at", { ascending: false }).limit(1);
  }
  return query.maybeSingle();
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

    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!supabaseUrl || !anonKey) {
      return json({ error: "Crypto deposit status is unavailable." }, 503, req);
    }

    const userClient = createClient(supabaseUrl, anonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { headers: { Authorization: `Bearer ${accessToken}` } },
    });
    const { data: { user }, error: authError } = await userClient.auth.getUser(accessToken);
    if (authError || !user) return json({ error: "Authentication required" }, 401, req);

    let body: Record<string, unknown> = {};
    try {
      const parsed = await req.json();
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        body = parsed as Record<string, unknown>;
      }
    } catch {
      body = {};
    }

    const depositId = typeof body.deposit_id === "string" ? body.deposit_id.trim() : undefined;
    if (depositId && !/^[0-9a-f-]{36}$/i.test(depositId)) {
      return json({ error: "A valid deposit ID is required." }, 400, req);
    }

    let { data: deposit, error: fetchError } = await fetchCryptoDeposit(userClient, user.id, depositId);
    if (fetchError) return json({ error: "Unable to check crypto deposit status." }, 500, req);
    if (!deposit) return json({ error: "Crypto deposit not found." }, 404, req);

    let paymentStatus = typeof deposit.callback_payload?.payment_status === "string"
      ? deposit.callback_payload.payment_status.toLowerCase()
      : deposit.status === "completed"
        ? "finished"
        : "waiting";

    if (deposit.status === "pending" && deposit.external_payment_id && serviceRoleKey) {
      const lastUpdatedMs = Date.now() - new Date(deposit.updated_at).getTime();
      if (lastUpdatedMs >= 10_000) {
        const admin = createClient(supabaseUrl, serviceRoleKey, {
          auth: { persistSession: false, autoRefreshToken: false },
        });
        await admin
          .from("deposits")
          .update({ updated_at: new Date().toISOString() })
          .eq("id", deposit.id);

        try {
          const config = readNowpaymentsConfig(false);
          const check = await getNowpaymentsPaymentStatus(config, deposit.external_payment_id);
          if (check.ok && String(check.data.payment_id) === String(deposit.external_payment_id)) {
            const liveStatus = typeof check.data.payment_status === "string"
              ? check.data.payment_status.trim().toLowerCase()
              : paymentStatus;
            paymentStatus = liveStatus;
            const actuallyPaidNum = Number(check.data.actually_paid);
            await admin.rpc("process_nowpayments_callback", {
              p_payment_id: String(deposit.external_payment_id),
              p_order_id: deposit.id,
              p_payment_status: liveStatus,
              p_actually_paid: Number.isFinite(actuallyPaidNum) ? actuallyPaidNum : null,
              p_pay_currency: typeof check.data.pay_currency === "string"
                ? check.data.pay_currency.toLowerCase()
                : deposit.crypto_currency,
              p_payment_verified: true,
              p_payload: check.data,
            });
            const { data: refreshed } = await fetchCryptoDeposit(userClient, user.id, deposit.id);
            if (refreshed) deposit = refreshed;
          }
        } catch {
          // Keep current status until next poll or IPN callback.
        }
      }
    }

    return json({
      deposit_id: deposit.id,
      payment_id: deposit.external_payment_id,
      status: deposit.status,
      payment_status: paymentStatus,
      amount_usd: Number(deposit.amount),
      pay_amount: deposit.crypto_amount != null ? Number(deposit.crypto_amount) : null,
      pay_currency: deposit.crypto_currency,
      pay_address: deposit.crypto_address,
      expires_at: deposit.crypto_expires_at,
      receipt_number: deposit.mpesa_receipt_number,
      failure_reason: deposit.failure_reason,
      completed_at: deposit.completed_at,
    }, 200, req);
  } catch {
    return json({ error: "Unable to check crypto deposit status." }, 500, req);
  }
});

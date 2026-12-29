import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { corsHeadersFor, json } from "../_shared/supabase.ts";
import {
  createNowpaymentsPayment,
  getNowpaymentsMinAmount,
  readNowpaymentsConfig,
  SUPPORTED_CRYPTO_CODES,
} from "../_shared/nowpayments.ts";

const MIN_CRYPTO_DEPOSIT_USD = 10;
const MAX_CRYPTO_DEPOSIT_USD = 50000;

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

  let depositId: string | null = null;
  let adminClient: ReturnType<typeof createClient> | null = null;
  let paymentCreated = false;

  try {
    const accessToken = req.headers.get("Authorization")?.match(/^Bearer\s+(.+)$/i)?.[1];
    if (!accessToken) return json({ error: "Authentication required" }, 401, req);

    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!supabaseUrl || !anonKey || !serviceRoleKey) {
      return json({ error: "Crypto deposit service is not configured." }, 503, req);
    }

    const userClient = createClient(supabaseUrl, anonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { headers: { Authorization: `Bearer ${accessToken}` } },
    });
    const { data: { user }, error: authError } = await userClient.auth.getUser(accessToken);
    if (authError || !user) return json({ error: "Authentication required" }, 401, req);

    let body: Record<string, unknown>;
    try {
      const parsed = await req.json();
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        return json({ error: "Invalid crypto deposit request." }, 400, req);
      }
      body = parsed as Record<string, unknown>;
    } catch {
      return json({ error: "Invalid crypto deposit request." }, 400, req);
    }

    const amount = Number(body.amount);
    if (!Number.isFinite(amount) || amount < MIN_CRYPTO_DEPOSIT_USD || amount > MAX_CRYPTO_DEPOSIT_USD) {
      return json({ error: "Crypto deposit amount must be between $10 and $50,000 USD." }, 400, req);
    }
    const amountUsd = Number(amount.toFixed(2));

    const payCurrency = typeof body.pay_currency === "string"
      ? body.pay_currency.trim().toLowerCase()
      : "usdttrc20";
    if (!SUPPORTED_CRYPTO_CODES.has(payCurrency)) {
      return json({ error: "Selected cryptocurrency is not supported." }, 400, req);
    }

    const idempotencyKey = req.headers.get("x-idempotency-key")?.trim();
    if (!idempotencyKey || !/^[A-Za-z0-9_-]{16,100}$/.test(idempotencyKey)) {
      return json({ error: "A valid deposit request key is required." }, 400, req);
    }

    let config;
    try {
      config = readNowpaymentsConfig(true);
    } catch (error) {
      const message = error instanceof Error ? error.message : "invalid_config";
      const missing = message.match(/^missing_config:(.+)$/)?.[1];
      console.error(JSON.stringify({ event: "nowpayments_config_error", missing: missing ?? "invalid" }));
      return json({
        error: missing
          ? `Crypto deposit service is missing server settings: ${missing}.`
          : "Crypto deposit service configuration is invalid.",
      }, 503, req);
    }

    const admin = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    adminClient = admin;

    const { data: existing, error: existingError } = await admin
      .from("deposits")
      .select("id,status,amount,currency,external_payment_id,crypto_address,crypto_amount,crypto_currency,crypto_expires_at")
      .eq("user_id", user.id)
      .eq("idempotency_key", idempotencyKey)
      .maybeSingle();
    if (existingError) throw new Error("database_lookup_failed");
    if (existing) {
      if (existing.status === "pending" && existing.external_payment_id && existing.crypto_address) {
        return json({
          deposit_id: existing.id,
          payment_id: existing.external_payment_id,
          pay_address: existing.crypto_address,
          pay_amount: Number(existing.crypto_amount),
          pay_currency: existing.crypto_currency,
          amount_usd: Number(existing.amount),
          expires_at: existing.crypto_expires_at,
          payment_status: "waiting",
          status: "pending",
        }, 200, req);
      }
      return json({ error: "This deposit request has already been processed." }, 409, req);
    }

    // Check dynamic NOWPayments minimum for the chosen coin
    const minCheck = await getNowpaymentsMinAmount(config, payCurrency);
    if (minCheck.ok && minCheck.minUsd != null && amountUsd < Math.ceil(minCheck.minUsd)) {
      return json({
        error: `Minimum deposit for ${payCurrency.toUpperCase()} is currently $${Math.ceil(minCheck.minUsd)} USD.`,
      }, 400, req);
    }

    const { data: wallet, error: walletError } = await admin
      .from("wallets")
      .select("id,currency")
      .eq("user_id", user.id)
      .maybeSingle();
    if (walletError || !wallet) return json({ error: "Real wallet not found." }, 404, req);
    if (wallet.currency !== "USD") {
      return json({ error: "Crypto deposits are currently configured for USD wallets only." }, 409, req);
    }

    const { data: deposit, error: insertError } = await admin
      .from("deposits")
      .insert({
        user_id: user.id,
        wallet_id: wallet.id,
        amount: amountUsd,
        currency: wallet.currency,
        payment_method: "Crypto",
        provider: "nowpayments",
        crypto_currency: payCurrency,
        idempotency_key: idempotencyKey,
        status: "pending",
      })
      .select("id")
      .single();
    if (insertError || !deposit) {
      throw new Error("deposit_insert_failed");
    }
    depositId = deposit.id;

    const paymentRes = await createNowpaymentsPayment(config, {
      priceAmountUsd: amountUsd,
      payCurrency,
      orderId: deposit.id,
      orderDescription: `Traderprofx wallet deposit ($${amountUsd.toFixed(2)} USD)`,
    });
    const npData = paymentRes.data;
    const paymentId = npData.payment_id != null ? String(npData.payment_id) : null;
    const payAddress = typeof npData.pay_address === "string" && npData.pay_address.trim()
      ? npData.pay_address.trim()
      : null;
    const payAmount = Number(npData.pay_amount);
    const expiresAt = typeof npData.expiration_estimate_date === "string" && npData.expiration_estimate_date.trim()
      ? npData.expiration_estimate_date.trim()
      : null;
    const paymentStatus = typeof npData.payment_status === "string"
      ? npData.payment_status.trim().toLowerCase()
      : "waiting";

    if (!paymentRes.ok || !paymentId || !payAddress || !Number.isFinite(payAmount) || payAmount <= 0) {
      await admin.from("deposits").update({
        status: "failed",
        failure_reason: "NOWPayments could not create the deposit address.",
        callback_payload: npData,
      }).eq("id", deposit.id);
      const npMessage = typeof npData.message === "string"
        ? npData.message
        : "Failed to create crypto payment.";
      console.error(JSON.stringify({
        event: "nowpayments_create_failed",
        user_id: user.id,
        deposit_id: deposit.id,
        http_status: paymentRes.httpStatus,
        message: npMessage,
      }));
      return json({ error: `Crypto deposit rejected: ${npMessage}` }, 502, req);
    }

    const { error: updateError } = await admin
      .from("deposits")
      .update({
        external_payment_id: paymentId,
        crypto_address: payAddress,
        crypto_amount: payAmount,
        crypto_currency: typeof npData.pay_currency === "string" ? npData.pay_currency.toLowerCase() : payCurrency,
        crypto_expires_at: expiresAt,
        callback_payload: npData,
        updated_at: new Date().toISOString(),
      })
      .eq("id", deposit.id);
    if (updateError) throw new Error("deposit_update_failed");
    paymentCreated = true;

    console.info(JSON.stringify({
      event: "nowpayments_deposit_created",
      user_id: user.id,
      deposit_id: deposit.id,
      payment_id: paymentId,
      pay_currency: payCurrency,
    }));

    return json({
      deposit_id: deposit.id,
      payment_id: paymentId,
      pay_address: payAddress,
      pay_amount: payAmount,
      pay_currency: typeof npData.pay_currency === "string" ? npData.pay_currency.toLowerCase() : payCurrency,
      amount_usd: amountUsd,
      expires_at: expiresAt,
      payment_status: paymentStatus,
      status: "pending",
    }, 201, req);
  } catch (error) {
    const message = error instanceof Error ? error.message : "unexpected_error";
    if (adminClient && depositId && !paymentCreated) {
      await adminClient.from("deposits").update({
        status: "failed",
        failure_reason: "Unable to create NOWPayments deposit.",
      }).eq("id", depositId).eq("status", "pending");
    }
    console.error(JSON.stringify({ event: "nowpayments_initiate_error", message }));
    return json({ error: "Crypto deposit service is temporarily unavailable. Please try again later." }, 500, req);
  }
});

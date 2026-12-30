import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { corsHeadersFor, json } from "../_shared/supabase.ts";
import {
  darajaBaseUrl,
  getDarajaAccessToken,
  mpesaTimestamp,
  normalizeKenyanPhone,
  readMpesaConfig,
  readMpesaProvider,
  stkPassword,
} from "../_shared/mpesa.ts";
import {
  initiatePayheroStkPush,
  readPayheroConfig,
  toPayheroLocalPhone,
} from "../_shared/payhero.ts";

const MIN_DEPOSIT_USD = 2;
const MAX_DEPOSIT_USD = 2500;

Deno.serve(async (req) => {
  const corsHeaders = corsHeadersFor(req);
  const origin = req.headers.get("Origin");
  if (req.method === "OPTIONS") {
    if (origin && !corsHeaders["Access-Control-Allow-Origin"]) {
      return new Response("Origin not allowed", { status: 403, headers: corsHeaders });
    }
    return new Response("ok", { status: 200, headers: corsHeaders });
  }
  if (origin && !corsHeaders["Access-Control-Allow-Origin"]) {
    return json({ error: "Origin not allowed" }, 403, req);
  }
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405, req);

  let userId: string | null = null;
  let depositId: string | null = null;
  let paymentRequestId: string | null = null;
  let stkAccepted = false;
  let adminClient: ReturnType<typeof createClient> | null = null;
  try {
    const authorization = req.headers.get("Authorization") ?? "";
    const accessToken = authorization.match(/^Bearer\s+(.+)$/i)?.[1];
    if (!accessToken) return json({ error: "Authentication required" }, 401, req);

    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!supabaseUrl || !anonKey || !serviceRoleKey) {
      return json({ error: "Deposit service is not configured." }, 503, req);
    }

    const userClient = createClient(supabaseUrl, anonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { headers: { Authorization: `Bearer ${accessToken}` } },
    });
    const { data: { user }, error: authError } = await userClient.auth.getUser(accessToken);
    if (authError || !user) return json({ error: "Authentication required" }, 401, req);
    userId = user.id;

    let body: Record<string, unknown>;
    try {
      const parsed = await req.json();
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        return json({ error: "Invalid deposit request." }, 400, req);
      }
      body = parsed as Record<string, unknown>;
    } catch {
      return json({ error: "Invalid deposit request." }, 400, req);
    }

    const amount = Number(body.amount);
    if (!Number.isFinite(amount) || amount < MIN_DEPOSIT_USD || amount > MAX_DEPOSIT_USD) {
      return json({ error: "Deposit amount must be between $2 and $2,500 USD." }, 400, req);
    }
    const amountUsd = Number(amount.toFixed(2));
    const phone = normalizeKenyanPhone(body.phone_number);
    if (!phone) return json({ error: "Phone number is invalid." }, 400, req);

    const idempotencyKey = req.headers.get("x-idempotency-key")?.trim();
    if (!idempotencyKey || !/^[A-Za-z0-9_-]{16,100}$/.test(idempotencyKey)) {
      return json({ error: "A valid deposit request key is required." }, 400, req);
    }

    const admin = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    adminClient = admin;

    const { data: providerSetting } = await admin
      .from("platform_settings")
      .select("setting_value")
      .eq("setting_key", "mpesa_provider")
      .maybeSingle();
    const dbProvider = providerSetting?.setting_value?.provider;

    let provider;
    let payheroConfig: ReturnType<typeof readPayheroConfig> | null = null;
    let darajaConfig: ReturnType<typeof readMpesaConfig> | null = null;
    try {
      provider = dbProvider === "payhero" || dbProvider === "daraja"
        ? dbProvider
        : readMpesaProvider();
      if (provider === "payhero") {
        payheroConfig = readPayheroConfig();
      } else {
        darajaConfig = readMpesaConfig();
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : "invalid_config";
      const missing = message.match(/^missing_config:(.+)$/)?.[1];
      console.error(JSON.stringify({ event: "mpesa_config_error", missing: missing ?? "invalid" }));
      return json({
        error: missing ? `M-Pesa service is missing server settings: ${missing}.` : "M-Pesa service configuration is invalid.",
      }, 503, req);
    }
    const kesPerUsd = payheroConfig ? payheroConfig.kesPerUsd : darajaConfig!.kesPerUsd;
    const { data: existing, error: existingError } = await admin
      .from("deposits")
      .select("id,status,checkout_request_id,amount,currency")
      .eq("user_id", user.id)
      .eq("idempotency_key", idempotencyKey)
      .maybeSingle();
    if (existingError) throw new Error("database_lookup_failed");
    if (existing) {
      if (existing.status === "pending") {
        return json({
          deposit_id: existing.id,
          checkout_request_id: existing.checkout_request_id,
          status: "pending",
          amount_usd: existing.amount,
          amount_kes: Math.round(Number(existing.amount) * kesPerUsd),
        }, 200, req);
      }
      return json({ error: "This deposit request has already been processed." }, 409, req);
    }

    const orphanCutoff = new Date(Date.now() - 60_000).toISOString();
    await admin
      .from("deposits")
      .update({
        status: "failed",
        failure_reason: "Previous M-Pesa prompt did not start.",
      })
      .eq("user_id", user.id)
      .eq("status", "pending")
      .eq("payment_method", "M-Pesa")
      .is("checkout_request_id", null)
      .lt("created_at", orphanCutoff);

    const { data: pending } = await admin
      .from("deposits")
      .select("id,checkout_request_id,created_at")
      .eq("user_id", user.id)
      .eq("status", "pending")
      .eq("payment_method", "M-Pesa")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (pending) {
      return json({
        error: "A deposit is already pending. Check your phone or refresh its status before starting another.",
        deposit_id: pending.id,
        checkout_request_id: pending.checkout_request_id,
        status: "pending",
      }, 409, req);
    }

    const { data: wallet, error: walletError } = await admin
      .from("wallets")
      .select("id,currency")
      .eq("user_id", user.id)
      .maybeSingle();
    if (walletError || !wallet) return json({ error: "Real wallet not found." }, 404, req);
    if (wallet.currency !== "USD") {
      return json({ error: "M-Pesa deposits are currently configured for USD wallets only." }, 409, req);
    }

    const amountKes = Math.round(amountUsd * kesPerUsd);
    if (!Number.isSafeInteger(amountKes) || amountKes < 1) {
      return json({ error: "Deposit amount cannot be converted to KES." }, 400, req);
    }

    const { data: deposit, error: insertError } = await admin
      .from("deposits")
      .insert({
        user_id: user.id,
        wallet_id: wallet.id,
        amount: amountUsd,
        currency: wallet.currency,
        phone_number: phone,
        idempotency_key: idempotencyKey,
      })
      .select("id")
      .single();
    if (insertError || !deposit) {
      if (insertError?.code === "23505") {
        return json({ error: "A deposit is already pending. Check your phone or refresh its status before starting another." }, 409, req);
      }
      throw new Error("deposit_insert_failed");
    }
    depositId = deposit.id;

    const accountReference = `TPX${deposit.id.replaceAll("-", "").slice(0, 9).toUpperCase()}`;

    if (provider === "payhero" && payheroConfig) {
      const requestRecord = {
        Provider: "payhero",
        Amount: amountKes,
        PhoneNumber: phone,
        LocalPhoneNumber: toPayheroLocalPhone(phone),
        ChannelId: payheroConfig.channelId,
        AccountId: payheroConfig.accountId || undefined,
        AccountReference: accountReference,
        ExternalReference: accountReference,
        DepositId: deposit.id,
        Currency: "KES",
        WalletAmount: amountUsd,
        WalletCurrency: wallet.currency,
        ExchangeRate: payheroConfig.kesPerUsd,
      };

      const { data: paymentRequest, error: paymentRequestCreateError } = await admin
        .from("mpesa_payment_requests")
        .insert({
          user_id: user.id,
          deposit_id: deposit.id,
          request_payload: requestRecord,
          status: "pending",
        })
        .select("id")
        .single();
      if (paymentRequestCreateError || !paymentRequest) {
        await admin.from("deposits").update({ status: "failed", failure_reason: "Unable to record payment request." }).eq("id", deposit.id);
        throw new Error("payment_request_record_failed");
      }
      paymentRequestId = paymentRequest.id;

      const customerName = typeof user.user_metadata?.full_name === "string" && user.user_metadata.full_name.trim()
        ? user.user_metadata.full_name.trim()
        : (user.email ?? "Traderprofx Customer");

      const stkRes = await initiatePayheroStkPush(payheroConfig, {
        amountKes,
        phone254: phone,
        externalReference: accountReference,
        customerName,
      });
      const stk = stkRes.data;
      const payheroReference = typeof stk.reference === "string" && stk.reference.trim()
        ? stk.reference.trim()
        : null;
      const stkCheckoutId = typeof stk.CheckoutRequestID === "string" && stk.CheckoutRequestID.trim()
        ? stk.CheckoutRequestID.trim()
        : null;

      if (!stkRes.ok || stk.success === false || (!payheroReference && !stkCheckoutId)) {
        await admin.from("deposits").update({
          status: "failed",
          failure_reason: "M-Pesa rejected the STK Push request.",
        }).eq("id", deposit.id);
        await admin.from("mpesa_payment_requests").update({
          status: "failed",
          response_payload: { http_status: stkRes.httpStatus, provider: "payhero", ...stk },
        }).eq("id", paymentRequest.id);
        const payheroDescription =
          typeof stk.error_message === "string"
            ? stk.error_message
            : typeof stk.message === "string"
              ? stk.message
              : typeof stk.error === "string"
                ? stk.error
                : "PayHero rejected the STK Push.";
        console.error(JSON.stringify({
          event: "payhero_stk_rejected",
          user_id: user.id,
          deposit_id: deposit.id,
          http_status: stkRes.httpStatus,
          error_code: String(stk.error_code ?? stk.status ?? ""),
        }));
        return json({
          error: `M-Pesa STK Push rejected: ${payheroDescription}`,
          provider: "payhero",
        }, 502, req);
      }

      const checkoutRequestId = stkCheckoutId ?? payheroReference!;
      const merchantRequestId = payheroReference ?? checkoutRequestId;
      const { error: referenceSaveError } = await admin.rpc("record_mpesa_stk_response", {
        p_deposit_id: deposit.id,
        p_checkout_request_id: checkoutRequestId,
        p_merchant_request_id: merchantRequestId,
        p_response: {
          provider: "payhero",
          status: stk.status ?? "QUEUED",
          reference: payheroReference,
          CheckoutRequestID: checkoutRequestId,
        },
      });
      if (referenceSaveError) throw new Error("payment_request_record_failed");
      stkAccepted = true;

      console.info(JSON.stringify({ event: "payhero_stk_started", user_id: user.id, deposit_id: deposit.id }));
      return json({
        deposit_id: deposit.id,
        checkout_request_id: checkoutRequestId,
        payhero_reference: merchantRequestId,
        provider: "payhero",
        status: "pending",
        amount_usd: amountUsd,
        amount_kes: amountKes,
        currency: "KES",
      }, 202, req);
    }

    // Safaricom Daraja STK Push (retained for fallback when MPESA_PROVIDER=daraja)
    const config = darajaConfig!;
    const timestamp = mpesaTimestamp();
    const stkRequest = {
      BusinessShortCode: config.shortcode,
      Password: stkPassword(config, timestamp),
      Timestamp: timestamp,
      TransactionType: config.transactionType,
      Amount: amountKes,
      PartyA: phone,
      PartyB: config.partyB,
      PhoneNumber: phone,
      CallBackURL: config.callbackUrl,
      AccountReference: accountReference,
      TransactionDesc: "WalletDeposit",
    };
    const requestRecord = {
      Provider: "daraja",
      Amount: amountKes,
      PhoneNumber: phone,
      BusinessShortCode: config.shortcode,
      PartyB: config.partyB,
      TransactionType: config.transactionType,
      AccountReference: accountReference,
      DepositId: deposit.id,
      Currency: "KES",
      WalletAmount: amountUsd,
      WalletCurrency: wallet.currency,
      ExchangeRate: config.kesPerUsd,
    };

    const { data: paymentRequest, error: paymentRequestCreateError } = await admin
      .from("mpesa_payment_requests")
      .insert({
        user_id: user.id,
        deposit_id: deposit.id,
        request_payload: requestRecord,
        status: "pending",
      })
      .select("id")
      .single();
    if (paymentRequestCreateError || !paymentRequest) {
      await admin.from("deposits").update({ status: "failed", failure_reason: "Unable to record payment request." }).eq("id", deposit.id);
      throw new Error("payment_request_record_failed");
    }
    paymentRequestId = paymentRequest.id;

    const token = await getDarajaAccessToken(config);
    const stkResponse = await fetch(`${darajaBaseUrl(config)}/mpesa/stkpush/v1/processrequest`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify(stkRequest),
    });
    let stk: Record<string, unknown>;
    try {
      stk = await stkResponse.json();
    } catch {
      throw new Error("daraja_invalid_response");
    }

    if (!stkResponse.ok || String(stk.ResponseCode) !== "0" ||
        typeof stk.CheckoutRequestID !== "string" || typeof stk.MerchantRequestID !== "string") {
      await admin.from("deposits").update({
        status: "failed",
        failure_reason: "M-Pesa rejected the STK Push request.",
      }).eq("id", deposit.id);
      await admin.from("mpesa_payment_requests").update({
        status: "failed",
        response_payload: { http_status: stkResponse.status, response_code: String(stk.ResponseCode ?? "") },
      }).eq("id", paymentRequest.id);
      const darajaDescription =
        typeof stk.errorMessage === "string"
          ? stk.errorMessage
          : typeof stk.ResponseDescription === "string"
            ? stk.ResponseDescription
            : typeof stk.CustomerMessage === "string"
              ? stk.CustomerMessage
              : "Daraja rejected the STK Push.";
      console.error(JSON.stringify({
        event: "mpesa_stk_rejected",
        user_id: user.id,
        deposit_id: deposit.id,
        http_status: stkResponse.status,
        daraja_response_code: String(stk.ResponseCode ?? stk.errorCode ?? ""),
      }));
      return json({
        error: `M-Pesa STK Push rejected: ${darajaDescription}`,
        daraja_response_code: String(stk.ResponseCode ?? stk.errorCode ?? ""),
      }, 502, req);
    }

    const checkoutRequestId = stk.CheckoutRequestID;
    const merchantRequestId = stk.MerchantRequestID;
    const { error: referenceSaveError } = await admin.rpc("record_mpesa_stk_response", {
      p_deposit_id: deposit.id,
      p_checkout_request_id: checkoutRequestId,
      p_merchant_request_id: merchantRequestId,
      p_response: {
        provider: "daraja",
        ResponseCode: stk.ResponseCode,
        CheckoutRequestID: checkoutRequestId,
        MerchantRequestID: merchantRequestId,
      },
    });
    if (referenceSaveError) throw new Error("payment_request_record_failed");
    stkAccepted = true;

    console.info(JSON.stringify({ event: "mpesa_stk_started", user_id: user.id, deposit_id: deposit.id }));
    return json({
      deposit_id: deposit.id,
      checkout_request_id: checkoutRequestId,
      provider: "daraja",
      status: "pending",
      amount_usd: amountUsd,
      amount_kes: amountKes,
      currency: "KES",
    }, 202, req);
  } catch (error) {
    const message = error instanceof Error ? error.message : "unexpected_error";
    if (adminClient && depositId && !stkAccepted) {
      await adminClient.from("deposits").update({
        status: "failed",
        failure_reason: "Unable to initiate M-Pesa STK Push.",
      }).eq("id", depositId).eq("status", "pending");
      if (paymentRequestId) {
        await adminClient.from("mpesa_payment_requests").update({
          status: "failed",
          response_payload: { error: message },
        }).eq("id", paymentRequestId);
      }
    }
    if (message === "daraja_auth_failed") {
      console.error(JSON.stringify({
        event: "mpesa_initiation_error",
        category: "daraja_credentials_rejected",
        user_id: userId,
        deposit_id: depositId,
      }));
      return json({
        error: "Daraja rejected the consumer key, consumer secret, or MPESA_ENVIRONMENT. Verify the Edge Function secrets.",
      }, 502, req);
    }
    if (message === "daraja_auth_invalid_response") {
      return json({ error: "Daraja returned an invalid authentication response." }, 502, req);
    }
    const event = message.startsWith("daraja_auth") ? "daraja_auth_error" :
      message.startsWith("database") || message.includes("failed") ? "database_or_request_error" :
        "unexpected_error";
    console.error(JSON.stringify({ event: "mpesa_initiation_error", category: event, user_id: userId, deposit_id: depositId }));
    return json({ error: "M-Pesa service is temporarily unavailable. Please try again later." }, 500, req);
  }
});

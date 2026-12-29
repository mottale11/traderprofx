import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import {
  getNowpaymentsPaymentStatus,
  readNowpaymentsConfig,
  verifyNowpaymentsSignature,
} from "../_shared/nowpayments.ts";

Deno.serve(async (req) => {
  if (req.method !== "POST") {
    return Response.json({ error: "POST required" }, { status: 405 });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!supabaseUrl || !serviceRoleKey) {
      return Response.json({ error: "Database unavailable" }, { status: 500 });
    }

    let config;
    try {
      config = readNowpaymentsConfig(true);
    } catch {
      console.error(JSON.stringify({ event: "nowpayments_ipn_config_error" }));
      return Response.json({ error: "IPN not configured" }, { status: 503 });
    }

    const payload = await req.json();
    if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
      return Response.json({ error: "Invalid payload" }, { status: 400 });
    }

    const signature = req.headers.get("x-nowpayments-sig");
    const signatureValid = await verifyNowpaymentsSignature(
      payload as Record<string, unknown>,
      signature,
      config.ipnSecret,
    );
    if (!signatureValid) {
      console.warn(JSON.stringify({ event: "nowpayments_ipn_invalid_signature" }));
      return Response.json({ error: "Invalid signature" }, { status: 401 });
    }

    const body = payload as Record<string, unknown>;
    const paymentId = body.payment_id != null ? String(body.payment_id) : "";
    const orderId = typeof body.order_id === "string" ? body.order_id.trim() : null;
    const rawStatus = typeof body.payment_status === "string"
      ? body.payment_status.trim().toLowerCase()
      : "";
    const payCurrency = typeof body.pay_currency === "string"
      ? body.pay_currency.trim().toLowerCase()
      : null;
    const actuallyPaidNum = Number(body.actually_paid);
    const actuallyPaid = Number.isFinite(actuallyPaidNum) ? actuallyPaidNum : null;

    if (!paymentId) {
      return Response.json({ error: "Missing payment_id" }, { status: 400 });
    }

    // Independently verify status with NOWPayments API before updating balances
    let paymentVerified = false;
    let verifiedStatus = rawStatus;
    try {
      const check = await getNowpaymentsPaymentStatus(config, paymentId);
      if (check.ok && String(check.data.payment_id) === paymentId) {
        const apiStatus = typeof check.data.payment_status === "string"
          ? check.data.payment_status.trim().toLowerCase()
          : "";
        if (apiStatus && apiStatus === rawStatus) {
          paymentVerified = true;
          verifiedStatus = apiStatus;
        } else if (apiStatus === "finished") {
          paymentVerified = true;
          verifiedStatus = apiStatus;
        }
      }
    } catch {
      paymentVerified = false;
    }

    const admin = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const { data: result, error: rpcError } = await admin.rpc("process_nowpayments_callback", {
      p_payment_id: paymentId,
      p_order_id: orderId,
      p_payment_status: verifiedStatus,
      p_actually_paid: actuallyPaid,
      p_pay_currency: payCurrency,
      p_payment_verified: paymentVerified,
      p_payload: body,
    });
    if (rpcError) {
      console.error(JSON.stringify({ event: "nowpayments_ipn_rpc_error", payment_id: paymentId }));
      return Response.json({ error: "Callback processing failed" }, { status: 500 });
    }

    console.info(JSON.stringify({
      event: "nowpayments_ipn_processed",
      payment_id: paymentId,
      payment_status: verifiedStatus,
      payment_verified: paymentVerified,
      result_status: result?.status ?? "unknown",
    }));

    return Response.json({ ok: true, status: result?.status ?? "processed" });
  } catch (error) {
    console.error(JSON.stringify({
      event: "nowpayments_ipn_error",
      message: error instanceof Error ? error.message : "unknown_error",
    }));
    return Response.json({ error: "Callback processing failed" }, { status: 500 });
  }
});

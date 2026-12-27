import { normalizeKenyanPhone } from "./mpesa.ts";

export interface PayheroConfig {
  basicAuth: string;
  accountId: string;
  channelId: number;
  callbackUrl: string;
  kesPerUsd: number;
  baseUrl: string;
}

export interface PayheroCallbackParsed {
  checkoutRequestId: string | null;
  payheroReference: string | null;
  externalReference: string | null;
  resultCode: number;
  resultDesc: string;
  receiptNumber: string | null;
  paidAmount: number | null;
  paidPhone: string | null;
}

export function readPayheroConfig(): PayheroConfig {
  const rawBasicAuth = Deno.env.get("PAYHERO_BASIC_AUTH")?.trim();
  const username = Deno.env.get("PAYHERO_USERNAME")?.trim();
  const password = Deno.env.get("PAYHERO_PASSWORD")?.trim();

  let basicAuth = "";
  if (rawBasicAuth) {
    basicAuth = /^Basic\s+/i.test(rawBasicAuth) ? rawBasicAuth : `Basic ${rawBasicAuth}`;
  } else if (username && password) {
    basicAuth = `Basic ${btoa(`${username}:${password}`)}`;
  } else {
    throw new Error("missing_config:PAYHERO_BASIC_AUTH");
  }

  const rawChannelId = Deno.env.get("PAYHERO_CHANNEL_ID")?.trim();
  if (!rawChannelId) throw new Error("missing_config:PAYHERO_CHANNEL_ID");
  const channelId = Number(rawChannelId);
  if (!Number.isInteger(channelId) || channelId <= 0) {
    throw new Error("invalid_config:PAYHERO_CHANNEL_ID");
  }

  const callbackUrl =
    Deno.env.get("PAYHERO_CALLBACK_URL")?.trim() ||
    Deno.env.get("MPESA_CALLBACK_URL")?.trim();
  if (!callbackUrl) throw new Error("missing_config:PAYHERO_CALLBACK_URL");
  const parsedCallback = new URL(callbackUrl);
  if (parsedCallback.protocol !== "https:" || /localhost|127\.0\.0\.1/i.test(parsedCallback.hostname)) {
    throw new Error("invalid_config:PAYHERO_CALLBACK_URL");
  }

  const rawKesPerUsd = Deno.env.get("MPESA_KES_PER_USD")?.trim();
  if (!rawKesPerUsd) throw new Error("missing_config:MPESA_KES_PER_USD");
  const kesPerUsd = Number(rawKesPerUsd);
  if (!Number.isFinite(kesPerUsd) || kesPerUsd <= 0) {
    throw new Error("invalid_config:MPESA_KES_PER_USD");
  }

  return {
    basicAuth,
    accountId: Deno.env.get("PAYHERO_ACCOUNT_ID")?.trim() || "",
    channelId,
    callbackUrl,
    kesPerUsd,
    baseUrl: (Deno.env.get("PAYHERO_BASE_URL")?.trim() || "https://backend.payhero.co.ke").replace(/\/+$/, ""),
  };
}

/** PayHero expects Kenyan local format such as 07XXXXXXXX or 01XXXXXXXX. */
export function toPayheroLocalPhone(normalized254Phone: string): string {
  return normalized254Phone.startsWith("254")
    ? `0${normalized254Phone.slice(3)}`
    : normalized254Phone;
}

export async function initiatePayheroStkPush(
  config: PayheroConfig,
  params: {
    amountKes: number;
    phone254: string;
    externalReference: string;
    customerName?: string;
  },
): Promise<{ ok: boolean; httpStatus: number; data: Record<string, unknown> }> {
  const payload: Record<string, unknown> = {
    amount: Math.round(params.amountKes),
    phone_number: toPayheroLocalPhone(params.phone254),
    channel_id: config.channelId,
    provider: "m-pesa",
    external_reference: params.externalReference,
    callback_url: config.callbackUrl,
  };
  if (params.customerName?.trim()) {
    payload.customer_name = params.customerName.trim().slice(0, 60);
  }

  const response = await fetch(`${config.baseUrl}/api/v2/payments`, {
    method: "POST",
    headers: {
      Authorization: config.basicAuth,
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify(payload),
  });

  let data: Record<string, unknown> = {};
  try {
    data = await response.json();
  } catch {
    data = {};
  }
  return { ok: response.ok, httpStatus: response.status, data };
}

export async function queryPayheroTransactionStatus(
  config: PayheroConfig,
  reference: string,
): Promise<{ ok: boolean; httpStatus: number; data: Record<string, unknown> }> {
  const url = `${config.baseUrl}/api/v2/transaction-status?reference=${encodeURIComponent(reference)}`;
  const response = await fetch(url, {
    method: "GET",
    headers: {
      Authorization: config.basicAuth,
      Accept: "application/json",
    },
  });

  let data: Record<string, unknown> = {};
  try {
    data = await response.json();
  } catch {
    data = {};
  }
  return { ok: response.ok, httpStatus: response.status, data };
}

export function isPayheroCallbackPayload(payload: unknown): payload is Record<string, unknown> {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) return false;
  const obj = payload as Record<string, unknown>;
  if (obj.Body && typeof obj.Body === "object" && "stkCallback" in (obj.Body as Record<string, unknown>)) {
    return false;
  }
  return (
    (obj.response != null && typeof obj.response === "object") ||
    typeof obj.status === "boolean" ||
    "forward_url" in obj
  );
}

function nonEmptyString(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

export function parsePayheroCallback(payload: Record<string, unknown>): PayheroCallbackParsed {
  const response = (
    payload.response && typeof payload.response === "object" && !Array.isArray(payload.response)
      ? payload.response
      : payload
  ) as Record<string, unknown>;

  const checkoutRequestId = nonEmptyString(response.CheckoutRequestID);
  const payheroReference =
    nonEmptyString(response.Transaction_Reference) ??
    nonEmptyString(response.Reference) ??
    nonEmptyString(payload.reference);
  const externalReference =
    nonEmptyString(response.ExternalReference) ??
    nonEmptyString(response.User_Reference);

  const rawResultCode = response.ResultCode;
  const statusStr = nonEmptyString(response.Status) ?? nonEmptyString(response.status);
  let resultCode: number;
  if (rawResultCode !== undefined && rawResultCode !== null && rawResultCode !== "" && Number.isInteger(Number(rawResultCode))) {
    resultCode = Number(rawResultCode);
  } else if (typeof payload.status === "boolean") {
    resultCode = payload.status ? 0 : 1;
  } else if (statusStr && /^(success|completed)$/i.test(statusStr)) {
    resultCode = 0;
  } else {
    resultCode = 1;
  }

  const resultDesc =
    nonEmptyString(response.ResultDesc) ??
    nonEmptyString(response.message) ??
    nonEmptyString(payload.message) ??
    (resultCode === 0 ? "Payment completed successfully." : "M-Pesa payment was not completed.");

  const receiptNumber =
    nonEmptyString(response.MpesaReceiptNumber) ??
    nonEmptyString(response.MPESA_Reference) ??
    nonEmptyString(response.provider_reference) ??
    nonEmptyString(response.third_party_reference);

  const rawAmount = response.Amount ?? response.amount;
  const parsedAmount = rawAmount !== undefined && rawAmount !== null && rawAmount !== "" ? Number(rawAmount) : NaN;
  const paidAmount = Number.isFinite(parsedAmount) ? parsedAmount : null;

  const rawPhone = response.Phone ?? response.Source ?? response.phone_number;
  const paidPhone = rawPhone != null ? normalizeKenyanPhone(String(rawPhone)) : null;

  return {
    checkoutRequestId,
    payheroReference,
    externalReference,
    resultCode,
    resultDesc,
    receiptNumber,
    paidAmount,
    paidPhone,
  };
}

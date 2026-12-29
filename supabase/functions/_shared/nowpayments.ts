export interface NowpaymentsConfig {
  apiKey: string;
  ipnSecret: string;
  callbackUrl: string;
  baseUrl: string;
}

export interface CryptoCurrencyOption {
  code: string;
  label: string;
  network: string;
}

export const SUPPORTED_CRYPTO_CURRENCIES: CryptoCurrencyOption[] = [
  { code: "usdttrc20", label: "USDT", network: "TRC20" },
  { code: "usdterc20", label: "USDT", network: "ERC20" },
  { code: "btc", label: "BTC", network: "Bitcoin" },
  { code: "eth", label: "ETH", network: "Ethereum" },
  { code: "ltc", label: "LTC", network: "Litecoin" },
  { code: "trx", label: "TRX", network: "TRON" },
  { code: "sol", label: "SOL", network: "Solana" },
  { code: "usdcerc20", label: "USDC", network: "ERC20" },
];

export const SUPPORTED_CRYPTO_CODES = new Set(
  SUPPORTED_CRYPTO_CURRENCIES.map((c) => c.code),
);

export function readNowpaymentsConfig(requireIpnSecret = true): NowpaymentsConfig {
  const apiKey = Deno.env.get("NOWPAYMENTS_API_KEY")?.trim() || "";
  if (!apiKey) throw new Error("missing_config:NOWPAYMENTS_API_KEY");

  const ipnSecret = Deno.env.get("NOWPAYMENTS_IPN_SECRET")?.trim() || "";
  if (requireIpnSecret && !ipnSecret) {
    throw new Error("missing_config:NOWPAYMENTS_IPN_SECRET");
  }

  const callbackUrl = Deno.env.get("NOWPAYMENTS_CALLBACK_URL")?.trim() || "";
  if (callbackUrl) {
    const parsed = new URL(callbackUrl);
    if (parsed.protocol !== "https:" || /localhost|127\.0\.0\.1/i.test(parsed.hostname)) {
      throw new Error("invalid_config:NOWPAYMENTS_CALLBACK_URL");
    }
  } else if (requireIpnSecret) {
    throw new Error("missing_config:NOWPAYMENTS_CALLBACK_URL");
  }

  return {
    apiKey,
    ipnSecret,
    callbackUrl,
    baseUrl: (Deno.env.get("NOWPAYMENTS_BASE_URL")?.trim() || "https://api.nowpayments.io").replace(/\/+$/, ""),
  };
}

export function sortObjectKeysRecursive(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(sortObjectKeysRecursive);
  }
  if (value && typeof value === "object") {
    const record = value as Record<string, unknown>;
    const sorted: Record<string, unknown> = {};
    for (const key of Object.keys(record).sort()) {
      sorted[key] = sortObjectKeysRecursive(record[key]);
    }
    return sorted;
  }
  return value;
}

function timingSafeEqualHex(a: string, b: string): boolean {
  if (a.length !== b.length || a.length === 0) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

/** Verify NOWPayments `x-nowpayments-sig` HMAC-SHA512 signature over recursively sorted JSON keys. */
export async function verifyNowpaymentsSignature(
  payload: Record<string, unknown>,
  receivedSignature: string | null,
  ipnSecret: string,
): Promise<boolean> {
  if (!receivedSignature || !ipnSecret) return false;
  const normalizedSig = receivedSignature.trim().toLowerCase();
  if (!/^[0-9a-f]{128}$/.test(normalizedSig)) return false;

  const sortedJson = JSON.stringify(sortObjectKeysRecursive(payload));
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(ipnSecret),
    { name: "HMAC", hash: "SHA-512" },
    false,
    ["sign"],
  );
  const signatureBuffer = await crypto.subtle.sign("HMAC", key, encoder.encode(sortedJson));
  const computedHex = Array.from(new Uint8Array(signatureBuffer))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
  return timingSafeEqualHex(computedHex, normalizedSig);
}

export function mapNowpaymentsStatus(
  rawStatus: string | null | undefined,
): "pending" | "completed" | "failed" | "expired" {
  const status = (rawStatus ?? "").trim().toLowerCase();
  if (status === "finished") return "completed";
  if (status === "expired") return "expired";
  if (status === "failed" || status === "refunded") return "failed";
  return "pending";
}

export async function getNowpaymentsMinAmount(
  config: NowpaymentsConfig,
  payCurrency: string,
): Promise<{ ok: boolean; minUsd: number | null; data: Record<string, unknown> }> {
  const url = `${config.baseUrl}/v1/min-amount?currency_from=${encodeURIComponent(payCurrency)}&currency_to=usd&fiat_equivalent=usd`;
  const response = await fetch(url, {
    method: "GET",
    headers: {
      "x-api-key": config.apiKey,
      Accept: "application/json",
    },
  });
  let data: Record<string, unknown> = {};
  try {
    data = await response.json();
  } catch {
    data = {};
  }
  const fiatEq = Number(data.fiat_equivalent);
  return {
    ok: response.ok,
    minUsd: Number.isFinite(fiatEq) && fiatEq > 0 ? fiatEq : null,
    data,
  };
}

export async function createNowpaymentsPayment(
  config: NowpaymentsConfig,
  params: {
    priceAmountUsd: number;
    payCurrency: string;
    orderId: string;
    orderDescription: string;
  },
): Promise<{ ok: boolean; httpStatus: number; data: Record<string, unknown> }> {
  const response = await fetch(`${config.baseUrl}/v1/payment`, {
    method: "POST",
    headers: {
      "x-api-key": config.apiKey,
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({
      price_amount: params.priceAmountUsd,
      price_currency: "usd",
      pay_currency: params.payCurrency,
      ipn_callback_url: config.callbackUrl,
      order_id: params.orderId,
      order_description: params.orderDescription,
    }),
  });
  let data: Record<string, unknown> = {};
  try {
    data = await response.json();
  } catch {
    data = {};
  }
  return { ok: response.ok, httpStatus: response.status, data };
}

export async function getNowpaymentsPaymentStatus(
  config: NowpaymentsConfig,
  paymentId: string,
): Promise<{ ok: boolean; httpStatus: number; data: Record<string, unknown> }> {
  const response = await fetch(`${config.baseUrl}/v1/payment/${encodeURIComponent(paymentId)}`, {
    method: "GET",
    headers: {
      "x-api-key": config.apiKey,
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

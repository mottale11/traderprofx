export type MpesaProvider = "payhero" | "daraja";

export function readMpesaProvider(): MpesaProvider {
  const raw = Deno.env.get("MPESA_PROVIDER")?.trim().toLowerCase();
  if (raw === "payhero") return "payhero";
  if (raw === "daraja" || !raw) return "daraja";
  throw new Error("invalid_config:MPESA_PROVIDER");
}

export interface MpesaConfig {
  consumerKey: string;
  consumerSecret: string;
  shortcode: string;
  partyB: string;
  transactionType: "CustomerPayBillOnline" | "CustomerBuyGoodsOnline";
  passkey: string;
  callbackUrl: string;
  environment: "sandbox" | "production";
  kesPerUsd: number;
}

export function readMpesaConfig(): MpesaConfig {
  const required = [
    "MPESA_CONSUMER_KEY",
    "MPESA_CONSUMER_SECRET",
    "MPESA_SHORTCODE",
    "MPESA_PASSKEY",
    "MPESA_CALLBACK_URL",
    "MPESA_KES_PER_USD",
  ];
  const missing = required.filter((name) => !Deno.env.get(name)?.trim());
  if (missing.length) throw new Error(`missing_config:${missing.join(",")}`);

  const environment = Deno.env.get("MPESA_ENVIRONMENT")?.trim().toLowerCase() || "sandbox";
  if (environment !== "sandbox" && environment !== "production") {
    throw new Error("invalid_config:MPESA_ENVIRONMENT");
  }
  const transactionType = Deno.env.get("MPESA_TRANSACTION_TYPE")?.trim() || "CustomerPayBillOnline";
  if (transactionType !== "CustomerPayBillOnline" && transactionType !== "CustomerBuyGoodsOnline") {
    throw new Error("invalid_config:MPESA_TRANSACTION_TYPE");
  }
  const shortcode = Deno.env.get("MPESA_SHORTCODE")!.trim();
  const partyB = Deno.env.get("MPESA_PARTY_B")?.trim() || shortcode;
  const callbackUrl = Deno.env.get("MPESA_CALLBACK_URL")!.trim();
  const parsedCallback = new URL(callbackUrl);
  if (parsedCallback.protocol !== "https:" || /localhost|127\.0\.0\.1/i.test(parsedCallback.hostname)) {
    throw new Error("invalid_config:MPESA_CALLBACK_URL");
  }
  const kesPerUsd = Number(Deno.env.get("MPESA_KES_PER_USD")?.trim());
  if (!Number.isFinite(kesPerUsd) || kesPerUsd <= 0) {
    throw new Error("invalid_config:MPESA_KES_PER_USD");
  }

  return {
    consumerKey: Deno.env.get("MPESA_CONSUMER_KEY")!.trim(),
    consumerSecret: Deno.env.get("MPESA_CONSUMER_SECRET")!.trim(),
    shortcode,
    partyB,
    transactionType,
    passkey: Deno.env.get("MPESA_PASSKEY")!.trim(),
    callbackUrl,
    environment,
    kesPerUsd,
  };
}

export function darajaBaseUrl(config: MpesaConfig): string {
  return config.environment === "production"
    ? "https://api.safaricom.co.ke"
    : "https://sandbox.safaricom.co.ke";
}

export function mpesaTimestamp(now = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Africa/Nairobi",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now);
  const part = (type: string) => parts.find((item) => item.type === type)?.value ?? "";
  return `${part("year")}${part("month")}${part("day")}${part("hour")}${part("minute")}${part("second")}`;
}

export function stkPassword(config: MpesaConfig, timestamp: string): string {
  return btoa(`${config.shortcode}${config.passkey}${timestamp}`);
}

export async function getDarajaAccessToken(config: MpesaConfig): Promise<string> {
  const response = await fetch(
    `${darajaBaseUrl(config)}/oauth/v1/generate?grant_type=client_credentials`,
    {
      headers: {
        Authorization: `Basic ${btoa(`${config.consumerKey}:${config.consumerSecret}`)}`,
      },
    },
  );
  if (!response.ok) {
    console.error(JSON.stringify({
      event: "daraja_auth_failed",
      environment: config.environment,
      http_status: response.status,
    }));
    throw new Error("daraja_auth_failed");
  }
  const body = await response.json();
  if (typeof body.access_token !== "string" || !body.access_token) {
    throw new Error("daraja_auth_invalid_response");
  }
  return body.access_token;
}

export async function queryStkPushStatus(
  config: MpesaConfig,
  checkoutRequestId: string,
): Promise<{ ok: boolean; data: Record<string, unknown> }> {
  const token = await getDarajaAccessToken(config);
  const timestamp = mpesaTimestamp();
  const response = await fetch(`${darajaBaseUrl(config)}/mpesa/stkpushquery/v1/query`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      BusinessShortCode: config.shortcode,
      Password: stkPassword(config, timestamp),
      Timestamp: timestamp,
      CheckoutRequestID: checkoutRequestId,
    }),
  });
  let data: Record<string, unknown> = {};
  try {
    data = await response.json();
  } catch {
    data = {};
  }
  return { ok: response.ok, data };
}

export function normalizeKenyanPhone(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const cleaned = value.trim().replace(/[\s()-]/g, "");
  const withoutPlus = cleaned.startsWith("+") ? cleaned.slice(1) : cleaned;
  const normalized = withoutPlus.startsWith("0")
    ? `254${withoutPlus.slice(1)}`
    : /^(?:7|1)\d{8}$/.test(withoutPlus)
      ? `254${withoutPlus}`
      : withoutPlus;
  return /^254(?:7|1)\d{8}$/.test(normalized) ? normalized : null;
}

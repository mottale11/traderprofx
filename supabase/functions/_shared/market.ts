import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const DEFAULT_PRICES: Record<string, number> = {
  "1HZ10V": 9255.68,
  "1HZ25V": 41842.15,
  "1HZ50V": 173490.42,
  "1HZ75V": 5428.31,
  "1HZ100V": 1294.74,
  "R_10": 6412.835,
  "R_25": 2491.184,
  "R_50": 184.5621,
  "R_75": 318245.1092,
  "R_100": 1821.45,
  "JD10": 11240.62,
  "JD25": 48620.19,
  "JD50": 82410.35,
};

/** Fetch a single latest quote from Deriv WebSocket with a short timeout. */
export async function fetchLiveDerivQuote(symbol: string, timeoutMs = 2500): Promise<number | null> {
  const wsBase = Deno.env.get("DERIV_WEBSOCKET_URL")?.trim() || "wss://ws.derivws.com/websockets/v3";
  const appId = Deno.env.get("DERIV_APP_ID")?.trim() || "1089";
  const wsUrl = `${wsBase}?app_id=${encodeURIComponent(appId)}`;

  return await new Promise<number | null>((resolve) => {
    let settled = false;
    let ws: WebSocket | null = null;
    const done = (val: number | null) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      try {
        ws?.close();
      } catch {
        // Ignore close errors.
      }
      resolve(val);
    };
    const timer = setTimeout(() => done(null), timeoutMs);

    try {
      ws = new WebSocket(wsUrl);
      ws.onopen = () => {
        ws?.send(JSON.stringify({ ticks_history: symbol, end: "latest", count: 1 }));
      };
      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(String(event.data));
          const historyPrice = Number(msg?.history?.prices?.[0]);
          const tickQuote = Number(msg?.tick?.quote);
          const price = Number.isFinite(historyPrice) && historyPrice > 0
            ? historyPrice
            : Number.isFinite(tickQuote) && tickQuote > 0
              ? tickQuote
              : null;
          done(price);
        } catch {
          done(null);
        }
      };
      ws.onerror = () => done(null);
      ws.onclose = () => done(null);
    } catch {
      done(null);
    }
  });
}

/** Ensure market_symbols has a fresh server-side tick before place_trade or settle_trade runs. */
export async function syncMarketTick(
  admin: ReturnType<typeof createClient>,
  symbol: string,
  fallbackQuote?: unknown,
  minEpochSeconds = 0,
): Promise<number | null> {
  let quote = await fetchLiveDerivQuote(symbol);
  if (quote == null) {
    const candidate = Number(fallbackQuote);
    if (Number.isFinite(candidate) && candidate > 0) {
      quote = candidate;
    } else {
      const { data: row } = await admin
        .from("market_symbols")
        .select("last_tick_price")
        .eq("symbol", symbol)
        .maybeSingle();
      const stored = Number(row?.last_tick_price);
      quote = Number.isFinite(stored) && stored > 0 ? stored : (DEFAULT_PRICES[symbol] ?? null);
    }
  }
  if (quote == null || !Number.isFinite(quote) || quote <= 0) return null;

  const epochSeconds = Math.max(Math.floor(Date.now() / 1000), minEpochSeconds);
  await admin.rpc("ingest_market_tick", {
    p_symbol: symbol,
    p_quote: quote,
    p_epoch_seconds: epochSeconds,
  });
  return quote;
}

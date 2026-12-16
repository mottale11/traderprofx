import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { syncMarketTick } from "../_shared/market.ts";
import { corsHeadersFor, json } from "../_shared/supabase.ts";

const TERMINAL_STATUSES = new Set(["won", "lost", "refunded", "cancelled"]);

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

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !anonKey || !serviceRoleKey) {
    return json({ error: "Settlement service is not configured." }, 503, req);
  }

  const secret = Deno.env.get("SETTLEMENT_WORKER_SECRET");
  const isWorker = Boolean(secret && req.headers.get("x-settlement-secret") === secret);
  let callerUserId: string | null = null;

  if (!isWorker) {
    const accessToken = req.headers.get("Authorization")?.match(/^Bearer\s+(.+)$/i)?.[1];
    if (!accessToken) return json({ error: "Unauthorized" }, 401, req);
    const userClient = createClient(supabaseUrl, anonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { headers: { Authorization: `Bearer ${accessToken}` } },
    });
    const { data: { user }, error: authError } = await userClient.auth.getUser(accessToken);
    if (authError || !user) return json({ error: "Unauthorized" }, 401, req);
    callerUserId = user.id;
  }

  let body: Record<string, unknown>;
  try {
    const parsed = await req.json();
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return json({ error: "Invalid settlement request." }, 400, req);
    }
    body = parsed as Record<string, unknown>;
  } catch {
    return json({ error: "Invalid settlement request." }, 400, req);
  }

  const tradeId = typeof body.trade_id === "string" ? body.trade_id.trim() : "";
  if (!tradeId) return json({ error: "trade_id is required" }, 400, req);

  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: trade, error: lookupError } = await admin
    .from("trades")
    .select("id,user_id,symbol,status,expiry_timestamp,settlement_price,profit_loss,expected_return")
    .eq("id", tradeId)
    .maybeSingle();
  if (lookupError || !trade) return json({ error: "Trade not found" }, 404, req);
  if (!isWorker && trade.user_id !== callerUserId) {
    return json({ error: "Forbidden" }, 403, req);
  }

  if (TERMINAL_STATUSES.has(trade.status)) {
    return json({
      result: {
        trade_id: trade.id,
        status: trade.status,
        settlement_price: trade.settlement_price,
        total_return: trade.status === "won" ? trade.expected_return : 0,
        duplicate: true,
      },
    }, 200, req);
  }

  const expiryMs = new Date(trade.expiry_timestamp).getTime();
  if (Number.isFinite(expiryMs) && Date.now() < expiryMs) {
    return json({
      result: {
        trade_id: trade.id,
        status: trade.status,
        pending_expiry: true,
        expiry_timestamp: trade.expiry_timestamp,
      },
    }, 200, req);
  }

  const minEpoch = Number.isFinite(expiryMs) ? Math.ceil(expiryMs / 1000) : Math.floor(Date.now() / 1000);
  await syncMarketTick(admin, trade.symbol, body.settlement_quote, minEpoch);

  const { data, error } = await admin.rpc("settle_trade", { p_trade_id: trade.id });
  if (error) return json({ error: error.message }, 400, req);
  return json({ result: data }, 200, req);
});

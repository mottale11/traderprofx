import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { syncMarketTick } from "../_shared/market.ts";
import { corsHeadersFor, json } from "../_shared/supabase.ts";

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
    return json({ error: "Trading service is not configured." }, 503, req);
  }

  const accessToken = req.headers.get("Authorization")?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!accessToken) return json({ error: "Authentication required" }, 401, req);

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
      return json({ error: "Invalid trade request." }, 400, req);
    }
    body = parsed as Record<string, unknown>;
  } catch {
    return json({ error: "Invalid trade request." }, 400, req);
  }

  const symbol = typeof body.symbol === "string" ? body.symbol.trim() : "";
  if (!symbol) return json({ error: "symbol is required" }, 400, req);

  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  await syncMarketTick(admin, symbol, body.entry_quote);

  const idempotencyKey = req.headers.get("x-idempotency-key") ??
    (typeof body.idempotency_key === "string" ? body.idempotency_key : null);
  const { data, error } = await userClient.rpc("place_trade", {
    p_symbol: symbol,
    p_trade_type: body.trade_type,
    p_direction: body.direction,
    p_stake: body.stake,
    p_duration_seconds: body.duration_seconds,
    p_barrier: body.barrier ?? null,
    p_idempotency_key: idempotencyKey,
  });
  if (error) return json({ error: error.message }, 400, req);
  return json({ accepted: true, trade: data }, 200, req);
});

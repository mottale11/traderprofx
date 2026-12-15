import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { corsHeadersFor, json } from "../_shared/supabase.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { status: 200, headers: corsHeadersFor(req) });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405, req);

  const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
    global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } },
  });
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return json({ error: "Authentication required" }, 401, req);

  const body = await req.json();
  const idempotencyKey = req.headers.get("x-idempotency-key") ?? body.idempotency_key;
  const { data, error } = await supabase.rpc("place_trade", {
    p_symbol: body.symbol,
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

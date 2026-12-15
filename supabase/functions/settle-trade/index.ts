import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { corsHeadersFor, json } from "../_shared/supabase.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { status: 200, headers: corsHeadersFor(req) });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405, req);

  const secret = Deno.env.get("SETTLEMENT_WORKER_SECRET");
  if (!secret || req.headers.get("x-settlement-secret") !== secret) return json({ error: "Unauthorized" }, 401, req);
  const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const body = await req.json();
  if (!body.trade_id) return json({ error: "trade_id is required" }, 400, req);
  const { data, error } = await supabase.rpc("settle_trade", { p_trade_id: body.trade_id });
  if (error) return json({ error: error.message }, 400, req);
  return json({ result: data }, 200, req);
});

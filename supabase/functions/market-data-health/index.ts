import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { corsHeadersFor, json } from "../_shared/supabase.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { status: 200, headers: corsHeadersFor(req) });
  const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!);
  const { data, error } = await supabase
    .from("market_symbols")
    .select("symbol,display_name,is_enabled,is_available,feed_status,last_tick_at,last_tick_price")
    .order("symbol");
  if (error) return json({ error: error.message }, 500, req);
  return json({ status: "ok", symbols: data }, 200, req);
});

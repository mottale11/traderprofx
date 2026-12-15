insert into public.trade_settings (
  id,
  trading_enabled,
  updated_at
)
values (true, true, now())
on conflict (id) do update
set
  trading_enabled = true,
  updated_at = now();

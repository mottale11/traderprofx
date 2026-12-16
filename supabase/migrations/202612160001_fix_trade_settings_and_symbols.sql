-- Allow 1T-5T frontend tick durations, $0.35 minimum stake, and enable market symbols
update public.trade_settings
set enabled_durations = array[1, 2, 3, 4, 5, 10, 30, 60, 300, 900],
    minimum_stake = 0.35,
    feed_freshness_seconds = 30,
    trading_enabled = true,
    updated_at = now()
where id = true;

update public.market_symbols
set is_enabled = true,
    is_available = true,
    feed_status = 'live',
    updated_at = now()
where symbol in (
  '1HZ10V', '1HZ25V', '1HZ50V', '1HZ75V', '1HZ100V',
  'R_10', 'R_25', 'R_50', 'R_75', 'R_100',
  'JD10', 'JD25', 'JD50'
);

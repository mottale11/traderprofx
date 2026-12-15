create table public.market_ticks (
  id uuid primary key default gen_random_uuid(),
  symbol text not null,
  quote numeric(20,8) not null,
  epoch_seconds bigint not null,
  tick_timestamp timestamptz not null,
  source text not null default 'deriv',
  created_at timestamptz not null default now(),
  unique(symbol,epoch_seconds)
);

create index on public.market_ticks(symbol,tick_timestamp desc);

create or replace function public.ingest_market_tick(
  p_symbol text,
  p_quote numeric,
  p_epoch_seconds bigint
) returns void language plpgsql security definer set search_path=public as $$
declare v_timestamp timestamptz:=to_timestamp(p_epoch_seconds);
begin
  if p_quote is null or p_quote<=0 then raise exception 'invalid tick quote'; end if;
  update public.market_symbols
  set last_tick_price=p_quote,last_tick_at=v_timestamp,feed_status='live',is_available=true,updated_at=now()
  where symbol=p_symbol and is_enabled=true;
  if found then
    insert into public.market_ticks(symbol,quote,epoch_seconds,tick_timestamp)
    values(p_symbol,p_quote,p_epoch_seconds,v_timestamp)
    on conflict(symbol,epoch_seconds) do update set quote=excluded.quote,tick_timestamp=excluded.tick_timestamp;
  end if;
end $$;

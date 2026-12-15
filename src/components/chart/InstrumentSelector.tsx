import React, { useEffect, useMemo, useRef, useState } from "react";
import { Activity, ChevronDown, Search, TrendingDown, TrendingUp } from "lucide-react";
import { useTrading } from "../../context/TradingContext";

export const InstrumentSelector: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const {
    instruments,
    selectedInstrument,
    selectInstrument,
    latestTick,
    priceDelta,
    priceDeltaPct,
    allTicksMap,
  } = useTrading();

  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return instruments;
    return instruments.filter(
      (i) =>
        i.name.toLowerCase().includes(q) ||
        i.shortName.toLowerCase().includes(q) ||
        i.category.toLowerCase().includes(q)
    );
  }, [instruments, query]);

  const categories = ["Volatility (1s)", "Volatility", "Jump Indices"] as const;
  const isUp = priceDelta >= 0;

  return (
    <div className="relative z-20" ref={containerRef}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={`flex items-center gap-2.5 rounded-xl border border-[var(--border-main)] bg-[var(--bg-card)]/95 backdrop-blur-sm hover:border-[var(--gold-border)] transition-colors text-left shadow-sm ${
          compact ? "px-2.5 py-1.5" : "px-3 py-2"
        }`}
      >
        <div
          className={`rounded-lg bg-[var(--gold-tint)] border border-[var(--gold-border)] flex items-center justify-center text-[var(--gold-primary)] shrink-0 ${
            compact ? "w-7 h-7" : "w-8 h-8"
          }`}
        >
          <Activity className={compact ? "w-3.5 h-3.5" : "w-4 h-4"} />
        </div>

        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <span
              className={`font-semibold text-[var(--text-primary)] truncate ${
                compact ? "text-[12px] max-w-[115px]" : "text-[13px]"
              }`}
            >
              {compact ? selectedInstrument.shortName : selectedInstrument.name}
            </span>
            <ChevronDown className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
          </div>

          <div className="flex items-center gap-1.5 mt-0.5 font-mono-num">
            <span
              className={`font-semibold text-[var(--text-primary)] ${
                compact ? "text-[11px]" : "text-[12px]"
              }`}
            >
              {latestTick ? latestTick.formatted : selectedInstrument.basePrice.toFixed(selectedInstrument.decimals)}
            </span>
            <span
              className={`inline-flex items-center gap-0.5 font-medium ${
                compact ? "text-[10px]" : "text-[11px]"
              } ${isUp ? "text-[var(--success)]" : "text-[var(--danger)]"}`}
            >
              {!compact && (
                <span>
                  {isUp ? "+" : ""}
                  {priceDelta.toFixed(selectedInstrument.decimals)}
                </span>
              )}
              <span>
                ({isUp ? "+" : ""}
                {priceDeltaPct.toFixed(2)}%)
              </span>
              {isUp ? (
                <TrendingUp className="w-3 h-3" />
              ) : (
                <TrendingDown className="w-3 h-3" />
              )}
            </span>
          </div>
        </div>
      </button>

      {open && (
        <div className="absolute left-0 mt-2 w-[300px] sm:w-[340px] rounded-xl bg-[var(--bg-card)] border border-[var(--border-main)] shadow-2xl p-2.5 z-50">
          <div className="relative mb-2">
            <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search synthetic indices..."
              className="w-full h-9 pl-8 pr-3 rounded-lg bg-[var(--bg-input)] border border-[var(--border-main)] text-[12px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--gold-primary)]"
            />
          </div>

          <div className="max-h-72 overflow-y-auto thin-scrollbar space-y-2.5">
            {categories.map((cat) => {
              const items = filtered.filter((i) => i.category === cat);
              if (items.length === 0) return null;
              return (
                <div key={cat}>
                  <div className="px-2 py-1 text-[11px] font-semibold text-[var(--text-muted)]">
                    {cat}
                  </div>
                  <div className="space-y-0.5">
                    {items.map((inst) => {
                      const hist = allTicksMap[inst.symbol] ?? [];
                      const last = hist[hist.length - 1];
                      const first = hist[0];
                      const pct =
                        last && first && first.quote !== 0
                          ? ((last.quote - first.quote) / first.quote) * 100
                          : 0;
                      const active = inst.symbol === selectedInstrument.symbol;
                      return (
                        <button
                          key={inst.symbol}
                          type="button"
                          onClick={() => {
                            selectInstrument(inst.symbol);
                            setOpen(false);
                            setQuery("");
                          }}
                          className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-left transition-colors ${
                            active
                              ? "bg-[var(--gold-tint)] border border-[var(--gold-border)]"
                              : "hover:bg-[var(--bg-elevated)]"
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="text-[12px] font-semibold text-[var(--text-primary)] truncate">
                              {inst.name}
                            </div>
                            <div className="text-[11px] text-[var(--text-muted)]">
                              {inst.intervalMs === 1000 ? "1s tick" : "2s tick"}
                            </div>
                          </div>
                          <div className="text-right font-mono-num shrink-0 ml-2">
                            <div className="text-[12px] font-semibold text-[var(--text-primary)]">
                              {last ? last.formatted : inst.basePrice.toFixed(inst.decimals)}
                            </div>
                            <div
                              className={`text-[10px] font-medium ${
                                pct >= 0 ? "text-[var(--success)]" : "text-[var(--danger)]"
                              }`}
                            >
                              {pct >= 0 ? "+" : ""}
                              {pct.toFixed(2)}%
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
            {filtered.length === 0 && (
              <div className="py-6 text-center text-[12px] text-[var(--text-muted)]">
                No matching instruments found.
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

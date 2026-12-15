import React from "react";
import { BarChart2, Clock, Sparkles } from "lucide-react";
import { useTrading } from "../../context/TradingContext";

export const MobileBottomNav: React.FC = () => {
  const { activePage, setActivePage, mobileTab, setMobileTab, openPositions, t } =
    useTrading();

  const isTradeActive = activePage === "trade" && mobileTab === "trade";
  const isAiActive = activePage === "ai" || (activePage === "trade" && mobileTab === "ai");
  const isPositionsActive =
    activePage === "positions" || (activePage === "trade" && mobileTab === "positions");

  return (
    <nav
      aria-label="Mobile navigation"
      className="md:hidden fixed bottom-0 left-0 right-0 z-30 bg-[var(--bg-secondary)]/95 backdrop-blur-md border-t border-[var(--border-main)] pb-safe"
    >
      <div className="grid grid-cols-3 h-14 items-center">
        <button
          type="button"
          onClick={() => {
            setActivePage("trade");
            setMobileTab("trade");
          }}
          className={`flex flex-col items-center justify-center h-full gap-0.5 transition-colors ${
            isTradeActive
              ? "text-[var(--gold-primary)]"
              : "text-[var(--text-muted)] hover:text-[var(--text-secondary)]"
          }`}
        >
          <BarChart2 className="w-[18px] h-[18px]" />
          <span className="text-[11px] font-semibold tracking-tight">{t.trade}</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setActivePage("ai");
            setMobileTab("ai");
          }}
          className="flex flex-col items-center justify-center h-full gap-0.5 transition-colors"
        >
          <span
            className={`inline-flex items-center justify-center w-9 h-7 rounded-lg border transition-colors ${
              isAiActive
                ? "bg-[var(--gold-primary)] border-[var(--gold-primary)] text-[#111318]"
                : "bg-[var(--gold-tint)] border-[var(--gold-border)] text-[var(--gold-primary)]"
            }`}
          >
            <Sparkles className="w-4 h-4" />
          </span>
          <span
            className={`text-[10px] font-semibold tracking-tight ${
              isAiActive ? "text-[var(--gold-primary)]" : "text-[var(--text-secondary)]"
            }`}
          >
            {t.aiAnalyst}
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            setActivePage("positions");
            setMobileTab("positions");
          }}
          className={`relative flex flex-col items-center justify-center h-full gap-0.5 transition-colors ${
            isPositionsActive
              ? "text-[var(--gold-primary)]"
              : "text-[var(--text-muted)] hover:text-[var(--text-secondary)]"
          }`}
        >
          <div className="relative">
            <Clock className="w-[18px] h-[18px]" />
            {openPositions.length > 0 && (
              <span className="absolute -top-1.5 -right-2.5 min-w-[15px] h-[15px] px-1 rounded-full bg-[var(--gold-primary)] text-[#111318] text-[9px] font-bold flex items-center justify-center tabular-nums">
                {openPositions.length}
              </span>
            )}
          </div>
          <span className="text-[11px] font-semibold tracking-tight">
            {t.positions}
          </span>
        </button>
      </div>
    </nav>
  );
};

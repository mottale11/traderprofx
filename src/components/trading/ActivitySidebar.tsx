import React, { useState } from "react";
import { ArrowDownLeft, ArrowUpRight, RotateCcw, Target } from "lucide-react";
import { useTrading } from "../../context/TradingContext";
import { PositionCard } from "./PositionCard";

type ActivityTab = "open" | "closed" | "transactions";

export const ActivitySidebar: React.FC = () => {
  const {
    openPositions,
    closedPositions,
    transactions,
    sessionStats,
    resetSession,
    t,
  } = useTrading();

  const [tab, setTab] = useState<ActivityTab>("open");

  return (
    <aside
      aria-label="Trading activity"
      className="hidden md:flex flex-col w-[248px] lg:w-[264px] bg-[var(--bg-secondary)] border-r border-[var(--border-main)] shrink-0 min-h-0"
    >
      {/* Tabs */}
      <div className="grid grid-cols-3 border-b border-[var(--border-main)] shrink-0">
        <button
          type="button"
          onClick={() => setTab("open")}
          className={`py-3 text-[12px] font-semibold border-b-2 transition-colors whitespace-nowrap ${
            tab === "open"
              ? "border-[var(--gold-primary)] text-[var(--gold-primary)]"
              : "border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          }`}
        >
          {t.open} ({openPositions.length})
        </button>
        <button
          type="button"
          onClick={() => setTab("closed")}
          className={`py-3 text-[12px] font-semibold border-b-2 transition-colors whitespace-nowrap ${
            tab === "closed"
              ? "border-[var(--gold-primary)] text-[var(--gold-primary)]"
              : "border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          }`}
        >
          {t.closed} ({closedPositions.length})
        </button>
        <button
          type="button"
          onClick={() => setTab("transactions")}
          className={`py-3 text-[12px] font-semibold border-b-2 transition-colors whitespace-nowrap ${
            tab === "transactions"
              ? "border-[var(--gold-primary)] text-[var(--gold-primary)]"
              : "border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          }`}
        >
          {t.transactions}
        </button>
      </div>

      {/* Scrollable Content */}
      <div className="flex-1 overflow-y-auto thin-scrollbar p-3">
        {tab === "open" && (
          <>
            {openPositions.length === 0 ? (
              <div className="h-full min-h-[240px] flex flex-col items-center justify-center text-center px-4">
                <div className="w-12 h-12 rounded-full bg-[var(--bg-card)] border border-[var(--border-main)] flex items-center justify-center text-[var(--text-muted)] mb-3">
                  <Target className="w-5 h-5" />
                </div>
                <div className="text-[13px] font-semibold text-[var(--text-primary)]">
                  {t.noOpenPositions}
                </div>
                <p className="text-[12px] text-[var(--text-muted)] mt-1">
                  {t.activeTradesAppear}
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                {openPositions.map((pos) => (
                  <PositionCard key={pos.id} position={pos} />
                ))}
              </div>
            )}
          </>
        )}

        {tab === "closed" && (
          <>
            {closedPositions.length === 0 ? (
              <div className="h-full min-h-[240px] flex flex-col items-center justify-center text-center px-4">
                <div className="text-[13px] font-semibold text-[var(--text-primary)]">
                  No closed positions
                </div>
                <p className="text-[12px] text-[var(--text-muted)] mt-1">
                  Settled trades will be logged here.
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                {closedPositions.map((pos) => (
                  <PositionCard key={pos.id} position={pos} />
                ))}
              </div>
            )}
          </>
        )}

        {tab === "transactions" && (
          <div className="space-y-2">
            {transactions.slice(0, 30).map((tx) => {
              const isCredit = tx.amount >= 0;
              return (
                <div
                  key={tx.id}
                  className="p-2.5 rounded-xl bg-[var(--bg-card)] border border-[var(--border-main)]"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 min-w-0">
                      {isCredit ? (
                        <ArrowDownLeft className="w-3.5 h-3.5 text-[var(--success)] shrink-0" />
                      ) : (
                        <ArrowUpRight className="w-3.5 h-3.5 text-[var(--danger)] shrink-0" />
                      )}
                      <span className="text-[12px] font-semibold text-[var(--text-primary)] truncate">
                        {tx.type.replace("_", " ").replace(/\b\w/g, (c) => c.toUpperCase())}
                      </span>
                    </div>
                    <span
                      className={`font-mono-num text-[12px] font-bold shrink-0 ${
                        isCredit ? "text-[var(--success)]" : "text-[var(--danger)]"
                      }`}
                    >
                      {isCredit ? "+" : "-"}${Math.abs(tx.amount).toFixed(2)}
                    </span>
                  </div>
                  <div className="mt-1 text-[11px] text-[var(--text-secondary)] truncate">
                    {tx.description}
                  </div>
                  <div className="mt-1 flex items-center justify-between text-[10px] text-[var(--text-muted)] font-mono-num">
                    <span>{tx.reference}</span>
                    <span>{new Date(tx.timestamp).toLocaleTimeString()}</span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Pinned Session Summary Footer */}
      <div className="p-3.5 border-t border-[var(--border-main)] bg-[var(--bg-secondary)] shrink-0 space-y-2">
        <div className="flex items-center justify-between text-[12px]">
          <span className="text-[var(--text-muted)]">{t.lastSession}</span>
          <span className="font-mono-num text-[var(--text-secondary)]">
            {sessionStats.totalTrades} trades ({sessionStats.wins}W / {sessionStats.losses}L)
          </span>
        </div>

        <div className="flex items-center justify-between text-[12px]">
          <span className="text-[var(--text-secondary)]">{t.sessionPL}:</span>
          <span
            className={`font-mono-num font-bold ${
              sessionStats.netPL >= 0 ? "text-[var(--success)]" : "text-[var(--danger)]"
            }`}
          >
            {sessionStats.netPL >= 0 ? "+" : ""}
            {sessionStats.netPL.toFixed(2)} USD
          </span>
        </div>

        <div className="flex items-center justify-between pt-1 border-t border-[var(--border-subtle)] text-[11px] text-[var(--text-muted)]">
          <span>
            {openPositions.length} {t.openPositionsCount}
          </span>
          {closedPositions.length > 0 && (
            <button
              type="button"
              onClick={resetSession}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--text-secondary)] hover:text-[var(--gold-primary)] transition-colors"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Clear</span>
            </button>
          )}
        </div>
      </div>
    </aside>
  );
};

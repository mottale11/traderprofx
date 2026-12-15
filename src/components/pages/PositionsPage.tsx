import React, { useState } from "react";
import { ArrowLeft, Target } from "lucide-react";
import { useTrading } from "../../context/TradingContext";
import { PositionCard } from "../trading/PositionCard";

export const PositionsPage: React.FC = () => {
  const {
    openPositions,
    closedPositions,
    transactions,
    sessionStats,
    resetSession,
    setActivePage,
    setMobileTab,
  } = useTrading();

  const [tab, setTab] = useState<"open" | "closed" | "transactions">("open");

  const winRate =
    sessionStats.totalTrades > 0
      ? ((sessionStats.wins / sessionStats.totalTrades) * 100).toFixed(1)
      : "0.0";

  return (
    <div className="flex-1 overflow-y-auto thin-scrollbar p-4 sm:p-6 pb-24 md:pb-8">
      <div className="max-w-4xl mx-auto space-y-5">
        <div className="flex items-center justify-between gap-2">
          <div>
            <button
              type="button"
              onClick={() => {
                setActivePage("trade");
                setMobileTab("trade");
              }}
              className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[var(--text-secondary)] hover:text-[var(--gold-primary)] mb-1"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Terminal</span>
            </button>
            <h1 className="text-[20px] sm:text-[22px] font-bold text-[var(--text-primary)]">
              Positions & Activity
            </h1>
          </div>

          {closedPositions.length > 0 && (
            <button
              type="button"
              onClick={resetSession}
              className="px-3 py-1.5 rounded-lg border border-[var(--border-main)] bg-[var(--bg-card)] text-[12px] font-semibold text-[var(--text-secondary)] hover:text-[var(--gold-primary)]"
            >
              Clear Session
            </button>
          )}
        </div>

        {/* Summary Strip */}
        <div className="grid grid-cols-3 gap-2.5">
          <div className="p-3 rounded-xl bg-[var(--bg-card)] border border-[var(--border-main)]">
            <div className="text-[11px] text-[var(--text-muted)]">Session P/L</div>
            <div
              className={`font-mono-num text-[16px] sm:text-[18px] font-bold mt-0.5 ${
                sessionStats.netPL >= 0 ? "text-[var(--success)]" : "text-[var(--danger)]"
              }`}
            >
              {sessionStats.netPL >= 0 ? "+" : "-"}${Math.abs(sessionStats.netPL).toFixed(2)}
            </div>
          </div>
          <div className="p-3 rounded-xl bg-[var(--bg-card)] border border-[var(--border-main)]">
            <div className="text-[11px] text-[var(--text-muted)]">Win Rate</div>
            <div className="font-mono-num text-[16px] sm:text-[18px] font-bold text-[var(--text-primary)] mt-0.5">
              {winRate}%
            </div>
          </div>
          <div className="p-3 rounded-xl bg-[var(--bg-card)] border border-[var(--border-main)]">
            <div className="text-[11px] text-[var(--text-muted)]">Record</div>
            <div className="font-mono-num text-[16px] sm:text-[18px] font-bold text-[var(--text-primary)] mt-0.5">
              {sessionStats.wins}W / {sessionStats.losses}L
            </div>
          </div>
        </div>

        {/* Tabs */}
        <div className="grid grid-cols-3 p-1 rounded-xl bg-[var(--bg-input)] border border-[var(--border-main)]">
          {(
            [
              { id: "open", label: `Open (${openPositions.length})` },
              { id: "closed", label: `Closed (${closedPositions.length})` },
              { id: "transactions", label: "Transactions" },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`h-9 rounded-lg text-[12px] font-semibold transition-colors ${
                tab === item.id
                  ? "bg-[var(--gold-primary)] text-[#111318]"
                  : "text-[var(--text-secondary)]"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {tab === "open" && (
          <div className="space-y-2.5">
            {openPositions.length === 0 ? (
              <div className="py-12 rounded-xl bg-[var(--bg-card)] border border-[var(--border-main)] flex flex-col items-center justify-center text-center px-4">
                <Target className="w-8 h-8 text-[var(--text-muted)] mb-2.5" />
                <div className="text-[14px] font-semibold text-[var(--text-primary)]">
                  No open positions
                </div>
                <p className="text-[12px] text-[var(--text-muted)] mt-1">
                  Your active trades will appear here
                </p>
              </div>
            ) : (
              openPositions.map((p) => <PositionCard key={p.id} position={p} />)
            )}
          </div>
        )}

        {tab === "closed" && (
          <div className="space-y-2.5">
            {closedPositions.length === 0 ? (
              <div className="py-12 rounded-xl bg-[var(--bg-card)] border border-[var(--border-main)] text-center text-[13px] text-[var(--text-muted)]">
                No closed positions in this session.
              </div>
            ) : (
              closedPositions.map((p) => <PositionCard key={p.id} position={p} />)
            )}
          </div>
        )}

        {tab === "transactions" && (
          <div className="space-y-2">
            {transactions.slice(0, 40).map((tx) => {
              const credit = tx.amount >= 0;
              return (
                <div
                  key={tx.id}
                  className="p-3 rounded-xl bg-[var(--bg-card)] border border-[var(--border-main)] flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="text-[13px] font-semibold text-[var(--text-primary)] truncate">
                      {tx.description}
                    </div>
                    <div className="text-[11px] font-mono-num text-[var(--text-muted)] mt-0.5">
                      {tx.reference} · {new Date(tx.timestamp).toLocaleTimeString()}
                    </div>
                  </div>
                  <span
                    className={`font-mono-num text-[13px] font-bold shrink-0 ${
                      credit ? "text-[var(--success)]" : "text-[var(--danger)]"
                    }`}
                  >
                    {credit ? "+" : "-"}${Math.abs(tx.amount).toFixed(2)}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

import React from "react";
import { CheckCircle2, Clock, XCircle } from "lucide-react";
import { Position } from "../../types/trading";

export const PositionCard: React.FC<{ position: Position }> = ({ position }) => {
  const isOpen = position.status === "open";
  const isWon = position.status === "won";

  const directionLabel =
    position.barrierDigit !== undefined
      ? `${position.direction} ${position.barrierDigit}`
      : position.direction;

  return (
    <div className="p-3 rounded-xl bg-[var(--bg-card)] border border-[var(--border-main)] hover:border-[var(--border-main)] transition-colors">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          {isOpen ? (
            <Clock className="w-3.5 h-3.5 text-[var(--gold-primary)] shrink-0" />
          ) : isWon ? (
            <CheckCircle2 className="w-3.5 h-3.5 text-[var(--success)] shrink-0" />
          ) : (
            <XCircle className="w-3.5 h-3.5 text-[var(--danger)] shrink-0" />
          )}
          <span className="text-[12px] font-bold text-[var(--text-primary)] truncate">
            {directionLabel}
          </span>
          <span className="text-[11px] text-[var(--text-muted)]">·</span>
          <span className="text-[11px] text-[var(--text-secondary)] truncate">
            {isOpen
              ? `${position.ticksRemaining}t left`
              : isWon
              ? "WON"
              : "LOST"}
          </span>
        </div>

        <span
          className={`font-mono-num text-[12px] font-bold shrink-0 ${
            isOpen
              ? "text-[var(--gold-primary)]"
              : isWon
              ? "text-[var(--success)]"
              : "text-[var(--danger)]"
          }`}
        >
          {isOpen
            ? `$${position.stake.toFixed(2)}`
            : `${position.profitLoss >= 0 ? "+" : "-"}$${Math.abs(position.profitLoss).toFixed(2)}`}
        </span>
      </div>

      <div className="mt-1.5 flex items-center justify-between text-[11px] text-[var(--text-muted)]">
        <span className="truncate">{position.instrumentName}</span>
        <span className="font-mono-num shrink-0 ml-2">
          Stake ${position.stake.toFixed(2)}
        </span>
      </div>

      <div className="mt-1.5 pt-1.5 border-t border-[var(--border-subtle)] flex items-center justify-between text-[10px] font-mono-num text-[var(--text-secondary)]">
        <span>
          Entry: {position.entryPrice} (D{position.entryDigit})
        </span>
        <span>
          {position.exitPrice
            ? `Exit: ${position.exitPrice} (D${position.exitDigit})`
            : `Payout: $${position.payout.toFixed(2)}`}
        </span>
      </div>
    </div>
  );
};

import React from "react";
import { useTrading } from "../../context/TradingContext";
import { ContractDirection } from "../../types/trading";

function matchesDirection(
  digit: number,
  direction: ContractDirection,
  barrier?: number
): boolean {
  const b = barrier ?? 5;
  if (direction === "EVEN") return digit % 2 === 0;
  if (direction === "ODD") return digit % 2 !== 0;
  if (direction === "MATCH") return digit === b;
  if (direction === "DIFFER") return digit !== b;
  if (direction === "OVER") return digit > b;
  if (direction === "UNDER") return digit < b;
  return false;
}

export const DigitDistribution: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const {
    digitStats,
    latestTick,
    contractCategory,
    barrierDigit,
    setBarrierDigit,
    openPositions,
    autoBotRunning,
    autoDirection,
    tradingMode,
  } = useTrading();

  const activeDigit = latestTick?.lastDigit ?? null;
  const selectable = contractCategory === "match_differ" || contractCategory === "over_under";
  const isTrading = openPositions.length > 0 || autoBotRunning;

  const activeTargets: { direction: ContractDirection; barrier?: number }[] = [
    ...openPositions.map((p) => ({
      direction: p.direction,
      barrier: p.barrierDigit,
    })),
    ...(tradingMode === "AUTO" && autoBotRunning
      ? [{ direction: autoDirection, barrier: barrierDigit }]
      : []),
  ];

  const radius = compact ? 13 : 16;
  const strokeWidth = compact ? 2.4 : 2.8;
  const size = (radius + strokeWidth) * 2 + 2;
  const circumference = 2 * Math.PI * radius;

  return (
    <div
      aria-label="Last digit distribution statistics"
      className={`w-full ${
        compact
          ? "px-1.5 py-2 bg-[var(--bg-secondary)] border-y border-[var(--border-subtle)]"
          : "px-3 py-2.5 bg-[var(--bg-secondary)]/85 border-t border-[var(--border-subtle)]"
      }`}
    >
      <div className="grid grid-cols-10 gap-1 sm:gap-2 max-w-[680px] mx-auto items-center">
        {digitStats.map((stat) => {
          const isCurrent = activeDigit === stat.digit;
          const isBarrier = selectable && barrierDigit === stat.digit;
          const isTradeTarget =
            isTrading &&
            activeTargets.some((t) =>
              matchesDirection(stat.digit, t.direction, t.barrier)
            );

          let ringColor = "var(--border-main)";
          let pctColor = "text-[var(--text-secondary)]";
          if (stat.isHighest) {
            ringColor = "var(--success)";
            pctColor = "text-[var(--success)] font-semibold";
          } else if (stat.isLowest) {
            ringColor = "var(--danger)";
            pctColor = "text-[var(--danger)] font-semibold";
          } else if (isCurrent) {
            ringColor = "var(--gold-primary)";
          } else if (isTradeTarget) {
            ringColor = "var(--gold-soft)";
          }

          const arcFraction = Math.min(1, Math.max(0.08, stat.percentage / 22));
          const dashOffset = circumference * (1 - arcFraction);

          const svgGlowClass = isCurrent
            ? isTrading
              ? "drop-shadow-[0_0_8px_rgba(245,197,66,0.85)]"
              : "drop-shadow-[0_0_5px_rgba(245,197,66,0.45)]"
            : isTradeTarget
            ? "drop-shadow-[0_0_6px_rgba(245,197,66,0.55)]"
            : "";

          const haloShadowClass = isCurrent
            ? isTrading
              ? "shadow-[0_0_14px_3px_rgba(245,197,66,0.65)]"
              : "shadow-[0_0_10px_1px_rgba(245,197,66,0.32)]"
            : "shadow-[0_0_11px_2px_rgba(245,197,66,0.4)]";

          return (
            <button
              key={stat.digit}
              type="button"
              onClick={() => {
                if (selectable) setBarrierDigit(stat.digit);
              }}
              title={`Digit ${stat.digit}: ${stat.percentage.toFixed(1)}% (${stat.count} ticks)${
                selectable ? " — Click to set barrier" : ""
              }`}
              className={`group flex flex-col items-center justify-center rounded-lg transition-colors ${
                compact ? "py-1" : "py-1 px-0.5"
              } ${
                isBarrier
                  ? "bg-[var(--gold-tint)] ring-1 ring-[var(--gold-primary)]"
                  : selectable
                  ? "hover:bg-[var(--bg-elevated)]/70"
                  : "cursor-default"
              }`}
            >
              <div
                className="relative flex items-center justify-center"
                style={{ width: size, height: size }}
              >
                {/* Outer ambient glow halo when trading or on active tick */}
                {(isCurrent || isTradeTarget) && (
                  <span
                    aria-hidden="true"
                    className={`pointer-events-none absolute inset-0 rounded-full ${haloShadowClass} ${
                      isTrading && (isCurrent || isTradeTarget)
                        ? "digit-halo-active"
                        : ""
                    }`}
                  />
                )}

                <svg
                  width={size}
                  height={size}
                  viewBox={`0 0 ${size} ${size}`}
                  className={`-rotate-90 overflow-visible relative z-10 ${svgGlowClass}`}
                  aria-hidden="true"
                >
                  <circle
                    cx={size / 2}
                    cy={size / 2}
                    r={radius}
                    fill="var(--bg-card)"
                    stroke={
                      isCurrent && isTrading
                        ? "var(--gold-primary)"
                        : isTradeTarget
                        ? "var(--gold-border)"
                        : "var(--border-subtle)"
                    }
                    strokeWidth={strokeWidth}
                  />
                  <circle
                    cx={size / 2}
                    cy={size / 2}
                    r={radius}
                    fill="none"
                    stroke={isCurrent ? "var(--gold-primary)" : ringColor}
                    strokeWidth={strokeWidth}
                    strokeDasharray={circumference}
                    strokeDashoffset={dashOffset}
                    strokeLinecap="round"
                  />
                </svg>
                <span
                  className={`absolute z-10 font-mono-num font-bold leading-none ${
                    compact ? "text-[11px]" : "text-[13px]"
                  } ${
                    isCurrent || isTradeTarget
                      ? "text-[var(--gold-primary)]"
                      : "text-[var(--text-primary)]"
                  }`}
                >
                  {stat.digit}
                </span>
              </div>

              <span
                className={`mt-1 font-mono-num leading-none ${
                  compact ? "text-[9px]" : "text-[10px]"
                } ${pctColor}`}
              >
                {stat.percentage.toFixed(1)}%
              </span>

              {/* Active live tick triangle marker */}
              <div className="h-2 flex items-center justify-center mt-0.5">
                {isCurrent && (
                  <span
                    className="w-0 h-0 border-l-[4px] border-l-transparent border-r-[4px] border-r-transparent border-b-[5px] border-b-[var(--gold-primary)]"
                    aria-label="Active tick digit"
                  />
                )}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};

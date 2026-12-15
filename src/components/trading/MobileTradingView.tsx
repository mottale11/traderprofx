import React, { useState } from "react";
import {
  ArrowDownUp,
  Grid2x2,
  Minus,
  Plus,
  Square,
  Target,
  Zap,
} from "lucide-react";
import { useTrading } from "../../context/TradingContext";
import { ContractCategory, ContractDirection } from "../../types/trading";
import { TradingChart } from "../chart/TradingChart";

const PRESETS = [1, 5, 10, 25, 50, 100];

export const MobileTradingView: React.FC = () => {
  const {
    contractCategory,
    setContractCategory,
    tradingMode,
    setTradingMode,
    stakeBasis,
    setStakeBasis,
    stakeAmount,
    setStakeAmount,
    barrierDigit,
    setBarrierDigit,
    targetProfit,
    setTargetProfit,
    stopLoss,
    setStopLoss,
    multiplier,
    setMultiplier,
    autoBotRunning,
    autoDirection,
    startAutoBot,
    stopAutoBot,
    getQuoteForDirection,
    placeTrade,
    sessionStats,
    t,
  } = useTrading();

  const [chartExpanded, setChartExpanded] = useState(false);

  const leftDir: ContractDirection =
    contractCategory === "even_odd"
      ? "EVEN"
      : contractCategory === "match_differ"
      ? "MATCH"
      : "OVER";
  const rightDir: ContractDirection =
    contractCategory === "even_odd"
      ? "ODD"
      : contractCategory === "match_differ"
      ? "DIFFER"
      : "UNDER";

  const leftQuote = getQuoteForDirection(leftDir);
  const rightQuote = getQuoteForDirection(rightDir);

  const handleAction = (dir: ContractDirection) => {
    if (tradingMode === "AUTO") {
      if (autoBotRunning && autoDirection === dir) {
        stopAutoBot();
      } else {
        startAutoBot(dir);
      }
    } else {
      placeTrade(dir);
    }
  };

  return (
    <div className="md:hidden flex flex-col pb-20">
      {/* Contract Category Strip */}
      <div className="grid grid-cols-3 gap-1 px-2 py-1.5 bg-[var(--bg-secondary)] border-b border-[var(--border-subtle)]">
        {(
          [
            {
              id: "match_differ",
              label: "Matches/Differs",
              icon: <Target className="w-3.5 h-3.5 shrink-0" />,
            },
            {
              id: "even_odd",
              label: "Even/Odd",
              icon: <Grid2x2 className="w-3.5 h-3.5 shrink-0" />,
            },
            {
              id: "over_under",
              label: "Over/Under",
              icon: <ArrowDownUp className="w-3.5 h-3.5 shrink-0" />,
            },
          ] as { id: ContractCategory; label: string; icon: React.ReactNode }[]
        ).map((tab) => {
          const active = contractCategory === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setContractCategory(tab.id)}
              className={`inline-flex items-center justify-center gap-1 h-9 px-1.5 rounded-lg text-[11px] font-semibold transition-colors whitespace-nowrap truncate ${
                active
                  ? "bg-[var(--gold-tint)] border border-[var(--gold-primary)] text-[var(--gold-primary)]"
                  : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              {tab.icon}
              <span className="truncate">{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Interactive Chart + 10-Digit Distribution */}
      <TradingChart
        mobile
        expanded={chartExpanded}
        onToggleExpand={() => setChartExpanded((v) => !v)}
      />

      {/* Mobile Trading Controls */}
      <div className="px-3 pt-3 space-y-2.5">
        {/* AUTO / MANUAL Toggle */}
        <div className="grid grid-cols-2 p-1 rounded-xl bg-[var(--bg-input)] border border-[var(--border-main)]">
          {(["AUTO", "MANUAL"] as const).map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => {
                setTradingMode(mode);
                if (mode === "MANUAL" && autoBotRunning) stopAutoBot();
              }}
              className={`h-9 rounded-lg text-[12px] font-bold transition-colors ${
                tradingMode === mode
                  ? "bg-[var(--gold-primary)] text-[#111318]"
                  : "text-[var(--text-secondary)]"
              }`}
            >
              {mode}
            </button>
          ))}
        </div>

        {/* Barrier Digit Selector when Match/Differ or Over/Under */}
        {(contractCategory === "match_differ" || contractCategory === "over_under") && (
          <div className="p-2.5 rounded-xl bg-[var(--bg-card)] border border-[var(--border-main)]">
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[11px] font-semibold text-[var(--text-secondary)]">
                {contractCategory === "match_differ" ? "Target Digit" : "Digit Barrier"}
              </span>
              <span className="font-mono-num text-[11px] font-bold text-[var(--gold-primary)]">
                Digit {barrierDigit}
              </span>
            </div>
            <div className="grid grid-cols-5 gap-1">
              {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setBarrierDigit(d)}
                  className={`h-8 rounded-lg font-mono-num text-[12px] font-bold border ${
                    barrierDigit === d
                      ? "bg-[var(--gold-primary)] border-[var(--gold-primary)] text-[#111318]"
                      : "bg-[var(--bg-input)] border-[var(--border-subtle)] text-[var(--text-primary)]"
                  }`}
                >
                  {d}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Stake Stepper Row */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() =>
              setStakeAmount(Math.max(0.35, Number((stakeAmount - 1).toFixed(2))))
            }
            aria-label="Decrease stake"
            className="w-11 h-12 rounded-xl bg-[var(--bg-card)] border border-[var(--border-main)] flex items-center justify-center text-[var(--text-primary)] shrink-0"
          >
            <Minus className="w-4 h-4" />
          </button>

          <div className="flex-1 h-12 px-3 rounded-xl bg-[var(--bg-input)] border border-[var(--border-main)] flex flex-col items-center justify-center relative">
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                {stakeBasis === "stake" ? "Stake" : "Payout"}
              </span>
              <button
                type="button"
                onClick={() =>
                  setStakeBasis(stakeBasis === "stake" ? "payout" : "stake")
                }
                className="text-[10px] font-semibold text-[var(--gold-primary)] underline"
              >
                Switch
              </button>
            </div>
            <div className="flex items-center gap-1">
              <span className="text-[13px] font-semibold text-[var(--gold-primary)]">$</span>
              <input
                type="number"
                step="0.5"
                min="0.35"
                max="5000"
                aria-label="Stake amount"
                value={stakeAmount}
                onChange={(e) => setStakeAmount(Number(e.target.value))}
                className="w-20 bg-transparent text-center font-mono-num text-[17px] font-bold text-[var(--text-primary)] focus:outline-none"
              />
            </div>
          </div>

          <button
            type="button"
            onClick={() =>
              setStakeAmount(Math.min(5000, Number((stakeAmount + 1).toFixed(2))))
            }
            aria-label="Increase stake"
            className="w-11 h-12 rounded-xl bg-[var(--bg-card)] border border-[var(--border-main)] flex items-center justify-center text-[var(--text-primary)] shrink-0"
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>

        {/* Quick Stake Presets */}
        <div className="grid grid-cols-6 gap-1">
          {PRESETS.map((val) => (
            <button
              key={val}
              type="button"
              onClick={() => setStakeAmount(val)}
              className={`h-8 rounded-lg border font-mono-num text-[11px] font-semibold ${
                stakeAmount === val
                  ? "bg-[var(--gold-tint)] border-[var(--gold-primary)] text-[var(--gold-primary)]"
                  : "bg-[var(--bg-card)] border-[var(--border-main)] text-[var(--text-secondary)]"
              }`}
            >
              ${val}
            </button>
          ))}
        </div>

        {/* 3-Column Risk Management Cards */}
        <div className="grid grid-cols-3 gap-1.5">
          <div className="p-2 rounded-xl bg-[var(--bg-card)] border border-[var(--border-main)]">
            <label className="block text-[9px] font-bold text-[var(--success)] truncate">
              {t.targetProfit}
            </label>
            <div className="flex items-center gap-0.5 font-mono-num mt-0.5">
              <span className="text-[11px] text-[var(--text-muted)]">$</span>
              <input
                type="number"
                value={targetProfit}
                onChange={(e) => setTargetProfit(Math.max(1, Number(e.target.value)))}
                className="w-full bg-transparent text-[13px] font-bold text-[var(--text-primary)] focus:outline-none"
              />
            </div>
          </div>

          <div className="p-2 rounded-xl bg-[var(--bg-card)] border border-[var(--border-main)]">
            <label className="block text-[9px] font-bold text-[var(--danger)] truncate">
              {t.stopLoss}
            </label>
            <div className="flex items-center gap-0.5 font-mono-num mt-0.5">
              <span className="text-[11px] text-[var(--text-muted)]">$</span>
              <input
                type="number"
                value={stopLoss}
                onChange={(e) => setStopLoss(Math.max(1, Number(e.target.value)))}
                className="w-full bg-transparent text-[13px] font-bold text-[var(--text-primary)] focus:outline-none"
              />
            </div>
          </div>

          <div className="p-2 rounded-xl bg-[var(--bg-card)] border border-[var(--border-main)]">
            <label className="block text-[9px] font-bold text-[var(--gold-primary)] truncate">
              {t.multiplier}
            </label>
            <div className="flex items-center gap-0.5 font-mono-num mt-0.5">
              <span className="text-[11px] text-[var(--text-muted)]">x</span>
              <input
                type="number"
                step="0.1"
                value={multiplier}
                onChange={(e) =>
                  setMultiplier(Math.max(1, Math.min(10, Number(e.target.value))))
                }
                className="w-full bg-transparent text-[13px] font-bold text-[var(--text-primary)] focus:outline-none"
              />
            </div>
          </div>
        </div>

        {/* Last Session Summary Strip */}
        <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-[var(--bg-card)] border border-[var(--border-subtle)] text-[11px] font-mono-num">
          <span className="text-[var(--text-muted)]">
            LAST {sessionStats.totalTrades}T · {sessionStats.wins}W · {sessionStats.losses}L
          </span>
          <div className="flex items-center gap-2">
            <span
              className={`font-bold ${
                sessionStats.netPL >= 0 ? "text-[var(--success)]" : "text-[var(--danger)]"
              }`}
            >
              {sessionStats.netPL >= 0 ? "+" : "-"}${Math.abs(sessionStats.netPL).toFixed(2)}
            </span>
          </div>
        </div>

        {/* Active Auto Banner */}
        {tradingMode === "AUTO" && autoBotRunning && (
          <div className="flex items-center justify-between p-2.5 rounded-xl bg-[var(--gold-tint)] border border-[var(--gold-primary)]">
            <span className="inline-flex items-center gap-1.5 text-[12px] font-bold text-[var(--text-primary)]">
              <Zap className="w-3.5 h-3.5 text-[var(--gold-primary)]" />
              Auto {autoDirection} Active
            </span>
            <button
              type="button"
              onClick={stopAutoBot}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[var(--danger)] text-white text-[11px] font-semibold"
            >
              <Square className="w-3 h-3 fill-current" />
              Stop
            </button>
          </div>
        )}

        {/* Dual Side-by-Side Execution Buttons */}
        {(() => {
          const isLeftStopping =
            tradingMode === "AUTO" && autoBotRunning && autoDirection === leftDir;
          const isRightStopping =
            tradingMode === "AUTO" && autoBotRunning && autoDirection === rightDir;
          return (
            <div className="grid grid-cols-2 gap-2 pt-0.5">
              <button
                type="button"
                disabled={!isLeftStopping && !leftQuote.valid}
                onClick={() => handleAction(leftDir)}
                className={`flex items-center justify-between px-3 py-2.5 rounded-xl disabled:opacity-40 transition-colors min-h-[54px] ${
                  isLeftStopping
                    ? "bg-[var(--danger)] hover:bg-[var(--danger-hover)] text-white"
                    : "bg-[var(--success)] hover:bg-[var(--success-hover)] text-[#111318]"
                }`}
              >
                <div className="text-left">
                  <div className="inline-flex items-center gap-1.5 text-[14px] font-bold leading-tight">
                    {isLeftStopping && <Square className="w-3.5 h-3.5 fill-current shrink-0" />}
                    <span>
                      {isLeftStopping
                        ? "Stop Auto"
                        : contractCategory === "even_odd"
                        ? "Even"
                        : contractCategory === "match_differ"
                        ? `Match ${barrierDigit}`
                        : `Over ${barrierDigit}`}
                    </span>
                  </div>
                  <div className="font-mono-num text-[11px] font-semibold opacity-85">
                    {isLeftStopping ? "Tap to stop" : `${leftQuote.returnPct.toFixed(1)}%`}
                  </div>
                </div>
                <div className="text-right font-mono-num">
                  {isLeftStopping ? (
                    <>
                      <div className="text-[11px] font-bold uppercase tracking-wider">
                        Running
                      </div>
                      <div className="text-[10px] font-semibold opacity-85">{leftDir}</div>
                    </>
                  ) : (
                    <>
                      <div className="text-[13px] font-bold">
                        ${leftQuote.payout.toFixed(2)}
                      </div>
                      <div className="text-[10px] font-semibold opacity-80">Payout</div>
                    </>
                  )}
                </div>
              </button>

              <button
                type="button"
                disabled={!isRightStopping && !rightQuote.valid}
                onClick={() => handleAction(rightDir)}
                className="flex items-center justify-between px-3 py-2.5 rounded-xl bg-[var(--danger)] hover:bg-[var(--danger-hover)] disabled:opacity-40 text-white transition-colors min-h-[54px]"
              >
                <div className="text-left">
                  <div className="inline-flex items-center gap-1.5 text-[14px] font-bold leading-tight">
                    {isRightStopping && <Square className="w-3.5 h-3.5 fill-current shrink-0" />}
                    <span>
                      {isRightStopping
                        ? "Stop Auto"
                        : contractCategory === "even_odd"
                        ? "Odd"
                        : contractCategory === "match_differ"
                        ? `Differ ${barrierDigit}`
                        : `Under ${barrierDigit}`}
                    </span>
                  </div>
                  <div className="font-mono-num text-[11px] font-semibold opacity-90">
                    {isRightStopping ? "Tap to stop" : `${rightQuote.returnPct.toFixed(1)}%`}
                  </div>
                </div>
                <div className="text-right font-mono-num">
                  {isRightStopping ? (
                    <>
                      <div className="text-[11px] font-bold uppercase tracking-wider">
                        Running
                      </div>
                      <div className="text-[10px] font-semibold opacity-85">{rightDir}</div>
                    </>
                  ) : (
                    <>
                      <div className="text-[13px] font-bold">
                        ${rightQuote.payout.toFixed(2)}
                      </div>
                      <div className="text-[10px] font-semibold opacity-85">Payout</div>
                    </>
                  )}
                </div>
              </button>
            </div>
          );
        })()}
      </div>
    </div>
  );
};

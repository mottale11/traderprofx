import React from "react";
import {
  ArrowDownRight,
  ArrowUpRight,
  Grid2x2,
  Minus,
  Play,
  Plus,
  Square,
  Target,
  Triangle,
  Zap,
} from "lucide-react";
import { useTrading } from "../../context/TradingContext";
import { ContractCategory, ContractDirection } from "../../types/trading";

const PRESETS = [1, 5, 10, 25, 50, 100];

export const ExecutionPanel: React.FC = () => {
  const {
    tradingMode,
    setTradingMode,
    contractCategory,
    setContractCategory,
    stakeBasis,
    setStakeBasis,
    stakeAmount,
    setStakeAmount,
    barrierDigit,
    setBarrierDigit,
    ticksDuration,
    setTicksDuration,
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

  const adjustStake = (delta: number) => {
    const next = Math.max(0.35, Math.min(5000, Number((stakeAmount + delta).toFixed(2))));
    setStakeAmount(next);
  };

  // Quotes based on category
  const primaryLeftDir: ContractDirection =
    contractCategory === "even_odd"
      ? "EVEN"
      : contractCategory === "match_differ"
      ? "MATCH"
      : "OVER";

  const primaryRightDir: ContractDirection =
    contractCategory === "even_odd"
      ? "ODD"
      : contractCategory === "match_differ"
      ? "DIFFER"
      : "UNDER";

  const leftQuote = getQuoteForDirection(primaryLeftDir);
  const rightQuote = getQuoteForDirection(primaryRightDir);
  const displayPayout = leftQuote.payout;

  return (
    <aside
      aria-label="Order execution panel"
      className="hidden md:flex flex-col w-[308px] lg:w-[330px] bg-[var(--bg-secondary)] border-l border-[var(--border-main)] shrink-0 min-h-0"
    >
      <div className="flex-1 overflow-y-auto thin-scrollbar p-3.5 space-y-3">
        {/* AUTO / MANUAL Segmented Mode */}
        <div className="grid grid-cols-2 p-1 rounded-xl bg-[var(--bg-input)] border border-[var(--border-main)]">
          {(["AUTO", "MANUAL"] as const).map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => {
                setTradingMode(mode);
                if (mode === "MANUAL" && autoBotRunning) {
                  stopAutoBot();
                }
              }}
              className={`h-8 rounded-lg text-[12px] font-bold tracking-wide transition-colors ${
                tradingMode === mode
                  ? "bg-[var(--gold-primary)] text-[#111318]"
                  : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              {mode}
            </button>
          ))}
        </div>

        {/* Contract Category Tabs */}
        <div className="grid grid-cols-3 gap-1.5">
          {(
            [
              { id: "even_odd", label: "Even / Odd" },
              { id: "match_differ", label: "Match / Differ" },
              { id: "over_under", label: "Over / Under" },
            ] as { id: ContractCategory; label: string }[]
          ).map((cat) => {
            const active = contractCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setContractCategory(cat.id)}
                className={`h-9 px-1.5 rounded-lg border text-[11px] font-semibold whitespace-nowrap transition-colors ${
                  active
                    ? "bg-[var(--gold-primary)] border-[var(--gold-primary)] text-[#111318]"
                    : "bg-[var(--bg-card)] border-[var(--border-main)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--text-muted)]"
                }`}
              >
                {cat.label}
              </button>
            );
          })}
        </div>

        {/* Barrier Selector for Match/Differ & Over/Under */}
        {(contractCategory === "match_differ" || contractCategory === "over_under") && (
          <div className="p-2.5 rounded-xl bg-[var(--bg-card)] border border-[var(--border-main)]">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[11px] font-semibold text-[var(--text-secondary)]">
                {contractCategory === "match_differ"
                  ? "Last Digit Prediction"
                  : "Digit Barrier"}
              </span>
              <span className="font-mono-num text-[11px] font-bold text-[var(--gold-primary)]">
                Digit {barrierDigit}
              </span>
            </div>
            <div className="grid grid-cols-5 gap-1.5">
              {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setBarrierDigit(d)}
                  className={`h-8 rounded-lg font-mono-num text-[12px] font-bold border transition-colors ${
                    barrierDigit === d
                      ? "bg-[var(--gold-primary)] border-[var(--gold-primary)] text-[#111318]"
                      : "bg-[var(--bg-input)] border-[var(--border-subtle)] text-[var(--text-primary)] hover:border-[var(--gold-border)]"
                  }`}
                >
                  {d}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Stake / Payout Header + Segmented Basis */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-[var(--text-secondary)]">
              {stakeBasis === "stake" ? t.stakeAmount : "Target Payout"}
            </span>
            <div className="inline-flex p-0.5 rounded-lg bg-[var(--bg-input)] border border-[var(--border-main)]">
              {(["stake", "payout"] as const).map((basis) => (
                <button
                  key={basis}
                  type="button"
                  onClick={() => setStakeBasis(basis)}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors ${
                    stakeBasis === basis
                      ? "bg-[var(--gold-primary)] text-[#111318]"
                      : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  {basis === "stake" ? "Stake" : "Payout"}
                </button>
              ))}
            </div>
          </div>

          {/* Numeric Stepper */}
          <div className="flex items-center justify-between h-12 px-2 rounded-xl bg-[var(--bg-input)] border border-[var(--border-main)] focus-within:border-[var(--gold-primary)] transition-colors">
            <button
              type="button"
              onClick={() => adjustStake(-1)}
              aria-label="Decrease amount"
              className="w-8 h-8 rounded-lg flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
            >
              <Minus className="w-4 h-4" />
            </button>

            <div className="flex items-center justify-center gap-1 flex-1">
              <span className="text-[14px] font-semibold text-[var(--gold-primary)]">$</span>
              <input
                type="number"
                step="0.5"
                min="0.35"
                max="5000"
                aria-label="Stake or payout amount"
                value={stakeAmount}
                onChange={(e) => setStakeAmount(Number(e.target.value))}
                className="w-24 bg-transparent text-center font-mono-num text-[20px] font-bold text-[var(--text-primary)] focus:outline-none"
              />
            </div>

            <button
              type="button"
              onClick={() => adjustStake(1)}
              aria-label="Increase amount"
              className="w-8 h-8 rounded-lg flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>

          {/* Min/Max Validation Notice */}
          {(leftQuote.stake < 0.35 || leftQuote.stake > 5000) && (
            <p className="text-[11px] text-[var(--danger)] font-medium">
              Stake must be between $0.35 and $5,000.00 USD.
            </p>
          )}

          {/* Quick Stake Presets */}
          <div className="grid grid-cols-6 gap-1">
            {PRESETS.map((val) => {
              const selected = stakeAmount === val;
              return (
                <button
                  key={val}
                  type="button"
                  onClick={() => setStakeAmount(val)}
                  className={`h-8 rounded-lg border font-mono-num text-[11px] font-semibold transition-colors ${
                    selected
                      ? "bg-[var(--gold-tint)] border-[var(--gold-primary)] text-[var(--gold-primary)]"
                      : "bg-[var(--bg-card)] border-[var(--border-main)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  ${val}
                </button>
              );
            })}
          </div>
        </div>

        {/* Payout Summary + Tick Duration */}
        <div className="grid grid-cols-3 gap-2">
          <div className="col-span-2 flex items-center justify-between px-3 py-2.5 rounded-xl bg-[var(--bg-card)] border border-[var(--border-main)]">
            <span className="text-[12px] text-[var(--text-secondary)]">
              {stakeBasis === "stake" ? t.payout : "Stake"}
            </span>
            <span className="font-mono-num text-[14px] font-bold text-[var(--text-primary)]">
              {stakeBasis === "stake"
                ? `${displayPayout.toFixed(2)} USD`
                : `${leftQuote.stake.toFixed(2)} USD`}
            </span>
          </div>

          <div className="flex items-center justify-between px-2.5 py-2 rounded-xl bg-[var(--bg-card)] border border-[var(--border-main)]">
            <span className="text-[11px] text-[var(--text-muted)]">Ticks</span>
            <select
              aria-label="Contract tick duration"
              value={ticksDuration}
              onChange={(e) => setTicksDuration(Number(e.target.value))}
              className="bg-transparent font-mono-num text-[12px] font-bold text-[var(--gold-primary)] focus:outline-none cursor-pointer"
            >
              {[1, 2, 3, 4, 5].map((n) => (
                <option key={n} value={n} className="bg-[var(--bg-card)] text-[var(--text-primary)]">
                  {n}T
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Risk Management Cards: Target Profit, Stop Loss, Multiplier */}
        <div className="grid grid-cols-3 gap-2">
          <div className="p-2.5 rounded-xl bg-[var(--bg-card)] border border-[var(--border-main)]">
            <label className="block text-[10px] font-semibold text-[var(--success)] mb-1 truncate">
              {t.targetProfit}
            </label>
            <div className="flex items-center gap-1 font-mono-num">
              <span className="text-[12px] text-[var(--text-muted)]">$</span>
              <input
                type="number"
                min="1"
                value={targetProfit}
                onChange={(e) => setTargetProfit(Math.max(1, Number(e.target.value)))}
                className="w-full bg-transparent text-[13px] font-bold text-[var(--text-primary)] focus:outline-none"
              />
            </div>
          </div>

          <div className="p-2.5 rounded-xl bg-[var(--bg-card)] border border-[var(--border-main)]">
            <label className="block text-[10px] font-semibold text-[var(--danger)] mb-1 truncate">
              {t.stopLoss}
            </label>
            <div className="flex items-center gap-1 font-mono-num">
              <span className="text-[12px] text-[var(--text-muted)]">$</span>
              <input
                type="number"
                min="1"
                value={stopLoss}
                onChange={(e) => setStopLoss(Math.max(1, Number(e.target.value)))}
                className="w-full bg-transparent text-[13px] font-bold text-[var(--text-primary)] focus:outline-none"
              />
            </div>
          </div>

          <div className="p-2.5 rounded-xl bg-[var(--bg-card)] border border-[var(--border-main)]">
            <label className="block text-[10px] font-semibold text-[var(--gold-primary)] mb-1 truncate">
              {t.multiplier}
            </label>
            <div className="flex items-center gap-1 font-mono-num">
              <span className="text-[12px] text-[var(--text-muted)]">x</span>
              <input
                type="number"
                step="0.1"
                min="1"
                max="10"
                value={multiplier}
                onChange={(e) =>
                  setMultiplier(Math.max(1, Math.min(10, Number(e.target.value))))
                }
                className="w-full bg-transparent text-[13px] font-bold text-[var(--text-primary)] focus:outline-none"
              />
            </div>
          </div>
        </div>

        {/* Last Session Strip */}
        <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-[var(--bg-card)] border border-[var(--border-subtle)] text-[11px] font-mono-num">
          <span className="text-[var(--text-muted)]">
            LAST {sessionStats.totalTrades}T · {sessionStats.wins}W · {sessionStats.losses}L
          </span>
          <span
            className={`font-bold ${
              sessionStats.netPL >= 0 ? "text-[var(--success)]" : "text-[var(--danger)]"
            }`}
          >
            {sessionStats.netPL >= 0 ? "+" : "-"}${Math.abs(sessionStats.netPL).toFixed(2)}
          </span>
        </div>

        {/* Active Auto Bot Status Banner */}
        {tradingMode === "AUTO" && autoBotRunning && (
          <div className="flex items-center justify-between p-2.5 rounded-xl bg-[var(--gold-tint)] border border-[var(--gold-primary)]">
            <div className="flex items-center gap-2">
              <Zap className="w-4 h-4 text-[var(--gold-primary)]" />
              <div>
                <div className="text-[12px] font-bold text-[var(--text-primary)]">
                  Auto Running · {autoDirection}
                </div>
                <div className="text-[10px] text-[var(--text-secondary)]">
                  Martingale x{multiplier} active
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={stopAutoBot}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[var(--danger)] text-white text-[11px] font-semibold"
            >
              <Square className="w-3 h-3 fill-current" />
              <span>Stop</span>
            </button>
          </div>
        )}
      </div>

      {/* Pinned Execution Buttons Footer */}
      <div className="p-3.5 pt-2.5 border-t border-[var(--border-main)] bg-[var(--bg-secondary)] space-y-2.5 shrink-0">
        {contractCategory === "even_odd" && (() => {
          const isEvenStopping =
            tradingMode === "AUTO" && autoBotRunning && autoDirection === "EVEN";
          const isOddStopping =
            tradingMode === "AUTO" && autoBotRunning && autoDirection === "ODD";
          return (
            <>
              <button
                type="button"
                onClick={() => handleAction("EVEN")}
                className={`w-full flex items-center justify-between px-3.5 py-3 rounded-xl border transition-colors text-left ${
                  isEvenStopping
                    ? "bg-[var(--danger)] hover:bg-[var(--danger-hover)] border-[var(--danger)] text-white"
                    : "bg-[var(--success-bg)] hover:bg-[var(--success)]/20 border-[var(--success-border)]"
                }`}
              >
                <div className="flex items-center gap-3">
                  <div
                    className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                      isEvenStopping
                        ? "bg-black/20 text-white"
                        : "bg-[var(--success)] text-[#111318]"
                    }`}
                  >
                    {isEvenStopping ? (
                      <Square className="w-4 h-4 fill-current" />
                    ) : (
                      <Grid2x2 className="w-4 h-4" />
                    )}
                  </div>
                  <div>
                    <div
                      className={`text-[14px] font-bold ${
                        isEvenStopping ? "text-white" : "text-[var(--text-primary)]"
                      }`}
                    >
                      {isEvenStopping ? "Stop Auto (Even)" : "Even"}
                    </div>
                    <div
                      className={`text-[11px] ${
                        isEvenStopping ? "text-white/85" : "text-[var(--text-secondary)]"
                      }`}
                    >
                      {isEvenStopping
                        ? "Click to stop auto trading"
                        : `Win prob ${leftQuote.winProbPct.toFixed(0)}%${
                            tradingMode === "AUTO" ? " · Auto" : ""
                          }`}
                    </div>
                  </div>
                </div>
                <div className="text-right font-mono-num">
                  {isEvenStopping ? (
                    <>
                      <div className="text-[12px] font-bold uppercase tracking-wider text-white">
                        Running
                      </div>
                      <div className="text-[11px] text-white/85">Tap to stop</div>
                    </>
                  ) : (
                    <>
                      <div className="text-[13px] font-bold text-[var(--text-primary)]">
                        {leftQuote.payout.toFixed(2)} USD
                      </div>
                      <div className="text-[12px] font-bold text-[var(--success)]">
                        {leftQuote.returnPct.toFixed(2)}%
                      </div>
                    </>
                  )}
                </div>
              </button>

              <button
                type="button"
                onClick={() => handleAction("ODD")}
                className={`w-full flex items-center justify-between px-3.5 py-3 rounded-xl border transition-colors text-left ${
                  isOddStopping
                    ? "bg-[var(--danger)] hover:bg-[var(--danger-hover)] border-[var(--danger)] text-white"
                    : "bg-[var(--danger-bg)] hover:bg-[var(--danger)]/20 border-[var(--danger-border)]"
                }`}
              >
                <div className="flex items-center gap-3">
                  <div
                    className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                      isOddStopping
                        ? "bg-black/20 text-white"
                        : "bg-[var(--danger)] text-white"
                    }`}
                  >
                    {isOddStopping ? (
                      <Square className="w-4 h-4 fill-current" />
                    ) : (
                      <Triangle className="w-4 h-4" />
                    )}
                  </div>
                  <div>
                    <div
                      className={`text-[14px] font-bold ${
                        isOddStopping ? "text-white" : "text-[var(--text-primary)]"
                      }`}
                    >
                      {isOddStopping ? "Stop Auto (Odd)" : "Odd"}
                    </div>
                    <div
                      className={`text-[11px] ${
                        isOddStopping ? "text-white/85" : "text-[var(--text-secondary)]"
                      }`}
                    >
                      {isOddStopping
                        ? "Click to stop auto trading"
                        : `Win prob ${rightQuote.winProbPct.toFixed(0)}%${
                            tradingMode === "AUTO" ? " · Auto" : ""
                          }`}
                    </div>
                  </div>
                </div>
                <div className="text-right font-mono-num">
                  {isOddStopping ? (
                    <>
                      <div className="text-[12px] font-bold uppercase tracking-wider text-white">
                        Running
                      </div>
                      <div className="text-[11px] text-white/85">Tap to stop</div>
                    </>
                  ) : (
                    <>
                      <div className="text-[13px] font-bold text-[var(--text-primary)]">
                        {rightQuote.payout.toFixed(2)} USD
                      </div>
                      <div className="text-[12px] font-bold text-[var(--danger)]">
                        {rightQuote.returnPct.toFixed(2)}%
                      </div>
                    </>
                  )}
                </div>
              </button>
            </>
          );
        })()}

        {contractCategory === "match_differ" && (() => {
          const isMatchStopping =
            tradingMode === "AUTO" && autoBotRunning && autoDirection === "MATCH";
          const isDifferStopping =
            tradingMode === "AUTO" && autoBotRunning && autoDirection === "DIFFER";
          return (
            <>
              <button
                type="button"
                onClick={() => handleAction("MATCH")}
                className={`w-full flex items-center justify-between px-3.5 py-3 rounded-xl border transition-colors text-left ${
                  isMatchStopping
                    ? "bg-[var(--danger)] hover:bg-[var(--danger-hover)] border-[var(--danger)] text-white"
                    : "bg-[var(--success-bg)] hover:bg-[var(--success)]/20 border-[var(--success-border)]"
                }`}
              >
                <div className="flex items-center gap-3">
                  <div
                    className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                      isMatchStopping
                        ? "bg-black/20 text-white"
                        : "bg-[var(--success)] text-[#111318]"
                    }`}
                  >
                    {isMatchStopping ? (
                      <Square className="w-4 h-4 fill-current" />
                    ) : (
                      <Target className="w-4 h-4" />
                    )}
                  </div>
                  <div>
                    <div
                      className={`text-[14px] font-bold ${
                        isMatchStopping ? "text-white" : "text-[var(--text-primary)]"
                      }`}
                    >
                      {isMatchStopping
                        ? `Stop Auto (Matches ${barrierDigit})`
                        : `Matches ${barrierDigit}`}
                    </div>
                    <div
                      className={`text-[11px] ${
                        isMatchStopping ? "text-white/85" : "text-[var(--text-secondary)]"
                      }`}
                    >
                      {isMatchStopping
                        ? "Click to stop auto trading"
                        : `Prob ${leftQuote.winProbPct.toFixed(0)}%${
                            tradingMode === "AUTO" ? " · Auto" : ""
                          }`}
                    </div>
                  </div>
                </div>
                <div className="text-right font-mono-num">
                  {isMatchStopping ? (
                    <>
                      <div className="text-[12px] font-bold uppercase tracking-wider text-white">
                        Running
                      </div>
                      <div className="text-[11px] text-white/85">Tap to stop</div>
                    </>
                  ) : (
                    <>
                      <div className="text-[13px] font-bold text-[var(--text-primary)]">
                        {leftQuote.payout.toFixed(2)} USD
                      </div>
                      <div className="text-[12px] font-bold text-[var(--success)]">
                        {leftQuote.returnPct.toFixed(2)}%
                      </div>
                    </>
                  )}
                </div>
              </button>

              <button
                type="button"
                onClick={() => handleAction("DIFFER")}
                className={`w-full flex items-center justify-between px-3.5 py-3 rounded-xl border transition-colors text-left ${
                  isDifferStopping
                    ? "bg-[var(--danger)] hover:bg-[var(--danger-hover)] border-[var(--danger)] text-white"
                    : "bg-[var(--danger-bg)] hover:bg-[var(--danger)]/20 border-[var(--danger-border)]"
                }`}
              >
                <div className="flex items-center gap-3">
                  <div
                    className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                      isDifferStopping
                        ? "bg-black/20 text-white"
                        : "bg-[var(--danger)] text-white"
                    }`}
                  >
                    {isDifferStopping ? (
                      <Square className="w-4 h-4 fill-current" />
                    ) : (
                      <Play className="w-4 h-4" />
                    )}
                  </div>
                  <div>
                    <div
                      className={`text-[14px] font-bold ${
                        isDifferStopping ? "text-white" : "text-[var(--text-primary)]"
                      }`}
                    >
                      {isDifferStopping
                        ? `Stop Auto (Differs ${barrierDigit})`
                        : `Differs ${barrierDigit}`}
                    </div>
                    <div
                      className={`text-[11px] ${
                        isDifferStopping ? "text-white/85" : "text-[var(--text-secondary)]"
                      }`}
                    >
                      {isDifferStopping
                        ? "Click to stop auto trading"
                        : `Prob ${rightQuote.winProbPct.toFixed(0)}%${
                            tradingMode === "AUTO" ? " · Auto" : ""
                          }`}
                    </div>
                  </div>
                </div>
                <div className="text-right font-mono-num">
                  {isDifferStopping ? (
                    <>
                      <div className="text-[12px] font-bold uppercase tracking-wider text-white">
                        Running
                      </div>
                      <div className="text-[11px] text-white/85">Tap to stop</div>
                    </>
                  ) : (
                    <>
                      <div className="text-[13px] font-bold text-[var(--text-primary)]">
                        {rightQuote.payout.toFixed(2)} USD
                      </div>
                      <div className="text-[12px] font-bold text-[var(--danger)]">
                        {rightQuote.returnPct.toFixed(2)}%
                      </div>
                    </>
                  )}
                </div>
              </button>
            </>
          );
        })()}

        {contractCategory === "over_under" && (() => {
          const isOverStopping =
            tradingMode === "AUTO" && autoBotRunning && autoDirection === "OVER";
          const isUnderStopping =
            tradingMode === "AUTO" && autoBotRunning && autoDirection === "UNDER";
          return (
            <>
              <button
                type="button"
                disabled={!isOverStopping && !leftQuote.valid}
                onClick={() => handleAction("OVER")}
                className={`w-full flex items-center justify-between px-3.5 py-3 rounded-xl border disabled:opacity-40 disabled:cursor-not-allowed transition-colors text-left ${
                  isOverStopping
                    ? "bg-[var(--danger)] hover:bg-[var(--danger-hover)] border-[var(--danger)] text-white"
                    : "bg-[var(--success-bg)] hover:bg-[var(--success)]/20 border-[var(--success-border)]"
                }`}
              >
                <div className="flex items-center gap-3">
                  <div
                    className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                      isOverStopping
                        ? "bg-black/20 text-white"
                        : "bg-[var(--success)] text-[#111318]"
                    }`}
                  >
                    {isOverStopping ? (
                      <Square className="w-4 h-4 fill-current" />
                    ) : (
                      <ArrowUpRight className="w-4 h-4" />
                    )}
                  </div>
                  <div>
                    <div
                      className={`text-[14px] font-bold ${
                        isOverStopping ? "text-white" : "text-[var(--text-primary)]"
                      }`}
                    >
                      {isOverStopping
                        ? `Stop Auto (Over ${barrierDigit})`
                        : `Over ${barrierDigit}`}
                    </div>
                    <div
                      className={`text-[11px] ${
                        isOverStopping ? "text-white/85" : "text-[var(--text-secondary)]"
                      }`}
                    >
                      {isOverStopping
                        ? "Click to stop auto trading"
                        : leftQuote.valid
                        ? `Prob ${leftQuote.winProbPct.toFixed(0)}%${
                            tradingMode === "AUTO" ? " · Auto" : ""
                          }`
                        : leftQuote.reason}
                    </div>
                  </div>
                </div>
                <div className="text-right font-mono-num">
                  {isOverStopping ? (
                    <>
                      <div className="text-[12px] font-bold uppercase tracking-wider text-white">
                        Running
                      </div>
                      <div className="text-[11px] text-white/85">Tap to stop</div>
                    </>
                  ) : (
                    <>
                      <div className="text-[13px] font-bold text-[var(--text-primary)]">
                        {leftQuote.payout.toFixed(2)} USD
                      </div>
                      <div className="text-[12px] font-bold text-[var(--success)]">
                        {leftQuote.returnPct.toFixed(2)}%
                      </div>
                    </>
                  )}
                </div>
              </button>

              <button
                type="button"
                disabled={!isUnderStopping && !rightQuote.valid}
                onClick={() => handleAction("UNDER")}
                className={`w-full flex items-center justify-between px-3.5 py-3 rounded-xl border disabled:opacity-40 disabled:cursor-not-allowed transition-colors text-left ${
                  isUnderStopping
                    ? "bg-[var(--danger)] hover:bg-[var(--danger-hover)] border-[var(--danger)] text-white"
                    : "bg-[var(--danger-bg)] hover:bg-[var(--danger)]/20 border-[var(--danger-border)]"
                }`}
              >
                <div className="flex items-center gap-3">
                  <div
                    className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                      isUnderStopping
                        ? "bg-black/20 text-white"
                        : "bg-[var(--danger)] text-white"
                    }`}
                  >
                    {isUnderStopping ? (
                      <Square className="w-4 h-4 fill-current" />
                    ) : (
                      <ArrowDownRight className="w-4 h-4" />
                    )}
                  </div>
                  <div>
                    <div
                      className={`text-[14px] font-bold ${
                        isUnderStopping ? "text-white" : "text-[var(--text-primary)]"
                      }`}
                    >
                      {isUnderStopping
                        ? `Stop Auto (Under ${barrierDigit})`
                        : `Under ${barrierDigit}`}
                    </div>
                    <div
                      className={`text-[11px] ${
                        isUnderStopping ? "text-white/85" : "text-[var(--text-secondary)]"
                      }`}
                    >
                      {isUnderStopping
                        ? "Click to stop auto trading"
                        : rightQuote.valid
                        ? `Prob ${rightQuote.winProbPct.toFixed(0)}%${
                            tradingMode === "AUTO" ? " · Auto" : ""
                          }`
                        : rightQuote.reason}
                    </div>
                  </div>
                </div>
                <div className="text-right font-mono-num">
                  {isUnderStopping ? (
                    <>
                      <div className="text-[12px] font-bold uppercase tracking-wider text-white">
                        Running
                      </div>
                      <div className="text-[11px] text-white/85">Tap to stop</div>
                    </>
                  ) : (
                    <>
                      <div className="text-[13px] font-bold text-[var(--text-primary)]">
                        {rightQuote.payout.toFixed(2)} USD
                      </div>
                      <div className="text-[12px] font-bold text-[var(--danger)]">
                        {rightQuote.returnPct.toFixed(2)}%
                      </div>
                    </>
                  )}
                </div>
              </button>
            </>
          );
        })()}
      </div>
    </aside>
  );
};

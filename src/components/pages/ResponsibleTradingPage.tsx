import React from "react";
import { AlertTriangle, ArrowLeft, ShieldCheck } from "lucide-react";
import { useTrading } from "../../context/TradingContext";

export const ResponsibleTradingPage: React.FC = () => {
  const { limits, updateLimits, setActivePage, pushToast } = useTrading();

  const applyCoolOff = (hours: number) => {
    const until = Date.now() + hours * 3600 * 1000;
    updateLimits({ enabled: true, selfExclusionUntil: until });
    pushToast({
      title: "Cool-Off Activated",
      description: `Order placement paused for ${hours} hours.`,
      variant: "info",
    });
  };

  const clearCoolOff = () => {
    updateLimits({ selfExclusionUntil: null });
    pushToast({
      title: "Trading Cool-Off Cleared",
      variant: "gold",
    });
  };

  const isExcluded =
    limits.enabled &&
    limits.selfExclusionUntil !== null &&
    Date.now() < limits.selfExclusionUntil;

  return (
    <div className="flex-1 overflow-y-auto thin-scrollbar p-4 sm:p-6 lg:p-8 pb-24 md:pb-8">
      <div className="max-w-4xl mx-auto space-y-6">
        <div>
          <button
            type="button"
            onClick={() => setActivePage("trade")}
            className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[var(--text-secondary)] hover:text-[var(--gold-primary)] mb-1.5"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Trading Terminal</span>
          </button>
          <h1 className="text-[22px] sm:text-[24px] font-bold text-[var(--text-primary)] flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-[var(--gold-primary)]" />
            <span>Responsible Trading Controls</span>
          </h1>
          <p className="text-[13px] text-[var(--text-secondary)] mt-0.5">
            Set enforceable stake caps and cool-off intervals directly on your trading engine.
          </p>
        </div>

        <div className="p-5 rounded-xl bg-[var(--bg-card)] border border-[var(--border-main)] space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-[var(--border-subtle)]">
            <div>
              <div className="text-[14px] font-semibold text-[var(--text-primary)]">
                Enforce Trading Limits
              </div>
              <div className="text-[12px] text-[var(--text-secondary)]">
                Block new orders automatically when your daily stake limit is reached.
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={limits.enabled}
              onClick={() => {
                updateLimits({ enabled: !limits.enabled });
                pushToast({
                  title: !limits.enabled ? "Limits Enabled" : "Limits Disabled",
                  variant: "gold",
                });
              }}
              className={`relative w-12 h-6 rounded-full transition-colors ${
                limits.enabled ? "bg-[var(--gold-primary)]" : "bg-[var(--border-main)]"
              }`}
            >
              <span
                className={`block w-4.5 h-4.5 rounded-full bg-[#111318] transition-transform ${
                  limits.enabled ? "translate-x-6.5" : "translate-x-1"
                }`}
              />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-[12px] font-medium text-[var(--text-secondary)] mb-1">
                Daily Stake Limit (USD)
              </label>
              <input
                type="number"
                min="10"
                value={limits.dailyStakeLimit}
                onChange={(e) =>
                  updateLimits({ dailyStakeLimit: Math.max(10, Number(e.target.value)) })
                }
                className="w-full h-10 px-3 rounded-lg bg-[var(--bg-input)] border border-[var(--border-main)] font-mono-num text-[14px] font-bold text-[var(--text-primary)] focus:outline-none focus:border-[var(--gold-primary)]"
              />
            </div>

            <div>
              <label className="block text-[12px] font-medium text-[var(--text-secondary)] mb-1">
                Daily Loss Cap (USD)
              </label>
              <input
                type="number"
                min="10"
                value={limits.dailyLossLimit}
                onChange={(e) =>
                  updateLimits({ dailyLossLimit: Math.max(10, Number(e.target.value)) })
                }
                className="w-full h-10 px-3 rounded-lg bg-[var(--bg-input)] border border-[var(--border-main)] font-mono-num text-[14px] font-bold text-[var(--text-primary)] focus:outline-none focus:border-[var(--gold-primary)]"
              />
            </div>

            <div>
              <label className="block text-[12px] font-medium text-[var(--text-secondary)] mb-1">
                Session Reminder (Mins)
              </label>
              <input
                type="number"
                min="15"
                value={limits.sessionTimeLimitMins}
                onChange={(e) =>
                  updateLimits({
                    sessionTimeLimitMins: Math.max(15, Number(e.target.value)),
                  })
                }
                className="w-full h-10 px-3 rounded-lg bg-[var(--bg-input)] border border-[var(--border-main)] font-mono-num text-[14px] font-bold text-[var(--text-primary)] focus:outline-none focus:border-[var(--gold-primary)]"
              />
            </div>
          </div>
        </div>

        {/* Cool-Off / Self Exclusion */}
        <div className="p-5 rounded-xl bg-[var(--bg-card)] border border-[var(--border-main)] space-y-4">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-[var(--warning)] shrink-0 mt-0.5" />
            <div>
              <h2 className="text-[15px] font-semibold text-[var(--text-primary)]">
                Self-Exclusion & Cool-Off
              </h2>
              <p className="text-[12px] text-[var(--text-secondary)] mt-0.5">
                Temporarily pause all order placement across Demo and Real accounts.
              </p>
            </div>
          </div>

          {isExcluded ? (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl bg-[var(--danger-bg)] border border-[var(--danger-border)]">
              <div className="text-[12px] text-[var(--danger)] font-medium">
                Cool-off active until{" "}
                {new Date(limits.selfExclusionUntil!).toLocaleString()}
              </div>
              <button
                type="button"
                onClick={clearCoolOff}
                className="px-3.5 py-1.5 rounded-lg bg-[var(--bg-card)] border border-[var(--border-main)] text-[12px] font-semibold text-[var(--text-primary)]"
              >
                End Cool-Off
              </button>
            </div>
          ) : (
            <div className="flex flex-wrap gap-2">
              {[24, 48, 168].map((hrs) => (
                <button
                  key={hrs}
                  type="button"
                  onClick={() => applyCoolOff(hrs)}
                  className="px-4 py-2 rounded-lg border border-[var(--border-main)] bg-[var(--bg-input)] hover:border-[var(--danger)] text-[12px] font-semibold text-[var(--text-primary)] transition-colors"
                >
                  Pause {hrs === 168 ? "7 Days" : `${hrs} Hours`}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

import React from "react";
import {
  Activity,
  ArrowDownCircle,
  ArrowRight,
  ArrowUpCircle,
  Bot,
  Compass,
  RefreshCw,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import { useTrading } from "../../context/TradingContext";
import { PlatformMode } from "../../types/trading";

export const TradersHubPage: React.FC = () => {
  const {
    demoBalance,
    realBalance,
    accountType,
    setAccountType,
    resetDemoBalance,
    setActivePage,
    setMobileTab,
    platformMode,
    setPlatformMode,
    instruments,
    allTicksMap,
    selectInstrument,
    sessionStats,
  } = useTrading();

  const launchPlatform = (mode: PlatformMode) => {
    setPlatformMode(mode);
    setActivePage("trade");
    setMobileTab("trade");
  };

  return (
    <div className="flex-1 overflow-y-auto thin-scrollbar p-4 sm:p-6 lg:p-8 pb-24 md:pb-8">
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Top Heading */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h1 className="text-[22px] sm:text-[24px] font-bold text-[var(--text-primary)] tracking-tight">
              Trader's Hub
            </h1>
            <p className="text-[13px] text-[var(--text-secondary)] mt-0.5">
              Manage your trading wallets, launch execution terminals, and monitor live synthetic indices.
            </p>
          </div>
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setActivePage("landing")}
              className="inline-flex items-center justify-center h-10 px-4 rounded-xl border border-[var(--border-main)] bg-[var(--bg-card)] hover:border-[var(--gold-border)] text-[var(--text-primary)] text-[13px] font-medium transition-colors whitespace-nowrap"
            >
              Platform Overview
            </button>
            <button
              type="button"
              onClick={() => launchPlatform(platformMode)}
              className="inline-flex items-center justify-center gap-2 h-10 px-4 rounded-xl bg-[var(--gold-primary)] hover:bg-[var(--gold-hover)] text-[#111318] text-[13px] font-semibold transition-colors whitespace-nowrap"
            >
              <span>Open Trading Terminal</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Account Wallets Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Real Account Card */}
          <div
            className={`p-5 rounded-xl bg-[var(--bg-card)] border transition-colors ${
              accountType === "real"
                ? "border-[var(--gold-primary)]"
                : "border-[var(--border-main)]"
            }`}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <span className="w-8 h-8 rounded-lg bg-[var(--success-bg)] text-[var(--success)] font-bold text-xs flex items-center justify-center border border-[var(--success-border)]">
                  R
                </span>
                <div>
                  <div className="text-[14px] font-semibold text-[var(--text-primary)]">
                    Real USD Wallet
                  </div>
                  <div className="text-[12px] text-[var(--text-muted)]">
                    Live trading · Instant settlement
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setAccountType("real")}
                className={`px-3 py-1 rounded-lg text-[12px] font-semibold border transition-colors ${
                  accountType === "real"
                    ? "bg-[var(--gold-primary)] border-[var(--gold-primary)] text-[#111318]"
                    : "bg-[var(--bg-elevated)] border-[var(--border-main)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                {accountType === "real" ? "Active" : "Select"}
              </button>
            </div>

            <div className="mt-4 font-mono-num text-[26px] font-bold text-[var(--text-primary)]">
              ${realBalance.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              <span className="text-[13px] font-medium text-[var(--text-muted)] ml-1.5">
                USD
              </span>
            </div>

            <div className="mt-4 flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => setActivePage("deposit")}
                className="flex-1 inline-flex items-center justify-center gap-1.5 h-9 rounded-lg bg-[var(--gold-primary)] hover:bg-[var(--gold-hover)] text-[#111318] text-[13px] font-semibold"
              >
                <ArrowDownCircle className="w-4 h-4" />
                <span>Deposit</span>
              </button>
              <button
                type="button"
                onClick={() => setActivePage("withdraw")}
                className="flex-1 inline-flex items-center justify-center gap-1.5 h-9 rounded-lg border border-[var(--border-main)] bg-[var(--bg-elevated)] hover:bg-[var(--border-main)] text-[var(--text-primary)] text-[13px] font-medium"
              >
                <ArrowUpCircle className="w-4 h-4" />
                <span>Withdraw</span>
              </button>
            </div>
          </div>

          {/* Demo Account Card */}
          <div
            className={`p-5 rounded-xl bg-[var(--bg-card)] border transition-colors ${
              accountType === "demo"
                ? "border-[var(--gold-primary)]"
                : "border-[var(--border-main)]"
            }`}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <span className="w-8 h-8 rounded-lg bg-[var(--gold-tint)] text-[var(--gold-primary)] font-bold text-xs flex items-center justify-center border border-[var(--gold-border)]">
                  D
                </span>
                <div>
                  <div className="text-[14px] font-semibold text-[var(--text-primary)]">
                    Demo USD Wallet
                  </div>
                  <div className="text-[12px] text-[var(--text-muted)]">
                    Risk-free strategy environment
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setAccountType("demo")}
                className={`px-3 py-1 rounded-lg text-[12px] font-semibold border transition-colors ${
                  accountType === "demo"
                    ? "bg-[var(--gold-primary)] border-[var(--gold-primary)] text-[#111318]"
                    : "bg-[var(--bg-elevated)] border-[var(--border-main)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                {accountType === "demo" ? "Active" : "Select"}
              </button>
            </div>

            <div className="mt-4 flex items-baseline justify-between">
              <div className="font-mono-num text-[26px] font-bold text-[var(--text-primary)]">
                ${demoBalance.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                <span className="text-[13px] font-medium text-[var(--text-muted)] ml-1.5">
                  USD
                </span>
              </div>
              <span
                className={`font-mono-num text-[12px] font-semibold ${
                  sessionStats.netPL >= 0 ? "text-[var(--success)]" : "text-[var(--danger)]"
                }`}
              >
                Session: {sessionStats.netPL >= 0 ? "+" : ""}${sessionStats.netPL.toFixed(2)}
              </span>
            </div>

            <div className="mt-4 flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setAccountType("demo");
                  launchPlatform("Traderprofx Trader");
                }}
                className="flex-1 h-9 rounded-lg bg-[var(--bg-elevated)] hover:bg-[var(--border-main)] text-[var(--text-primary)] text-[13px] font-semibold"
              >
                Trade Demo
              </button>
              <button
                type="button"
                onClick={resetDemoBalance}
                className="inline-flex items-center justify-center gap-1.5 h-9 px-3.5 rounded-lg border border-[var(--border-main)] bg-[var(--bg-input)] hover:border-[var(--gold-border)] text-[var(--gold-primary)] text-[13px] font-medium"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Reset $10k</span>
              </button>
            </div>
          </div>
        </div>

        {/* Execution Platforms */}
        <div>
          <h2 className="text-[15px] font-semibold text-[var(--text-primary)] mb-3">
            Trading Platforms
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {[
              {
                mode: "Traderprofx Trader" as PlatformMode,
                tag: "TP",
                title: "Traderprofx Trader",
                desc: "High-speed synthetic tick chart with digit analytics and instant contract execution.",
                icon: <Activity className="w-5 h-5" />,
              },
              {
                mode: "Traderprofx Bot" as PlatformMode,
                tag: "BT",
                title: "Traderprofx Auto Engine",
                desc: "Automated Martingale execution with strict Target Profit and Stop Loss guardrails.",
                icon: <Bot className="w-5 h-5" />,
              },
              {
                mode: "SmartTrader" as PlatformMode,
                tag: "ST",
                title: "SmartTrader",
                desc: "Multi-tick Even/Odd, Match/Differ, and Over/Under barrier contract workbench.",
                icon: <Compass className="w-5 h-5" />,
              },
            ].map((plat) => (
              <div
                key={plat.mode}
                className="p-4 rounded-xl bg-[var(--bg-card)] border border-[var(--border-main)] flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <div className="w-10 h-10 rounded-lg bg-[var(--gold-tint)] border border-[var(--gold-border)] text-[var(--gold-primary)] flex items-center justify-center">
                      {plat.icon}
                    </div>
                    <span className="font-mono-num text-[11px] font-bold text-[var(--text-muted)]">
                      {plat.tag}
                    </span>
                  </div>
                  <h3 className="text-[15px] font-semibold text-[var(--text-primary)]">
                    {plat.title}
                  </h3>
                  <p className="text-[12px] text-[var(--text-secondary)] mt-1">
                    {plat.desc}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => launchPlatform(plat.mode)}
                  className="mt-4 w-full h-9 rounded-lg border border-[var(--border-main)] bg-[var(--bg-elevated)] hover:border-[var(--gold-primary)] hover:text-[var(--gold-primary)] text-[13px] font-semibold text-[var(--text-primary)] transition-colors"
                >
                  Launch {plat.tag}
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Live Synthetic Market Watchlist */}
        <div>
          <h2 className="text-[15px] font-semibold text-[var(--text-primary)] mb-3">
            Live Synthetic Indices
          </h2>
          <div className="rounded-xl bg-[var(--bg-card)] border border-[var(--border-main)] overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[var(--border-main)] text-[11px] font-semibold text-[var(--text-muted)] bg-[var(--bg-secondary)]">
                    <th className="py-3 px-4">Instrument</th>
                    <th className="py-3 px-4">Category</th>
                    <th className="py-3 px-4 text-right">Live Price</th>
                    <th className="py-3 px-4 text-right">Session Change</th>
                    <th className="py-3 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)] text-[13px]">
                  {instruments.map((inst) => {
                    const hist = allTicksMap[inst.symbol] ?? [];
                    const last = hist[hist.length - 1];
                    const first = hist[0];
                    const deltaPct =
                      last && first && first.quote !== 0
                        ? ((last.quote - first.quote) / first.quote) * 100
                        : 0;
                    const up = deltaPct >= 0;

                    return (
                      <tr
                        key={inst.symbol}
                        className="hover:bg-[var(--bg-elevated)]/40 transition-colors"
                      >
                        <td className="py-3 px-4 font-semibold text-[var(--text-primary)] whitespace-nowrap">
                          {inst.name}
                        </td>
                        <td className="py-3 px-4 text-[var(--text-secondary)] whitespace-nowrap">
                          {inst.category}
                        </td>
                        <td className="py-3 px-4 text-right font-mono-num font-semibold text-[var(--text-primary)] whitespace-nowrap">
                          {last ? last.formatted : inst.basePrice.toFixed(inst.decimals)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono-num whitespace-nowrap">
                          <span
                            className={`inline-flex items-center gap-1 font-semibold ${
                              up ? "text-[var(--success)]" : "text-[var(--danger)]"
                            }`}
                          >
                            {up ? (
                              <TrendingUp className="w-3.5 h-3.5" />
                            ) : (
                              <TrendingDown className="w-3.5 h-3.5" />
                            )}
                            {up ? "+" : ""}
                            {deltaPct.toFixed(2)}%
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => {
                              selectInstrument(inst.symbol);
                              setActivePage("trade");
                              setMobileTab("trade");
                            }}
                            className="px-3 py-1.5 rounded-lg bg-[var(--gold-tint)] hover:bg-[var(--gold-primary)] text-[var(--gold-primary)] hover:text-[#111318] border border-[var(--gold-border)] text-[12px] font-semibold transition-colors"
                          >
                            Trade
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

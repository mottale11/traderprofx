import React, { useState } from "react";
import { Bell, ChevronDown, Menu, RefreshCw, Volume2, VolumeX } from "lucide-react";
import { useTrading } from "../../context/TradingContext";
import { PalOptionLogo } from "../ui/PalOptionLogo";

export const MobileHeader: React.FC = () => {
  const {
    setDrawerOpen,
    setActivePage,
    setMobileTab,
    accountType,
    setAccountType,
    demoBalance,
    realBalance,
    currentBalance,
    resetDemoBalance,
    soundEnabled,
    toggleSound,
    unreadCount,
    notifications,
    markAllNotificationsRead,
    t,
  } = useTrading();

  const [balDropdown, setBalDropdown] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);

  return (
    <header className="md:hidden sticky top-0 z-30 flex items-center justify-between h-[52px] px-2.5 bg-[var(--bg-secondary)] border-b border-[var(--border-main)] shrink-0">
      <div className="flex items-center gap-1.5 min-w-0">
        <button
          type="button"
          onClick={() => setDrawerOpen(true)}
          aria-label="Open navigation menu"
          className="w-10 h-10 -ml-1 rounded-lg flex items-center justify-center text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] transition-colors"
        >
          <Menu className="w-5 h-5" />
        </button>

        <button
          type="button"
          onClick={() => {
            setActivePage("trade");
            setMobileTab("trade");
          }}
          aria-label="Traderprofx Home"
          className="shrink-0"
        >
          <PalOptionLogo size={28} />
        </button>

        {/* Account Balance Dropdown */}
        <div className="relative ml-0.5">
          <button
            type="button"
            onClick={() => {
              setBalDropdown((v) => !v);
              setNotifOpen(false);
            }}
            className="inline-flex items-center gap-1.5 h-8 px-2 rounded-lg border border-[var(--border-main)] bg-[var(--bg-card)] text-[12px] font-semibold whitespace-nowrap"
          >
            <span
              className={`w-4 h-4 rounded text-[10px] font-bold flex items-center justify-center ${
                accountType === "demo"
                  ? "bg-[var(--gold-tint)] text-[var(--gold-primary)]"
                  : "bg-[var(--success-bg)] text-[var(--success)]"
              }`}
            >
              {accountType === "demo" ? "D" : "R"}
            </span>
            <span className="font-mono-num text-[var(--text-primary)]">
              ${currentBalance.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </span>
            <ChevronDown className="w-3 h-3 text-[var(--text-muted)]" />
          </button>

          {balDropdown && (
            <>
              <div
                className="fixed inset-0 z-40"
                onClick={() => setBalDropdown(false)}
              />
              <div className="absolute left-0 mt-1.5 w-64 rounded-xl bg-[var(--bg-card)] border border-[var(--border-main)] shadow-2xl p-2 z-50">
                <button
                  type="button"
                  onClick={() => {
                    setAccountType("real");
                    setBalDropdown(false);
                  }}
                  className={`w-full flex items-center justify-between p-2.5 rounded-lg mb-1 ${
                    accountType === "real"
                      ? "bg-[var(--gold-tint)] border border-[var(--gold-border)]"
                      : "hover:bg-[var(--bg-elevated)]"
                  }`}
                >
                  <span className="text-[12px] font-semibold text-[var(--text-primary)]">
                    Real Account
                  </span>
                  <span className="font-mono-num text-[12px] font-semibold text-[var(--text-primary)]">
                    ${realBalance.toFixed(2)}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAccountType("demo");
                    setBalDropdown(false);
                  }}
                  className={`w-full flex items-center justify-between p-2.5 rounded-lg ${
                    accountType === "demo"
                      ? "bg-[var(--gold-tint)] border border-[var(--gold-border)]"
                      : "hover:bg-[var(--bg-elevated)]"
                  }`}
                >
                  <span className="text-[12px] font-semibold text-[var(--text-primary)]">
                    Demo Account
                  </span>
                  <span className="font-mono-num text-[12px] font-semibold text-[var(--text-primary)]">
                    ${demoBalance.toFixed(2)}
                  </span>
                </button>
                <div className="my-1.5 border-t border-[var(--border-subtle)]" />
                <button
                  type="button"
                  onClick={() => {
                    resetDemoBalance();
                    setBalDropdown(false);
                  }}
                  className="w-full flex items-center justify-center gap-1.5 py-2 rounded-lg bg-[var(--bg-elevated)] text-[11px] font-semibold text-[var(--gold-primary)]"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Reset Demo ($10,000)</span>
                </button>
              </div>
            </>
          )}
        </div>
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={toggleSound}
          aria-label={soundEnabled ? "Mute audio" : "Unmute audio"}
          className="w-8 h-8 rounded-lg border border-[var(--border-main)] bg-[var(--bg-card)] flex items-center justify-center text-[var(--text-secondary)]"
        >
          {soundEnabled ? (
            <Volume2 className="w-3.5 h-3.5 text-[var(--gold-primary)]" />
          ) : (
            <VolumeX className="w-3.5 h-3.5" />
          )}
        </button>

        <button
          type="button"
          onClick={() => setActivePage("deposit")}
          className="h-8 px-2.5 rounded-lg bg-[var(--gold-primary)] hover:bg-[var(--gold-hover)] text-[#111318] text-[12px] font-semibold whitespace-nowrap"
        >
          {t.deposit}
        </button>

        <div className="relative">
          <button
            type="button"
            onClick={() => {
              setNotifOpen((v) => !v);
              setBalDropdown(false);
            }}
            aria-label="Notifications"
            className="relative w-8 h-8 rounded-lg border border-[var(--border-main)] bg-[var(--bg-card)] flex items-center justify-center text-[var(--text-secondary)]"
          >
            <Bell className="w-3.5 h-3.5" />
            {unreadCount > 0 && (
              <span className="absolute -top-1 -right-1 w-3.5 h-3.5 rounded-full bg-[var(--gold-primary)] text-[#111318] text-[9px] font-bold flex items-center justify-center">
                {unreadCount}
              </span>
            )}
          </button>

          {notifOpen && (
            <>
              <div
                className="fixed inset-0 z-40"
                onClick={() => setNotifOpen(false)}
              />
              <div className="absolute right-0 mt-1.5 w-72 rounded-xl bg-[var(--bg-card)] border border-[var(--border-main)] shadow-2xl p-3 z-50">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[12px] font-semibold text-[var(--text-primary)]">
                    Notifications
                  </span>
                  <button
                    type="button"
                    onClick={markAllNotificationsRead}
                    className="text-[11px] font-medium text-[var(--gold-primary)]"
                  >
                    Mark all read
                  </button>
                </div>
                <div className="space-y-1.5 max-h-56 overflow-y-auto">
                  {notifications.map((n) => (
                    <div
                      key={n.id}
                      className="p-2 rounded-lg bg-[var(--bg-input)] border border-[var(--border-subtle)]"
                    >
                      <div className="text-[12px] font-semibold text-[var(--text-primary)]">
                        {n.title}
                      </div>
                      <div className="text-[11px] text-[var(--text-secondary)]">
                        {n.message}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </header>
  );
};

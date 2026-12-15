import React, { useEffect, useRef, useState } from "react";
import {
  ArrowDownCircle,
  ArrowUpCircle,
  Bell,
  Check,
  ChevronDown,
  History,
  Home,
  LayoutGrid,
  LogOut,
  MessageSquare,
  Moon,
  RefreshCw,
  Settings,
  Sparkles,
  Sun,
  User,
  Volume2,
  VolumeX,
} from "lucide-react";
import { useTrading } from "../../context/TradingContext";
import { AppPage, PlatformMode } from "../../types/trading";
import { PalOptionLogo } from "../ui/PalOptionLogo";

const PLATFORM_MODES: { id: PlatformMode; tag: string; desc: string }[] = [
  { id: "Traderprofx Trader", tag: "TP", desc: "Synthetic & digit terminal" },
  { id: "Traderprofx Bot", tag: "BT", desc: "Automated execution engine" },
  { id: "SmartTrader", tag: "ST", desc: "Classic contract workbench" },
];

interface HeaderProps {
  onRequestLogout?: () => void;
}

export const Header: React.FC<HeaderProps> = ({ onRequestLogout }) => {
  const {
    activePage,
    setActivePage,
    platformMode,
    setPlatformMode,
    accountType,
    setAccountType,
    demoBalance,
    realBalance,
    currentBalance,
    resetDemoBalance,
    soundEnabled,
    toggleSound,
    theme,
    toggleTheme,
    notifications,
    unreadCount,
    markAllNotificationsRead,
    user,
    chatOpen,
    setChatOpen,
    logout,
    t,
  } = useTrading();

  const [platformMenuOpen, setPlatformMenuOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [notifMenuOpen, setNotifMenuOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);

  const platformRef = useRef<HTMLDivElement>(null);
  const accountRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (platformRef.current && !platformRef.current.contains(e.target as Node)) {
        setPlatformMenuOpen(false);
      }
      if (accountRef.current && !accountRef.current.contains(e.target as Node)) {
        setAccountMenuOpen(false);
      }
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifMenuOpen(false);
      }
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setProfileMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, []);

  const navItems: { page: AppPage; label: string; icon: React.ReactNode }[] = [
    { page: "hub", label: t.tradersHub, icon: <Home className="w-4 h-4" /> },
    { page: "deposit", label: t.deposit, icon: <ArrowDownCircle className="w-4 h-4" /> },
    { page: "withdraw", label: t.withdraw, icon: <ArrowUpCircle className="w-4 h-4" /> },
    { page: "history", label: t.history, icon: <History className="w-4 h-4" /> },
    { page: "chat", label: t.chat, icon: <MessageSquare className="w-4 h-4" /> },
  ];

  const activePlatformTag =
    PLATFORM_MODES.find((p) => p.id === platformMode)?.tag ?? "TP";

  return (
    <header className="hidden md:flex items-center justify-between h-16 px-4 lg:px-5 bg-[var(--bg-secondary)] border-b border-[var(--border-main)] shrink-0 z-30">
      {/* Left Navigation Zone */}
      <div className="flex items-center gap-1.5 lg:gap-2 min-w-0">
        <button
          type="button"
          onClick={() => setActivePage("trade")}
          aria-label="Traderprofx Trading Terminal"
          className="flex items-center gap-2 pr-2 rounded-lg focus-visible:outline-2 focus-visible:outline-[var(--gold-primary)]"
        >
          <PalOptionLogo size={32} />
        </button>

        <nav className="flex items-center gap-0.5 lg:gap-1" aria-label="Primary navigation">
          {navItems.map((item) => {
            const isChat = item.page === "chat";
            const isActive = isChat ? chatOpen : activePage === item.page;
            return (
              <button
                key={item.page}
                type="button"
                aria-expanded={isChat ? chatOpen : undefined}
                onClick={() => {
                  if (isChat) {
                    setChatOpen(!chatOpen);
                  } else {
                    setActivePage(item.page);
                  }
                }}
                className={`inline-flex items-center gap-1.5 px-2.5 lg:px-3 py-2 rounded-lg text-[13px] font-medium whitespace-nowrap shrink-0 transition-colors focus-visible:outline-2 focus-visible:outline-[var(--gold-primary)] ${
                  isActive
                    ? "text-[var(--gold-primary)] bg-[var(--gold-tint)]"
                    : "text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]/60"
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Platform Selector */}
        <div className="relative ml-1" ref={platformRef}>
          <button
            type="button"
            onClick={() => setPlatformMenuOpen((v) => !v)}
            className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border text-[13px] font-medium whitespace-nowrap shrink-0 transition-colors ${
              activePage === "trade"
                ? "bg-[var(--bg-card)] border-[var(--border-main)] text-[var(--text-primary)]"
                : "bg-[var(--bg-input)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            }`}
          >
            <span className="inline-flex items-center justify-center px-1.5 py-0.5 text-[10px] font-bold rounded bg-[var(--gold-tint)] text-[var(--gold-primary)] border border-[var(--gold-border)]">
              {activePlatformTag}
            </span>
            <span>{platformMode}</span>
            <ChevronDown className="w-3.5 h-3.5 text-[var(--text-muted)]" />
          </button>

          {platformMenuOpen && (
            <div className="absolute left-0 mt-2 w-64 rounded-xl bg-[var(--bg-card)] border border-[var(--border-main)] shadow-xl p-1.5 z-50">
              {PLATFORM_MODES.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    setPlatformMode(m.id);
                    setActivePage("trade");
                    setPlatformMenuOpen(false);
                  }}
                  className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-left transition-colors ${
                    platformMode === m.id
                      ? "bg-[var(--gold-tint)] text-[var(--text-primary)]"
                      : "hover:bg-[var(--bg-elevated)] text-[var(--text-secondary)]"
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <span className="inline-flex items-center justify-center w-7 h-7 rounded-md bg-[var(--bg-elevated)] text-[11px] font-bold text-[var(--gold-primary)]">
                      {m.tag}
                    </span>
                    <div>
                      <div className="text-[13px] font-semibold text-[var(--text-primary)]">
                        {m.id}
                      </div>
                      <div className="text-[11px] text-[var(--text-muted)]">{m.desc}</div>
                    </div>
                  </div>
                  {platformMode === m.id && (
                    <Check className="w-4 h-4 text-[var(--gold-primary)]" />
                  )}
                </button>
              ))}
              <div className="my-1 border-t border-[var(--border-subtle)]" />
              <button
                type="button"
                onClick={() => {
                  setActivePage("hub");
                  setPlatformMenuOpen(false);
                }}
                className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-[12px] font-medium text-[var(--gold-primary)] hover:bg-[var(--bg-elevated)]"
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                <span>Explore all platforms in Trader's Hub</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Right Controls & Wallet Zone */}
      <div className="flex items-center gap-2 shrink-0">
        {/* AI Analyst Button */}
        <button
          type="button"
          onClick={() => setActivePage("ai")}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-[13px] font-semibold whitespace-nowrap shrink-0 transition-colors ${
            activePage === "ai"
              ? "bg-[var(--gold-primary)] border-[var(--gold-primary)] text-[#111318]"
              : "bg-[var(--gold-tint)] border-[var(--gold-border)] text-[var(--gold-primary)] hover:bg-[var(--gold-primary)]/20"
          }`}
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>{t.aiAnalyst}</span>
        </button>

        {/* Sound Toggle */}
        <button
          type="button"
          onClick={toggleSound}
          aria-label={soundEnabled ? "Mute trading audio" : "Enable trading audio"}
          title={soundEnabled ? "Sound On" : "Sound Off"}
          className="w-9 h-9 rounded-lg border border-[var(--border-main)] bg-[var(--bg-card)] flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] transition-colors"
        >
          {soundEnabled ? (
            <Volume2 className="w-4 h-4 text-[var(--gold-primary)]" />
          ) : (
            <VolumeX className="w-4 h-4" />
          )}
        </button>

        {/* Theme Toggle */}
        <button
          type="button"
          onClick={toggleTheme}
          aria-label={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
          title={theme === "dark" ? "Light theme" : "Midnight Gold dark theme"}
          className="w-9 h-9 rounded-lg border border-[var(--border-main)] bg-[var(--bg-card)] flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] transition-colors"
        >
          {theme === "dark" ? (
            <Sun className="w-4 h-4 text-[var(--gold-primary)]" />
          ) : (
            <Moon className="w-4 h-4 text-[var(--gold-primary)]" />
          )}
        </button>

        {/* Account Currency & Balance Dropdown */}
        <div className="relative" ref={accountRef}>
          <button
            type="button"
            onClick={() => setAccountMenuOpen((v) => !v)}
            className="inline-flex items-center gap-2 h-9 px-3 rounded-lg border border-[var(--border-main)] bg-[var(--bg-card)] hover:bg-[var(--bg-elevated)] transition-colors whitespace-nowrap shrink-0"
          >
            <span
              className={`inline-flex items-center justify-center w-5 h-5 rounded text-[11px] font-bold ${
                accountType === "demo"
                  ? "bg-[var(--gold-tint)] text-[var(--gold-primary)] border border-[var(--gold-border)]"
                  : "bg-[var(--success-bg)] text-[var(--success)] border border-[var(--success-border)]"
              }`}
            >
              {accountType === "demo" ? "D" : "R"}
            </span>
            <span className="font-mono-num text-[13px] font-semibold text-[var(--text-primary)]">
              $ {currentBalance.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </span>
            <ChevronDown className="w-3.5 h-3.5 text-[var(--text-muted)]" />
          </button>

          {accountMenuOpen && (
            <div className="absolute right-0 mt-2 w-72 rounded-xl bg-[var(--bg-card)] border border-[var(--border-main)] shadow-xl p-2 z-50">
              <div className="px-2.5 py-1.5 text-[11px] font-semibold text-[var(--text-muted)]">
                Switch Trading Account
              </div>
              <button
                type="button"
                onClick={() => {
                  setAccountType("real");
                  setAccountMenuOpen(false);
                }}
                className={`w-full flex items-center justify-between p-2.5 rounded-lg mb-1 transition-colors ${
                  accountType === "real"
                    ? "bg-[var(--gold-tint)] border border-[var(--gold-border)]"
                    : "hover:bg-[var(--bg-elevated)]"
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <span className="w-7 h-7 rounded-md bg-[var(--success-bg)] text-[var(--success)] font-bold text-xs flex items-center justify-center">
                    R
                  </span>
                  <div className="text-left">
                    <div className="text-[13px] font-semibold text-[var(--text-primary)]">
                      Real USD Account
                    </div>
                    <div className="text-[11px] text-[var(--text-muted)]">Live funds</div>
                  </div>
                </div>
                <span className="font-mono-num text-[13px] font-semibold text-[var(--text-primary)]">
                  ${realBalance.toFixed(2)}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setAccountType("demo");
                  setAccountMenuOpen(false);
                }}
                className={`w-full flex items-center justify-between p-2.5 rounded-lg transition-colors ${
                  accountType === "demo"
                    ? "bg-[var(--gold-tint)] border border-[var(--gold-border)]"
                    : "hover:bg-[var(--bg-elevated)]"
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <span className="w-7 h-7 rounded-md bg-[var(--gold-tint)] text-[var(--gold-primary)] font-bold text-xs flex items-center justify-center">
                    D
                  </span>
                  <div className="text-left">
                    <div className="text-[13px] font-semibold text-[var(--text-primary)]">
                      Demo USD Account
                    </div>
                    <div className="text-[11px] text-[var(--text-muted)]">Virtual funds</div>
                  </div>
                </div>
                <span className="font-mono-num text-[13px] font-semibold text-[var(--text-primary)]">
                  ${demoBalance.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </span>
              </button>

              <div className="my-2 border-t border-[var(--border-subtle)]" />
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    resetDemoBalance();
                    setAccountMenuOpen(false);
                  }}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-lg bg-[var(--bg-elevated)] hover:bg-[var(--border-main)] text-[12px] font-medium text-[var(--text-primary)] transition-colors"
                >
                  <RefreshCw className="w-3.5 h-3.5 text-[var(--gold-primary)]" />
                  <span>Reset Demo</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActivePage("deposit");
                    setAccountMenuOpen(false);
                  }}
                  className="flex-1 py-2 px-2.5 rounded-lg bg-[var(--gold-primary)] hover:bg-[var(--gold-hover)] text-[12px] font-semibold text-[#111318] transition-colors"
                >
                  {t.deposit}
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Primary Gold Deposit CTA */}
        <button
          type="button"
          onClick={() => setActivePage("deposit")}
          className="h-9 px-4 rounded-lg bg-[var(--gold-primary)] hover:bg-[var(--gold-hover)] active:bg-[var(--gold-pressed)] text-[#111318] text-[13px] font-semibold whitespace-nowrap shrink-0 transition-colors"
        >
          {t.deposit}
        </button>

        {/* Notifications */}
        <div className="relative" ref={notifRef}>
          <button
            type="button"
            onClick={() => setNotifMenuOpen((v) => !v)}
            aria-label="Notifications"
            className="relative w-9 h-9 rounded-lg border border-[var(--border-main)] bg-[var(--bg-card)] flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] transition-colors"
          >
            <Bell className="w-4 h-4" />
            {unreadCount > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-[var(--gold-primary)] text-[#111318] text-[10px] font-bold flex items-center justify-center tabular-nums">
                {unreadCount}
              </span>
            )}
          </button>

          {notifMenuOpen && (
            <div className="absolute right-0 mt-2 w-80 rounded-xl bg-[var(--bg-card)] border border-[var(--border-main)] shadow-xl p-3 z-50">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[13px] font-semibold text-[var(--text-primary)]">
                  Notifications
                </span>
                <button
                  type="button"
                  onClick={markAllNotificationsRead}
                  className="text-[11px] font-medium text-[var(--gold-primary)] hover:underline"
                >
                  Mark all read
                </button>
              </div>
              <div className="space-y-1.5 max-h-64 overflow-y-auto thin-scrollbar">
                {notifications.length === 0 ? (
                  <p className="text-[12px] text-[var(--text-muted)] py-4 text-center">
                    No notifications yet.
                  </p>
                ) : (
                  notifications.map((n) => (
                    <div
                      key={n.id}
                      className={`p-2.5 rounded-lg border text-left ${
                        n.read
                          ? "bg-[var(--bg-input)] border-[var(--border-subtle)]"
                          : "bg-[var(--gold-tint)] border-[var(--gold-border)]"
                      }`}
                    >
                      <div className="text-[12px] font-semibold text-[var(--text-primary)]">
                        {n.title}
                      </div>
                      <div className="text-[11px] text-[var(--text-secondary)] mt-0.5">
                        {n.message}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        {/* Profile / Account Settings / Logout Pop-up Menu */}
        <div className="relative" ref={profileRef}>
          <button
            type="button"
            onClick={() => setProfileMenuOpen((v) => !v)}
            aria-label="Profile and Account Menu"
            aria-expanded={profileMenuOpen}
            aria-haspopup="menu"
            title={`${user.name} · Account Menu`}
            className={`w-9 h-9 rounded-lg border flex items-center justify-center transition-colors ${
              profileMenuOpen || activePage === "settings"
                ? "bg-[var(--gold-tint)] border-[var(--gold-primary)] text-[var(--gold-primary)]"
                : "border-[var(--border-main)] bg-[var(--bg-card)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
            }`}
          >
            <User className="w-4 h-4" />
          </button>

          {profileMenuOpen && (
            <div
              role="menu"
              className="absolute right-0 mt-2 w-64 rounded-xl bg-[var(--bg-card)] border border-[var(--border-main)] shadow-xl p-1.5 z-50"
            >
              {/* User Identity Summary */}
              <div className="flex items-center gap-2.5 px-2.5 py-2.5">
                <div className="w-9 h-9 rounded-full bg-[var(--gold-primary)] text-[#111318] font-bold text-[14px] flex items-center justify-center shrink-0">
                  {user.name.slice(0, 1).toUpperCase()}
                </div>
                <div className="min-w-0">
                  <div className="text-[13px] font-semibold text-[var(--text-primary)] truncate">
                    {user.name}
                  </div>
                  <div className="text-[11px] text-[var(--text-muted)] truncate">
                    {user.maskedEmail} · {user.kycStatus}
                  </div>
                </div>
              </div>

              <div className="my-1 border-t border-[var(--border-subtle)]" />

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setActivePage("settings");
                  setProfileMenuOpen(false);
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-[13px] font-medium text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] transition-colors text-left"
              >
                <User className="w-4 h-4 text-[var(--gold-primary)] shrink-0" />
                <span>Profile</span>
              </button>

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setActivePage("settings");
                  setProfileMenuOpen(false);
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-[13px] font-medium text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] transition-colors text-left"
              >
                <Settings className="w-4 h-4 text-[var(--gold-primary)] shrink-0" />
                <span>{t.accountSettings}</span>
              </button>

              <div className="my-1 border-t border-[var(--border-subtle)]" />

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setProfileMenuOpen(false);
                  if (onRequestLogout) {
                    onRequestLogout();
                  } else {
                    logout();
                  }
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-[13px] font-semibold text-[var(--danger)] hover:bg-[var(--danger-bg)] transition-colors text-left"
              >
                <LogOut className="w-4 h-4 shrink-0" />
                <span>{t.logOut}</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};

import React, { useEffect, useState } from "react";
import {
  ArrowDownCircle,
  ArrowUpCircle,
  ChevronDown,
  ChevronRight,
  Gift,
  HelpCircle,
  History,
  LayoutGrid,
  LogOut,
  MessageSquare,
  Moon,
  Settings,
  ShieldCheck,
  X,
} from "lucide-react";
import { useTrading } from "../../context/TradingContext";
import { AppPage, LanguageCode } from "../../types/trading";
import { PalOptionLogo } from "../ui/PalOptionLogo";

interface MobileDrawerProps {
  onRequestLogout: () => void;
}

const LANGUAGES: { code: LanguageCode; label: string }[] = [
  { code: "EN", label: "GB EN" },
  { code: "FR", label: "FR" },
  { code: "ES", label: "ES" },
  { code: "DE", label: "DE" },
];

export const MobileDrawer: React.FC<MobileDrawerProps> = ({ onRequestLogout }) => {
  const {
    drawerOpen,
    setDrawerOpen,
    activePage,
    setActivePage,
    setMobileTab,
    user,
    theme,
    toggleTheme,
    language,
    setLanguage,
    chatOpen,
    setChatOpen,
    t,
  } = useTrading();

  const [settingsExpanded, setSettingsExpanded] = useState(false);
  const [langMenuOpen, setLangMenuOpen] = useState(false);
  const [gmtClock, setGmtClock] = useState(() =>
    new Date().toISOString().replace("T", " ").slice(0, 19) + " GMT"
  );

  useEffect(() => {
    const id = window.setInterval(() => {
      setGmtClock(new Date().toISOString().replace("T", " ").slice(0, 19) + " GMT");
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  if (!drawerOpen) return null;

  const navigate = (page: AppPage) => {
    setActivePage(page);
    if (page === "trade") setMobileTab("trade");
    setDrawerOpen(false);
  };

  const initials = user.name.slice(0, 1).toUpperCase();

  return (
    <div className="fixed inset-0 z-50 flex" role="dialog" aria-modal="true" aria-label="Navigation Menu">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/65 backdrop-blur-xs transition-opacity"
        onClick={() => setDrawerOpen(false)}
      />

      {/* Drawer Panel */}
      <aside className="relative w-[300px] max-w-[85vw] h-full bg-[var(--bg-secondary)] border-r border-[var(--border-main)] flex flex-col z-10 shadow-2xl">
        {/* Drawer Header */}
        <div className="flex items-center justify-between h-14 px-4 border-b border-[var(--border-main)] shrink-0">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setDrawerOpen(false)}
              aria-label="Close menu"
              className="w-8 h-8 -ml-1 rounded-lg flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
            >
              <X className="w-5 h-5" />
            </button>
            <span className="text-[15px] font-semibold text-[var(--text-primary)]">
              {t.menu}
            </span>
          </div>

          <div className="relative">
            <button
              type="button"
              onClick={() => setLangMenuOpen((v) => !v)}
              className="px-2 py-1 rounded-md border border-[var(--border-main)] bg-[var(--bg-card)] text-[11px] font-semibold text-[var(--text-primary)] hover:border-[var(--gold-border)]"
            >
              {language === "EN" ? "GB EN" : language}
            </button>
            {langMenuOpen && (
              <div className="absolute right-0 mt-1 w-24 rounded-lg bg-[var(--bg-card)] border border-[var(--border-main)] shadow-xl p-1 z-20">
                {LANGUAGES.map((l) => (
                  <button
                    key={l.code}
                    type="button"
                    onClick={() => {
                      setLanguage(l.code);
                      setLangMenuOpen(false);
                    }}
                    className={`w-full text-left px-2.5 py-1.5 rounded text-[12px] font-medium ${
                      language === l.code
                        ? "bg-[var(--gold-tint)] text-[var(--gold-primary)]"
                        : "text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]"
                    }`}
                  >
                    {l.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto thin-scrollbar">
          {/* User Section */}
          <div className="flex items-center gap-3 p-4 border-b border-[var(--border-subtle)]">
            <div className="w-11 h-11 rounded-full bg-[var(--gold-primary)] text-[#111318] font-bold text-[16px] flex items-center justify-center shrink-0">
              {initials}
            </div>
            <div className="min-w-0">
              <div className="text-[14px] font-semibold text-[var(--text-primary)] truncate">
                {user.name}
              </div>
              <div className="text-[12px] text-[var(--text-muted)] truncate">
                {user.maskedEmail}
              </div>
            </div>
          </div>

          {/* Primary Navigation Items */}
          <div className="py-2">
            <button
              type="button"
              onClick={() => navigate("landing")}
              className={`w-full flex items-center gap-3 px-4 py-3 text-left transition-colors ${
                activePage === "landing"
                  ? "bg-[var(--gold-tint)] text-[var(--gold-primary)]"
                  : "text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]/60"
              }`}
            >
              <PalOptionLogo size={24} />
              <span className="text-[14px] font-medium">Overview</span>
            </button>

            <button
              type="button"
              onClick={() => navigate("trade")}
              className={`w-full flex items-center gap-3 px-4 py-3 text-left transition-colors ${
                activePage === "trade"
                  ? "bg-[var(--gold-tint)] text-[var(--gold-primary)]"
                  : "text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]/60"
              }`}
            >
              <PalOptionLogo size={24} />
              <span className="text-[14px] font-medium">Traderprofx Terminal</span>
            </button>

            <button
              type="button"
              onClick={() => navigate("hub")}
              className={`w-full flex items-center justify-between px-4 py-3 text-left transition-colors ${
                activePage === "hub"
                  ? "bg-[var(--gold-tint)] text-[var(--gold-primary)]"
                  : "text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]/60"
              }`}
            >
              <span className="flex items-center gap-3 text-[14px] font-medium">
                <LayoutGrid className="w-4 h-4" />
                <span>{t.tradersHub}</span>
              </span>
              <ChevronRight className="w-4 h-4 text-[var(--text-muted)]" />
            </button>

            {/* Expandable Account Settings */}
            <div>
              <button
                type="button"
                onClick={() => setSettingsExpanded((v) => !v)}
                className={`w-full flex items-center justify-between px-4 py-3 text-left transition-colors ${
                  activePage === "settings"
                    ? "bg-[var(--gold-tint)] text-[var(--gold-primary)]"
                    : "text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]/60"
                }`}
              >
                <span className="flex items-center gap-3 text-[14px] font-medium">
                  <Settings className="w-4 h-4" />
                  <span>{t.accountSettings}</span>
                </span>
                <ChevronDown
                  className={`w-4 h-4 text-[var(--text-muted)] transition-transform ${
                    settingsExpanded ? "rotate-180" : ""
                  }`}
                />
              </button>

              {settingsExpanded && (
                <div className="bg-[var(--bg-main)]/50 border-y border-[var(--border-subtle)] py-1">
                  {[
                    "Personal Details",
                    "Security & 2FA",
                    "Verification (KYC)",
                    "Preferences",
                  ].map((sub) => (
                    <button
                      key={sub}
                      type="button"
                      onClick={() => navigate("settings")}
                      className="w-full text-left pl-11 pr-4 py-2 text-[13px] text-[var(--text-secondary)] hover:text-[var(--gold-primary)]"
                    >
                      {sub}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => navigate("deposit")}
              className={`w-full flex items-center justify-between px-4 py-3 text-left transition-colors ${
                activePage === "deposit"
                  ? "bg-[var(--gold-tint)] text-[var(--gold-primary)]"
                  : "text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]/60"
              }`}
            >
              <span className="flex items-center gap-3 text-[14px] font-medium">
                <ArrowDownCircle className="w-4 h-4" />
                <span>{t.deposit}</span>
              </span>
              <ChevronRight className="w-4 h-4 text-[var(--text-muted)]" />
            </button>

            <button
              type="button"
              onClick={() => navigate("withdraw")}
              className={`w-full flex items-center justify-between px-4 py-3 text-left transition-colors ${
                activePage === "withdraw"
                  ? "bg-[var(--gold-tint)] text-[var(--gold-primary)]"
                  : "text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]/60"
              }`}
            >
              <span className="flex items-center gap-3 text-[14px] font-medium">
                <ArrowUpCircle className="w-4 h-4" />
                <span>{t.withdraw}</span>
              </span>
              <ChevronRight className="w-4 h-4 text-[var(--text-muted)]" />
            </button>

            <button
              type="button"
              onClick={() => navigate("history")}
              className={`w-full flex items-center justify-between px-4 py-3 text-left transition-colors ${
                activePage === "history"
                  ? "bg-[var(--gold-tint)] text-[var(--gold-primary)]"
                  : "text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]/60"
              }`}
            >
              <span className="flex items-center gap-3 text-[14px] font-medium">
                <History className="w-4 h-4" />
                <span>{t.history}</span>
              </span>
              <ChevronRight className="w-4 h-4 text-[var(--text-muted)]" />
            </button>

            <button
              type="button"
              onClick={() => navigate("refer")}
              className={`w-full flex items-center gap-3 px-4 py-3 text-left transition-colors ${
                activePage === "refer"
                  ? "bg-[var(--gold-tint)] text-[var(--gold-primary)]"
                  : "text-[var(--gold-primary)] hover:bg-[var(--gold-tint)]/60"
              }`}
            >
              <Gift className="w-4 h-4" />
              <span className="text-[14px] font-medium">{t.referEarn}</span>
            </button>
          </div>

          <div className="border-t border-[var(--border-subtle)]" />

          {/* Theme Toggle */}
          <div className="flex items-center justify-between px-4 py-3.5">
            <span className="flex items-center gap-3 text-[14px] font-medium text-[var(--text-primary)]">
              <Moon className="w-4 h-4 text-[var(--text-secondary)]" />
              <span>{t.darkTheme}</span>
            </span>
            <button
              type="button"
              role="switch"
              aria-checked={theme === "dark"}
              aria-label="Toggle dark theme"
              onClick={toggleTheme}
              className={`relative w-11 h-6 rounded-full transition-colors ${
                theme === "dark" ? "bg-[var(--gold-primary)]" : "bg-[var(--border-main)]"
              }`}
            >
              <span
                className={`block w-4.5 h-4.5 rounded-full bg-[#111318] transition-transform ${
                  theme === "dark" ? "translate-x-5.5" : "translate-x-1"
                }`}
              />
            </button>
          </div>

          <div className="border-t border-[var(--border-subtle)]" />

          {/* Support Section */}
          <div className="py-2">
            <button
              type="button"
              onClick={() => navigate("help")}
              className={`w-full flex items-center gap-3 px-4 py-3 text-left transition-colors ${
                activePage === "help"
                  ? "bg-[var(--gold-tint)] text-[var(--gold-primary)]"
                  : "text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]/60"
              }`}
            >
              <HelpCircle className="w-4 h-4" />
              <span className="text-[14px] font-medium">{t.helpCentre}</span>
            </button>

            <button
              type="button"
              onClick={() => navigate("responsible")}
              className={`w-full flex items-center justify-between px-4 py-3 text-left transition-colors ${
                activePage === "responsible"
                  ? "bg-[var(--gold-tint)] text-[var(--gold-primary)]"
                  : "text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]/60"
              }`}
            >
              <span className="flex items-center gap-3 text-[14px] font-medium">
                <ShieldCheck className="w-4 h-4" />
                <span>{t.responsibleTrading}</span>
              </span>
              <ChevronRight className="w-4 h-4 text-[var(--text-muted)]" />
            </button>

            <button
              type="button"
              onClick={() => {
                setDrawerOpen(false);
                setChatOpen(true);
              }}
              className={`w-full flex items-center gap-3 px-4 py-3 text-left transition-colors ${
                chatOpen
                  ? "bg-[var(--gold-tint)] text-[var(--gold-primary)]"
                  : "text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]/60"
              }`}
            >
              <MessageSquare className="w-4 h-4" />
              <span className="text-[14px] font-medium">{t.liveChat}</span>
            </button>
          </div>

          <div className="border-t border-[var(--border-subtle)]" />

          {/* Log Out */}
          <div className="py-2">
            <button
              type="button"
              onClick={onRequestLogout}
              className="w-full flex items-center gap-3 px-4 py-3 text-left text-[var(--danger)] hover:bg-[var(--danger-bg)] transition-colors"
            >
              <LogOut className="w-4 h-4" />
              <span className="text-[14px] font-semibold">{t.logOut}</span>
            </button>
          </div>
        </div>

        {/* Drawer GMT Clock Footer */}
        <div className="px-4 py-3 border-t border-[var(--border-subtle)] text-center font-mono-num text-[11px] text-[var(--text-muted)] shrink-0">
          {gmtClock}
        </div>
      </aside>
    </div>
  );
};

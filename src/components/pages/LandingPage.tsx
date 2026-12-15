import React, { useState } from "react";
import { ArrowRight, ArrowUpRight, Moon, Sun } from "lucide-react";
import { useTrading } from "../../context/TradingContext";
import { PalOptionLogo } from "../ui/PalOptionLogo";

const HERO_IMG = "/src/assets/images/hero_paloption_desk_1796721863744.jpg";

export const LandingPage: React.FC = () => {
  const {
    setActivePage,
    setMobileTab,
    setAccountType,
    theme,
    toggleTheme,
    setChatOpen,
  } = useTrading();

  const [heroImgFailed, setHeroImgFailed] = useState(false);

  const openTerminal = (account?: "demo" | "real") => {
    if (account) setAccountType(account);
    setActivePage("trade");
    setMobileTab("trade");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const navigateTo = (page: "hub" | "deposit" | "help" | "responsible") => {
    setActivePage(page);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <div className="min-h-screen bg-[var(--bg-main)] text-[var(--text-primary)] flex flex-col">
      {/* 3-Zone Top Navigation Header */}
      <header className="sticky top-0 z-30 bg-[var(--bg-main)]/95 backdrop-blur-md border-b border-[var(--border-main)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line brand wordmark */}
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
            className="whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[var(--gold-primary)] rounded-lg"
          >
            <PalOptionLogo size={30} showWordmark />
          </a>

          {/* Zone 2: Concise single-line navigation links */}
          <nav
            aria-label="Landing navigation"
            className="hidden md:flex items-center gap-7 text-[13px] font-medium text-[var(--text-secondary)]"
          >
            <button
              type="button"
              onClick={() => openTerminal()}
              className="hover:text-[var(--gold-primary)] transition-colors whitespace-nowrap shrink-0"
            >
              Terminal
            </button>
            <button
              type="button"
              onClick={() => navigateTo("hub")}
              className="hover:text-[var(--gold-primary)] transition-colors whitespace-nowrap shrink-0"
            >
              Trader&apos;s Hub
            </button>
            <button
              type="button"
              onClick={() => navigateTo("deposit")}
              className="hover:text-[var(--gold-primary)] transition-colors whitespace-nowrap shrink-0"
            >
              Cashier
            </button>
            <button
              type="button"
              onClick={() => setChatOpen(true)}
              className="hover:text-[var(--gold-primary)] transition-colors whitespace-nowrap shrink-0"
            >
              Support
            </button>
          </nav>

          {/* Zone 3: Single primary action */}
          <div className="shrink-0">
            <button
              type="button"
              onClick={() => openTerminal()}
              className="h-9 sm:h-10 px-4 rounded-lg bg-[var(--gold-primary)] hover:bg-[var(--gold-hover)] active:bg-[var(--gold-pressed)] text-[#111318] text-[13px] font-semibold whitespace-nowrap shrink-0 transition-colors"
            >
              Open Terminal
            </button>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <main id="top" className="flex-1 flex items-center">
        <section className="w-full py-12 lg:py-20">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
              {/* Left Proposition Column */}
              <div className="lg:col-span-6 flex flex-col justify-center">
                <div className="flex items-center gap-2 text-[12px] font-medium text-[var(--gold-primary)] mb-4">
                  <span>Traderprofx Synthetic Markets</span>
                  <span aria-hidden="true" className="text-[var(--text-muted)]">
                    ·
                  </span>
                  <span className="text-[var(--text-secondary)]">
                    24/7 Tick Execution
                  </span>
                </div>

                <h1
                  style={{ fontSize: "clamp(2.25rem, 4vw, 3.5rem)" }}
                  className="font-bold tracking-tight leading-[1.08] text-[var(--text-primary)] [text-wrap:balance] max-w-2xl"
                >
                  Precision synthetic trading built for speed and discipline.
                </h1>

                <p className="mt-5 text-[15px] sm:text-[16px] leading-relaxed text-[var(--text-secondary)] max-w-xl">
                  Trade continuous Volatility and Jump Indices with real-time tick charts,
                  automated strategies, and transparent payouts from $0.35.
                </p>

                <div className="mt-8 flex flex-wrap items-center gap-4">
                  <button
                    type="button"
                    onClick={() => openTerminal("demo")}
                    className="inline-flex items-center justify-center gap-2 h-11 px-6 rounded-lg bg-[var(--gold-primary)] hover:bg-[var(--gold-hover)] active:bg-[var(--gold-pressed)] text-[#111318] text-[14px] font-bold whitespace-nowrap shrink-0 transition-colors"
                  >
                    <span>Launch Trading Terminal</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    onClick={() => navigateTo("hub")}
                    className="inline-flex items-center justify-center h-11 px-5 rounded-lg border border-[var(--border-main)] bg-[var(--bg-card)] hover:border-[var(--gold-border)] text-[var(--text-primary)] text-[14px] font-medium whitespace-nowrap shrink-0 transition-colors"
                  >
                    Trader&apos;s Hub
                  </button>
                </div>

                <div className="mt-7 flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px] text-[var(--text-muted)]">
                  <span>$10,000.00 renewable demo wallet</span>
                  <span aria-hidden="true">·</span>
                  <span>Zero deposit fees</span>
                  <span aria-hidden="true">·</span>
                  <span>Instant settlement</span>
                </div>
              </div>

              {/* Right 16:9 Architectural Focal Media */}
              <div className="lg:col-span-6 flex">
                <div className="relative w-full min-h-[280px] lg:min-h-[420px] rounded-xl overflow-hidden border border-[var(--border-main)] bg-[var(--bg-card)]">
                  {!heroImgFailed ? (
                    <img
                      src={HERO_IMG}
                      alt="Traderprofx institutional trading desk showing dark candlestick charts with warm gold lighting"
                      referrerPolicy="no-referrer"
                      onError={() => setHeroImgFailed(true)}
                      className="w-full h-full object-cover lg:h-full"
                    />
                  ) : (
                    <div className="w-full h-full min-h-[300px] bg-gradient-to-br from-[#1B1F27] via-[#151922] to-[#111318] flex flex-col justify-between p-6">
                      <div className="text-[12px] font-semibold text-[var(--gold-primary)]">
                        Traderprofx Execution Desk
                      </div>
                      <div className="font-mono-num text-[24px] font-bold text-[#F5F6F8]">
                        Volatility 10 (1s) · 9,255.68
                      </div>
                    </div>
                  )}

                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent pointer-events-none" />
                  <div className="absolute bottom-0 left-0 right-0 p-5 flex items-end justify-between gap-4">
                    <div>
                      <div className="text-[11px] font-medium text-[#E8C66A]">
                        Live Tick Terminal · Midnight Gold
                      </div>
                      <div className="text-[14px] font-semibold text-[#F5F6F8] mt-0.5">
                        Real-time synthetic feeds &amp; digit distribution
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => openTerminal()}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#1B1F27]/90 hover:bg-[var(--gold-primary)] text-[#F5F6F8] hover:text-[#111318] border border-white/15 text-[12px] font-semibold whitespace-nowrap shrink-0 transition-colors"
                    >
                      <span>View Chart</span>
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-[var(--border-main)] bg-[var(--bg-secondary)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-7 space-y-5">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <PalOptionLogo size={26} showWordmark />

            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-[12.5px] text-[var(--text-secondary)]">
              <button
                type="button"
                onClick={() => openTerminal()}
                className="hover:text-[var(--gold-primary)] transition-colors whitespace-nowrap"
              >
                Trading Terminal
              </button>
              <button
                type="button"
                onClick={() => navigateTo("hub")}
                className="hover:text-[var(--gold-primary)] transition-colors whitespace-nowrap"
              >
                Trader&apos;s Hub
              </button>
              <button
                type="button"
                onClick={() => navigateTo("deposit")}
                className="hover:text-[var(--gold-primary)] transition-colors whitespace-nowrap"
              >
                Cashier
              </button>
              <button
                type="button"
                onClick={() => navigateTo("help")}
                className="hover:text-[var(--gold-primary)] transition-colors whitespace-nowrap"
              >
                Help Centre
              </button>
              <button
                type="button"
                onClick={() => navigateTo("responsible")}
                className="hover:text-[var(--gold-primary)] transition-colors whitespace-nowrap"
              >
                Responsible Trading
              </button>
              <button
                type="button"
                onClick={toggleTheme}
                aria-label={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
                className="inline-flex items-center gap-1.5 hover:text-[var(--gold-primary)] transition-colors whitespace-nowrap"
              >
                {theme === "dark" ? (
                  <>
                    <Sun className="w-3.5 h-3.5" />
                    <span>Light Theme</span>
                  </>
                ) : (
                  <>
                    <Moon className="w-3.5 h-3.5" />
                    <span>Dark Theme</span>
                  </>
                )}
              </button>
            </div>
          </div>

          <div className="pt-4 border-t border-[var(--border-subtle)] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-[11.5px] text-[var(--text-muted)]">
            <p className="max-w-3xl leading-relaxed">
              Risk Disclosure: Synthetic options involve significant risk and may not be
              suitable for all investors. Virtual demo funds do not represent live capital.
            </p>
            <span className="whitespace-nowrap shrink-0">
              © {new Date().getFullYear()} Traderprofx
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
};

import React, { useEffect, useState } from "react";
import { TradingProvider, useTrading } from "./context/TradingContext";
import { Header } from "./components/layout/Header";
import { MobileHeader } from "./components/layout/MobileHeader";
import { MobileBottomNav } from "./components/layout/MobileBottomNav";
import { MobileDrawer } from "./components/layout/MobileDrawer";
import { LiveChatDrawer } from "./components/layout/LiveChatDrawer";
import { ActivitySidebar } from "./components/trading/ActivitySidebar";
import { TradingChart } from "./components/chart/TradingChart";
import { ExecutionPanel } from "./components/trading/ExecutionPanel";
import { MobileTradingView } from "./components/trading/MobileTradingView";
import { LandingPage } from "./components/pages/LandingPage";
import { TradersHubPage } from "./components/pages/TradersHubPage";
import { DepositPage } from "./components/pages/DepositPage";
import { WithdrawPage } from "./components/pages/WithdrawPage";
import { HistoryPage } from "./components/pages/HistoryPage";
import { PositionsPage } from "./components/pages/PositionsPage";
import { AIPage } from "./components/pages/AIPage";
import { ChatPage } from "./components/pages/ChatPage";
import { SettingsPage } from "./components/pages/SettingsPage";
import { ReferEarnPage } from "./components/pages/ReferEarnPage";
import { HelpCentrePage } from "./components/pages/HelpCentrePage";
import { ResponsibleTradingPage } from "./components/pages/ResponsibleTradingPage";
import { ToastContainer } from "./components/ui/ToastContainer";
import { LogoutModal } from "./components/ui/LogoutModal";
import { PalOptionLogo } from "./components/ui/PalOptionLogo";
import { AdminPage } from "./components/pages/AdminPage";
import { AdminLoginPage, AuthPages } from "./components/pages/AuthPages";

const TerminalShell: React.FC = () => {
  const { activePage, isAuthenticated, logout, user } = useTrading();
  const [logoutModalOpen, setLogoutModalOpen] = useState(false);

  if (activePage === "landing") {
    return (
      <>
        <LandingPage />
        <LiveChatDrawer />
        <ToastContainer />
      </>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-[var(--bg-main)] flex items-center justify-center p-4">
        <div className="w-full max-w-md p-6 rounded-2xl bg-[var(--bg-card)] border border-[var(--border-main)] space-y-5 text-center shadow-2xl">
          <div className="flex justify-center">
            <PalOptionLogo size={44} showWordmark />
          </div>
          <div>
            <h1 className="text-[20px] font-bold text-[var(--text-primary)]">
              Session Signed Out
            </h1>
            <p className="text-[13px] text-[var(--text-secondary)] mt-1">
              Sign back in as {user.name} ({user.maskedEmail}) to resume trading on Traderprofx.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              window.history.pushState({}, "", "/login");
              window.dispatchEvent(new PopStateEvent("popstate"));
            }}
            className="w-full h-11 rounded-xl bg-[var(--gold-primary)] hover:bg-[var(--gold-hover)] text-[#111318] text-[14px] font-bold transition-colors"
          >
            Sign In to Trading Terminal
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen md:h-screen flex flex-col bg-[var(--bg-main)] text-[var(--text-primary)] md:overflow-hidden">
      <Header onRequestLogout={() => setLogoutModalOpen(true)} />
      <MobileHeader />

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col md:flex-row min-h-0 min-w-0">
        {activePage === "trade" && (
          <>
            {/* Desktop Three-Section Trading Terminal */}
            <div className="hidden md:flex flex-1 min-h-0 min-w-0">
              <ActivitySidebar />
              <TradingChart />
              <ExecutionPanel />
            </div>

            {/* Dedicated Mobile Trading Layout */}
            <MobileTradingView />
          </>
        )}

        {activePage === "hub" && <TradersHubPage />}
        {activePage === "deposit" && <DepositPage />}
        {activePage === "withdraw" && <WithdrawPage />}
        {activePage === "history" && <HistoryPage />}
        {activePage === "positions" && <PositionsPage />}
        {activePage === "ai" && <AIPage />}
        {activePage === "chat" && <ChatPage />}
        {activePage === "settings" && <SettingsPage />}
        {activePage === "refer" && <ReferEarnPage />}
        {activePage === "help" && <HelpCentrePage />}
        {activePage === "responsible" && <ResponsibleTradingPage />}
      </main>

      <MobileBottomNav />
      <MobileDrawer onRequestLogout={() => setLogoutModalOpen(true)} />
      <LiveChatDrawer />
      <LogoutModal
        open={logoutModalOpen}
        onCancel={() => setLogoutModalOpen(false)}
        onConfirm={() => {
          setLogoutModalOpen(false);
          logout();
        }}
      />
      <ToastContainer />
    </div>
  );
};

export default function App() {
  const [route, setRoute] = useState(window.location.pathname);
  const [adminAuthenticated, setAdminAuthenticated] = useState(false);

  useEffect(() => {
    const handleRouteChange = () => setRoute(window.location.pathname);
    window.addEventListener("popstate", handleRouteChange);
    return () => window.removeEventListener("popstate", handleRouteChange);
  }, []);

  if (route === "/login") {
    return (
      <TradingProvider>
        <AuthPages mode="login" />
        <ToastContainer />
      </TradingProvider>
    );
  }

  if (route === "/signup") {
    return (
      <TradingProvider>
        <AuthPages mode="signup" />
        <ToastContainer />
      </TradingProvider>
    );
  }

  if (route === "/admin" || route === "/admin/login") {
    return (
      <TradingProvider>
        {adminAuthenticated ? (
          <AdminPage />
        ) : (
          <AdminLoginPage onAuthenticated={() => setAdminAuthenticated(true)} />
        )}
        <ToastContainer />
      </TradingProvider>
    );
  }

  return (
    <TradingProvider>
      <TerminalShell />
    </TradingProvider>
  );
}

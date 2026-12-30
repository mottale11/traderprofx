import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Activity,
  ArrowDownRight,
  ArrowLeft,
  ArrowUpRight,
  Banknote,
  Bell,
  Download,
  LayoutDashboard,
  Menu,
  MessageSquare,
  Moon,
  Search,
  Settings,
  ShieldCheck,
  Sun,
  Users,
  WalletCards,
} from "lucide-react";
import { useTrading } from "../../context/TradingContext";
import { supabase } from "../../services/supabase/client";
import { PalOptionLogo } from "../ui/PalOptionLogo";

type Tab = "overview" | "users" | "payments" | "withdrawals" | "trades" | "reports" | "support" | "settings";

interface ProfileRow {
  id: string;
  full_name: string;
  email: string;
  phone_number: string | null;
  account_status: string;
  verification_status: string;
  created_at: string;
}

interface WalletRow {
  user_id: string;
  currency: string;
  available_balance: number;
  reserved_balance: number;
}

interface DepositRow {
  id: string;
  user_id: string;
  amount: number;
  currency: string;
  phone_number: string | null;
  mpesa_receipt_number: string | null;
  status: string;
  created_at: string;
  provider?: string | null;
  payment_method?: string | null;
  crypto_currency?: string | null;
  crypto_amount?: number | null;
  crypto_address?: string | null;
  external_payment_id?: string | null;
}

interface WithdrawalRow {
  id: string;
  user_id: string;
  amount: number;
  currency: string;
  phone_number: string | null;
  status: string;
  mpesa_reference: string | null;
  created_at: string;
}

interface TradeRow {
  id: string;
  user_id: string;
  symbol: string;
  trade_type: string;
  direction: string;
  stake: number;
  expected_return: number;
  profit_loss: number | null;
  status: string;
  created_at: string;
}

interface SupportThreadRow {
  id: string;
  user_id: string;
  type: "request" | "chat";
  subject: string;
  status: "open" | "pending" | "resolved" | "closed";
  unread_for_admin: boolean;
  created_at: string;
  updated_at: string;
}

interface SupportMessageRow {
  id: string;
  thread_id: string;
  sender_id: string | null;
  sender_role: "user" | "support";
  message: string;
  created_at: string;
}

export const AdminPage: React.FC = () => {
  const { theme, toggleTheme, pushToast } = useTrading();
  const [tab, setTab] = useState<Tab>("overview");
  const [paymentTab, setPaymentTab] = useState<"mpesa" | "crypto">("mpesa");
  const [menu, setMenu] = useState(false);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [profiles, setProfiles] = useState<ProfileRow[]>([]);
  const [wallets, setWallets] = useState<WalletRow[]>([]);
  const [deposits, setDeposits] = useState<DepositRow[]>([]);
  const [withdrawals, setWithdrawals] = useState<WithdrawalRow[]>([]);
  const [trades, setTrades] = useState<TradeRow[]>([]);
  const [supportThreads, setSupportThreads] = useState<SupportThreadRow[]>([]);
  const [supportMessages, setSupportMessages] = useState<SupportMessageRow[]>([]);
  const [selectedSupportThreadId, setSelectedSupportThreadId] = useState("");
  const [supportReply, setSupportReply] = useState("");
  const [payoutPercentage, setPayoutPercentage] = useState("20");
  const [tradingEnabled, setTradingEnabled] = useState(false);
  const [minimumStake, setMinimumStake] = useState("1");
  const [mpesaProvider, setMpesaProvider] = useState<"payhero" | "daraja">("payhero");
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [notificationPermission, setNotificationPermission] = useState<NotificationPermission>(
    typeof Notification === "undefined" ? "denied" : Notification.permission,
  );
  const [dismissedNotificationCount, setDismissedNotificationCount] = useState(0);
  const previouslyNotifiedCount = useRef(0);

  const loadData = async () => {
    if (!supabase) {
      setLoading(false);
      setLoadError("Supabase is not configured.");
      return;
    }
    setLoading(true);
    setLoadError("");
    const [profilesRes, walletsRes, depositsRes, withdrawalsRes, tradesRes, settingsRes, providerRes, supportThreadsRes, supportMessagesRes] =
      await Promise.all([
        supabase.from("profiles").select("*").order("created_at", { ascending: false }),
        supabase.from("wallets").select("*"),
        supabase.from("deposits").select("*").order("created_at", { ascending: false }).limit(250),
        supabase.from("withdrawal_requests").select("*").order("created_at", { ascending: false }).limit(250),
        supabase.from("trades").select("*").order("created_at", { ascending: false }).limit(250),
        supabase.from("trade_settings").select("*").eq("id", true).maybeSingle(),
        supabase.from("platform_settings").select("setting_value").eq("setting_key", "mpesa_provider").maybeSingle(),
        supabase.from("support_threads").select("*").order("updated_at", { ascending: false }),
        supabase.from("support_messages").select("*").order("created_at", { ascending: true }),
      ]);

    const firstError =
      profilesRes.error ??
      walletsRes.error ??
      depositsRes.error ??
      withdrawalsRes.error ??
      tradesRes.error ??
      settingsRes.error ??
      supportThreadsRes.error ??
      supportMessagesRes.error;

    if (firstError) {
      setLoadError(firstError.message);
    } else {
      setProfiles((profilesRes.data ?? []) as ProfileRow[]);
      setWallets((walletsRes.data ?? []) as WalletRow[]);
      setDeposits((depositsRes.data ?? []) as DepositRow[]);
      setWithdrawals((withdrawalsRes.data ?? []) as WithdrawalRow[]);
      setTrades((tradesRes.data ?? []) as TradeRow[]);
      setSupportThreads((supportThreadsRes.data ?? []) as SupportThreadRow[]);
      setSupportMessages((supportMessagesRes.data ?? []) as SupportMessageRow[]);
      if (!selectedSupportThreadId && (supportThreadsRes.data?.length ?? 0) > 0) {
        setSelectedSupportThreadId((supportThreadsRes.data as SupportThreadRow[])[0].id);
      }
      if (settingsRes.data) {
        setPayoutPercentage(String(settingsRes.data.payout_percentage));
        setMinimumStake(String(settingsRes.data.minimum_stake));
        setTradingEnabled(Boolean(settingsRes.data.trading_enabled));
      }
      const dbProvider = providerRes.data?.setting_value?.provider;
      if (dbProvider === "payhero" || dbProvider === "daraja") {
        setMpesaProvider(dbProvider);
      }
    }
    setLoading(false);
  };

  useEffect(() => {
    void loadData();
  }, []);

  useEffect(() => {
    const client = supabase;
    if (!client) return;
    const channel = client
      .channel("traderprofx-admin-support")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "support_threads" },
        () => void loadData(),
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "support_messages" },
        () => void loadData(),
      )
      .subscribe();
    return () => {
      void client.removeChannel(channel);
    };
  }, []);

  const profileById = useMemo(
    () => new Map(profiles.map((profile) => [profile.id, profile])),
    [profiles],
  );
  const profileDisplayName = (profile: ProfileRow | undefined) => {
    if (!profile) return "-";
    const fullName = profile.full_name?.trim();
    if (fullName) return fullName;
    const emailName = profile.email?.split("@")[0]?.trim();
    return emailName || "Unnamed user";
  };
  const walletById = useMemo(
    () => new Map(wallets.map((wallet) => [wallet.user_id, wallet])),
    [wallets],
  );

  const money = (value: number | string) =>
    new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(Number(value || 0));
  const statusClass = (status: string) =>
    ["verified", "completed", "won", "approved"].includes(status.toLowerCase())
      ? "bg-[var(--success-bg)] text-[var(--success)]"
      : ["pending", "open", "approved"].includes(status.toLowerCase())
        ? "bg-[var(--gold-tint)] text-[var(--warning)]"
        : ["suspended", "rejected", "lost", "failed"].includes(status.toLowerCase())
          ? "bg-[var(--danger-bg)] text-[var(--danger)]"
          : "bg-[var(--bg-elevated)] text-[var(--text-secondary)]";
  const Status = ({ status }: { status: string }) => (
    <span className={`rounded-full px-2 py-1 text-[10px] font-semibold capitalize ${statusClass(status)}`}>{status}</span>
  );

  const handleWithdrawal = async (id: string, action: "approve" | "reject" | "complete") => {
    if (!supabase) return;
    const { error } = await supabase.rpc("process_withdrawal", {
      p_withdrawal_id: id,
      p_action: action,
      p_mpesa_reference: action === "complete" ? `ADMIN-${Date.now()}` : null,
      p_reason: action === "reject" ? "Rejected by administrator" : null,
    });
    if (error) {
      pushToast({ title: "Withdrawal action failed", description: error.message, variant: "danger" });
      return;
    }
    pushToast({ title: `Withdrawal ${action}d`, description: `Request ${id} was updated.`, variant: "success" });
    await loadData();
  };

  const saveSettings = async () => {
    if (!supabase) return;
    const payout = Number(payoutPercentage);
    const minimum = Number(minimumStake);
    if (!Number.isFinite(payout) || payout < 0 || !Number.isFinite(minimum) || minimum <= 0) {
      pushToast({ title: "Invalid settings", description: "Enter valid payout and minimum stake values.", variant: "danger" });
      return;
    }
    const { error } = await supabase
      .from("trade_settings")
      .update({
        payout_percentage: payout,
        minimum_stake: minimum,
        trading_enabled: tradingEnabled,
        updated_at: new Date().toISOString(),
      })
      .eq("id", true);
    if (error) {
      pushToast({ title: "Settings not saved", description: error.message, variant: "danger" });
      return;
    }
    const { error: providerError } = await supabase
      .from("platform_settings")
      .upsert(
        {
          setting_key: "mpesa_provider",
          setting_value: { provider: mpesaProvider },
          updated_at: new Date().toISOString(),
        },
        { onConflict: "setting_key" },
      );
    if (providerError) {
      pushToast({ title: "Trading saved, provider update failed", description: providerError.message, variant: "danger" });
      return;
    }
    pushToast({ title: "Settings saved", description: "Trading and M-Pesa provider configuration updated.", variant: "success" });
  };

  const exportData = () => {
    const rows = [
      "id,user,amount,currency,status,created_at",
      ...deposits.map((row) => [row.id, row.user_id, row.amount, row.currency, row.status, row.created_at].join(",")),
    ];
    const url = URL.createObjectURL(new Blob([rows.join("\n")], { type: "text/csv" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "traderprofx-deposits.csv";
    link.click();
    URL.revokeObjectURL(url);
  };

  const sendSupportReply = async () => {
    if (!supabase || !selectedSupportThreadId || !supportReply.trim()) return;
    const { data: userData } = await supabase.auth.getUser();
    const { error } = await supabase.from("support_messages").insert({
      thread_id: selectedSupportThreadId,
      sender_id: userData.user?.id ?? null,
      sender_role: "support",
      message: supportReply.trim(),
    });
    if (error) {
      pushToast({ title: "Reply not sent", description: error.message, variant: "danger" });
      return;
    }
    await supabase
      .from("support_threads")
      .update({ status: "pending", updated_at: new Date().toISOString() })
      .eq("id", selectedSupportThreadId);
    setSupportReply("");
    await loadData();
  };

  const updateSupportStatus = async (status: SupportThreadRow["status"]) => {
    if (!supabase || !selectedSupportThreadId) return;
    const { error } = await supabase
      .from("support_threads")
      .update({ status, updated_at: new Date().toISOString() })
      .eq("id", selectedSupportThreadId);
    if (error) {
      pushToast({ title: "Status not updated", description: error.message, variant: "danger" });
      return;
    }
    await loadData();
  };

  const nav: { id: Tab; label: string; icon: React.ReactNode }[] = [
    { id: "overview", label: "Overview", icon: <LayoutDashboard className="h-4 w-4" /> },
    { id: "users", label: "Users", icon: <Users className="h-4 w-4" /> },
    { id: "payments", label: "Payments", icon: <WalletCards className="h-4 w-4" /> },
    { id: "withdrawals", label: "Withdrawals", icon: <Banknote className="h-4 w-4" /> },
    { id: "trades", label: "Trade activity", icon: <Activity className="h-4 w-4" /> },
    { id: "reports", label: "Reports", icon: <ArrowDownRight className="h-4 w-4" /> },
    { id: "support", label: "Support", icon: <MessageSquare className="h-4 w-4" /> },
  ];

  const title = tab === "settings" ? "Settings" : nav.find((item) => item.id === tab)?.label ?? "Overview";
  const filteredProfiles = profiles.filter((profile) =>
    `${profile.full_name} ${profile.email} ${profile.account_status} ${profile.verification_status}`
      .toLowerCase()
      .includes(search.toLowerCase()),
  );
  const filteredWithdrawals = withdrawals.filter((row) =>
    `${row.id} ${row.phone_number ?? ""} ${row.status}`.toLowerCase().includes(search.toLowerCase()),
  );

  const MetricCards = () => {
    const items: [string, string, React.ReactNode][] =
      tab === "withdrawals"
        ? [
            ["Pending requests", String(pendingWithdrawals), <Banknote />],
            ["Pending amount", money(withdrawals.filter((row) => row.status === "pending").reduce((sum, row) => sum + Number(row.amount), 0)), <WalletCards />],
            ["Completed", money(completedWithdrawals), <ShieldCheck />],
            ["Available liquidity", money(totalAvailable), <Activity />],
          ]
        : tab === "reports"
          ? [
              ["Completed deposits", money(completedDeposits), <ArrowDownRight />],
              ["Completed withdrawals", money(completedWithdrawals), <ArrowUpRight />],
              ["Platform profit", money(platformProfit), <ShieldCheck />],
              ["Wallets", String(wallets.length), <WalletCards />],
              ["Trade records", String(trades.length), <Activity />],
            ]
          : [
              ["Total users", String(profiles.length), <Users />],
              ["Available balance", money(totalAvailable), <WalletCards />],
              ["Reserved balance", money(totalReserved), <Banknote />],
              ["Open trades", String(trades.filter((row) => row.status === "open" || row.status === "pending").length), <Activity />],
            ];
    return (
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-5">
      {items.map(([label, value, icon]) => (
        <div key={label} className="rounded-xl border border-[var(--border-main)] bg-[var(--bg-card)] p-4">
          <div className="flex justify-between text-[12px] text-[var(--text-muted)]"><span>{label}</span><span className="text-[var(--gold-primary)]">{icon}</span></div>
          <div className="mt-3 text-[24px] font-bold">{value}</div>
        </div>
      ))}
      </div>
    );
  };

  const TableCard = ({ title: tableTitle, subtitle, headers, rows }: { title: string; subtitle: string; headers: string[]; rows: React.ReactNode }) => (
    <div className="overflow-hidden rounded-xl border border-[var(--border-main)] bg-[var(--bg-card)]">
      <div className="border-b border-[var(--border-main)] px-4 py-3"><h3 className="text-[14px] font-bold">{tableTitle}</h3><p className="text-[11px] text-[var(--text-muted)]">{subtitle}</p></div>
      <div className="overflow-x-auto"><table className="w-full text-left text-[12px]"><thead className="bg-[var(--bg-secondary)] text-[10px] uppercase tracking-wide text-[var(--text-muted)]"><tr>{headers.map((header) => <th key={header} className="px-4 py-3">{header}</th>)}</tr></thead><tbody className="divide-y divide-[var(--border-subtle)]">{rows}</tbody></table></div>
    </div>
  );

  const totalAvailable = wallets.reduce((sum, wallet) => sum + Number(wallet.available_balance || 0), 0);
  const totalReserved = wallets.reduce((sum, wallet) => sum + Number(wallet.reserved_balance || 0), 0);
  const completedDeposits = deposits.filter((row) => row.status === "completed").reduce((sum, row) => sum + Number(row.amount), 0);
  const completedWithdrawals = withdrawals.filter((row) => row.status === "completed").reduce((sum, row) => sum + Number(row.amount), 0);
  const pendingWithdrawals = withdrawals.filter((row) => row.status === "pending").length;
  const pendingDeposits = deposits.filter((row) => row.status === "pending").length;
  const unreadSupportThreads = supportThreads.filter((thread) => thread.unread_for_admin).length;
  const adminNotificationCount = pendingWithdrawals + pendingDeposits + unreadSupportThreads;
  const unreadAdminNotificationCount = Math.max(adminNotificationCount - dismissedNotificationCount, 0);
  const platformProfit = -trades
    .filter((trade) => ["won", "lost", "refunded"].includes(trade.status) && trade.profit_loss != null)
    .reduce((sum, trade) => sum + Number(trade.profit_loss || 0), 0);

  useEffect(() => {
    if (typeof Notification === "undefined" || notificationPermission !== "granted") {
      previouslyNotifiedCount.current = adminNotificationCount;
      return;
    }
    if (adminNotificationCount > previouslyNotifiedCount.current) {
      new Notification("Traderprofx admin alert", {
        body: unreadSupportThreads > 0
          ? `${unreadSupportThreads} unread support chat${unreadSupportThreads === 1 ? "" : "s"} need attention.`
          : `${adminNotificationCount} pending deposit or withdrawal request${adminNotificationCount === 1 ? "" : "s"} need attention.`,
      });
    }
    previouslyNotifiedCount.current = adminNotificationCount;
  }, [adminNotificationCount, notificationPermission]);

  const enableNotifications = async () => {
    setNotificationsOpen((open) => !open);
    if (typeof Notification === "undefined" || Notification.permission !== "default") return;
    const permission = await Notification.requestPermission();
    setNotificationPermission(permission);
  };

  const markSupportThreadRead = async (threadId: string) => {
    setSelectedSupportThreadId(threadId);
    if (!supabase) return;
    await supabase
      .from("support_threads")
      .update({ unread_for_admin: false })
      .eq("id", threadId);
  };

  const markAllNotificationsRead = async () => {
    setDismissedNotificationCount(adminNotificationCount);
    if (!supabase) return;
    await supabase
      .from("support_threads")
      .update({ unread_for_admin: false })
      .eq("unread_for_admin", true);
  };

  const Sidebar = () => (
    <aside className="flex h-full flex-col border-r border-[var(--border-main)] bg-[var(--bg-secondary)]">
      <div className="flex h-16 items-center border-b border-[var(--border-main)] px-5">
        <button type="button" onClick={() => { window.location.href = "/"; }} className="flex items-center gap-2"><PalOptionLogo size={30} /><b className="text-[14px]">Admin Console</b></button>
      </div>
      <nav className="flex-1 space-y-1 p-3">
        {nav.map((item) => (
          <button key={item.id} type="button" onClick={() => { setTab(item.id); setMenu(false); }} className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-[13px] font-medium ${tab === item.id ? "bg-[var(--gold-tint)] text-[var(--gold-primary)]" : "text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]"}`}>
            {item.icon}<span>{item.label}</span>
            {item.id === "withdrawals" && pendingWithdrawals > 0 && <span className="ml-auto rounded-full bg-[var(--danger)] px-1.5 text-[10px] font-bold text-white">{pendingWithdrawals}</span>}
            {item.id === "support" && unreadSupportThreads > 0 && <span className="ml-auto rounded-full bg-[var(--danger)] px-1.5 text-[10px] font-bold text-white">{unreadSupportThreads}</span>}
          </button>
        ))}
      </nav>
      <div className="border-t border-[var(--border-main)] p-3">
        <button type="button" onClick={() => setTab("settings")} className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-[13px] ${tab === "settings" ? "bg-[var(--gold-tint)] text-[var(--gold-primary)]" : "text-[var(--text-secondary)]"}`}><Settings className="h-4 w-4" />Console settings</button>
        <button type="button" onClick={() => { window.location.href = "/"; }} className="mt-1 flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-[13px] text-[var(--text-secondary)]"><ArrowLeft className="h-4 w-4" />Back to app</button>
      </div>
    </aside>
  );

  return (
    <div className="min-h-screen bg-[var(--bg-main)] text-[var(--text-primary)] md:flex">
      <div className="hidden w-[220px] shrink-0 md:block"><div className="fixed inset-y-0 left-0 w-[220px]"><Sidebar /></div></div>
      {menu && <div className="fixed inset-0 z-50 md:hidden"><button aria-label="Close menu" type="button" className="absolute inset-0 bg-black/60" onClick={() => setMenu(false)} /><div className="absolute inset-y-0 left-0 w-[260px]"><Sidebar /></div></div>}
      <main className="min-w-0 flex-1">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-[var(--border-main)] bg-[var(--bg-main)]/95 px-4 md:px-6">
          <div className="flex items-center gap-3"><button type="button" onClick={() => setMenu(true)} className="md:hidden"><Menu className="h-5 w-5" /></button><div><p className="text-[11px] text-[var(--text-muted)]">Traderprofx</p><h1 className="text-[15px] font-bold">{title}</h1></div></div>
          <div className="flex items-center gap-2"><div className="relative hidden sm:block"><Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search records..." className="h-9 w-48 rounded-lg border border-[var(--border-main)] bg-[var(--bg-card)] pl-8 pr-3 text-[12px] outline-none" /></div><button type="button" onClick={toggleTheme} className="flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--border-main)]">{theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}</button>
            <div className="relative">
              <button type="button" onClick={() => void enableNotifications()} aria-label="Admin notifications" aria-expanded={notificationsOpen} className="relative flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--border-main)]"><Bell className="h-4 w-4" />{unreadAdminNotificationCount > 0 && <span className="absolute -right-1 -top-1 min-w-4 rounded-full bg-[var(--danger)] px-1 text-[9px] font-bold leading-4 text-white">{unreadAdminNotificationCount}</span>}</button>
              {notificationsOpen && (
                <div className="absolute right-0 top-11 z-50 w-[300px] rounded-xl border border-[var(--border-main)] bg-[var(--bg-card)] shadow-xl">
                  <div className="flex items-center justify-between border-b border-[var(--border-main)] px-4 py-3"><div><b className="text-[13px]">Notifications</b><p className="text-[10px] text-[var(--text-muted)]">{typeof Notification === "undefined" ? "Browser notifications unavailable" : notificationPermission === "granted" ? "Browser alerts enabled" : "Click to enable browser alerts"}</p></div>{adminNotificationCount > 0 && <button type="button" onClick={() => void markAllNotificationsRead()} className="text-[10px] font-semibold text-[var(--gold-primary)]">Mark read</button>}</div>
                  <div className="max-h-[320px] overflow-y-auto p-2">
                    {unreadSupportThreads > 0 && <button type="button" onClick={() => { setTab("support"); setNotificationsOpen(false); }} className="w-full rounded-lg px-3 py-3 text-left hover:bg-[var(--bg-elevated)]"><b className="text-[12px]">New support chats</b><p className="text-[11px] text-[var(--text-muted)]">{unreadSupportThreads} unread conversation{unreadSupportThreads === 1 ? "" : "s"}</p></button>}
                    {pendingWithdrawals > 0 && <button type="button" onClick={() => { setTab("withdrawals"); setNotificationsOpen(false); }} className="w-full rounded-lg px-3 py-3 text-left hover:bg-[var(--bg-elevated)]"><b className="text-[12px]">Pending withdrawals</b><p className="text-[11px] text-[var(--text-muted)]">{pendingWithdrawals} request{pendingWithdrawals === 1 ? "" : "s"} awaiting action</p></button>}
                    {pendingDeposits > 0 && <button type="button" onClick={() => { setTab("payments"); setNotificationsOpen(false); }} className="w-full rounded-lg px-3 py-3 text-left hover:bg-[var(--bg-elevated)]"><b className="text-[12px]">Pending deposits</b><p className="text-[11px] text-[var(--text-muted)]">{pendingDeposits} deposit{pendingDeposits === 1 ? "" : "s"} awaiting confirmation</p></button>}
                    {adminNotificationCount === 0 && <p className="px-3 py-5 text-center text-[11px] text-[var(--text-muted)]">No pending admin alerts.</p>}
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>
        <div className="mx-auto max-w-[1500px] p-4 md:p-6">
          <div className="mb-5 flex items-end justify-between"><div><p className="text-[12px] text-[var(--text-muted)]">Live database overview</p><h2 className="mt-1 text-[22px] font-bold">{title}</h2></div><button type="button" onClick={exportData} disabled={deposits.length === 0} className="flex h-9 items-center gap-2 rounded-lg border border-[var(--border-main)] px-3 text-[12px] font-semibold disabled:opacity-40"><Download className="h-3.5 w-3.5 text-[var(--gold-primary)]" />Export</button></div>

          {loading && <div className="rounded-xl border border-[var(--border-main)] bg-[var(--bg-card)] p-8 text-center text-[13px] text-[var(--text-muted)]">Loading database records...</div>}
          {!loading && loadError && <div role="alert" className="rounded-xl border border-[var(--danger-border)] bg-[var(--danger-bg)] p-4 text-[13px] text-[var(--danger)]">{loadError}</div>}
          {!loading && !loadError && (
            <>
              {tab === "overview" && (
                <div className="space-y-3">
                  <MetricCards />
                  <div className="grid grid-cols-1 gap-3 xl:grid-cols-2">
                    <TableCard title="Recent users" subtitle="Profiles from Supabase" headers={["User","Status","Joined"]} rows={filteredProfiles.slice(0,8).map((profile)=><tr key={profile.id}><td className="px-4 py-3"><b>{profileDisplayName(profile)}</b><div className="text-[10px] text-[var(--text-muted)]">{profile.email}</div></td><td className="px-4 py-3"><Status status={profile.account_status==="suspended"?"Suspended":profile.verification_status==="verified"?"Verified":profile.verification_status}/></td><td className="px-4 py-3 text-[var(--text-secondary)]">{new Date(profile.created_at).toLocaleDateString()}</td></tr>)}/>
                    <TableCard title="Recent withdrawals" subtitle="Live payout requests" headers={["Request","Amount","Status"]} rows={filteredWithdrawals.slice(0,8).map((row)=><tr key={row.id}><td className="px-4 py-3 font-mono-num">{row.id}</td><td className="px-4 py-3 font-bold">{money(row.amount)}</td><td className="px-4 py-3"><Status status={row.status}/></td></tr>)}/>
                  </div>
                </div>
              )}
              {tab === "users" && (
                <TableCard title="All users" subtitle="Customer profiles and wallet balances" headers={["User","Wallet","Country","Status","Joined"]} rows={filteredProfiles.map((profile) => {
                  const wallet = walletById.get(profile.id);
                  return <tr key={profile.id}><td className="px-4 py-3"><b>{profileDisplayName(profile)}</b><div className="text-[10px] text-[var(--text-muted)]">{profile.email}</div></td><td className="px-4 py-3 font-bold">{money(wallet?.available_balance ?? 0)}</td><td className="px-4 py-3 text-[var(--text-secondary)]">{profile.phone_number || "-"}</td><td className="px-4 py-3"><Status status={profile.account_status === "suspended" ? "Suspended" : profile.verification_status} /></td><td className="px-4 py-3 text-[var(--text-secondary)]">{new Date(profile.created_at).toLocaleDateString()}</td></tr>;
                })}/>
              )}
              {tab === "payments" && (() => {
                const isCryptoDeposit = (row: DepositRow) =>
                  row.provider === "nowpayments" || (row.payment_method ?? "").toLowerCase() === "crypto";
                const mpesaDeposits = deposits.filter((row) => !isCryptoDeposit(row));
                const cryptoDeposits = deposits.filter((row) => isCryptoDeposit(row));
                const query = search.toLowerCase();
                return (
                  <div className="space-y-3">
                    <div className="inline-flex rounded-lg border border-[var(--border-main)] bg-[var(--bg-card)] p-1">
                      <button
                        type="button"
                        onClick={() => setPaymentTab("mpesa")}
                        className={`rounded-md px-3.5 py-1.5 text-[12px] font-semibold transition-colors ${
                          paymentTab === "mpesa"
                            ? "bg-[var(--gold-primary)] text-[#111318]"
                            : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                        }`}
                      >
                        M-Pesa Deposits ({mpesaDeposits.length})
                      </button>
                      <button
                        type="button"
                        onClick={() => setPaymentTab("crypto")}
                        className={`rounded-md px-3.5 py-1.5 text-[12px] font-semibold transition-colors ${
                          paymentTab === "crypto"
                            ? "bg-[var(--gold-primary)] text-[#111318]"
                            : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                        }`}
                      >
                        Crypto Deposits ({cryptoDeposits.length})
                      </button>
                    </div>

                    {paymentTab === "mpesa" ? (
                      <TableCard
                        title="M-Pesa deposits"
                        subtitle="PayHero & Safaricom Daraja customer deposits"
                        headers={["Transaction", "Amount", "Phone", "Receipt", "Status", "Created"]}
                        rows={mpesaDeposits
                          .filter((row) =>
                            `${row.id} ${row.status} ${row.phone_number ?? ""} ${row.mpesa_receipt_number ?? ""}`
                              .toLowerCase()
                              .includes(query),
                          )
                          .map((row) => (
                            <tr key={row.id}>
                              <td className="px-4 py-3 font-mono-num">{row.id}</td>
                              <td className="px-4 py-3 font-bold">{money(row.amount)}</td>
                              <td className="px-4 py-3">{row.phone_number || "-"}</td>
                              <td className="px-4 py-3">{row.mpesa_receipt_number || "-"}</td>
                              <td className="px-4 py-3"><Status status={row.status} /></td>
                              <td className="px-4 py-3 text-[var(--text-secondary)]">
                                {new Date(row.created_at).toLocaleString()}
                              </td>
                            </tr>
                          ))}
                      />
                    ) : (
                      <TableCard
                        title="Crypto deposits"
                        subtitle="NOWPayments customer deposits"
                        headers={["Transaction", "Amount (USD)", "Crypto", "Address", "Payment ID", "Status", "Created"]}
                        rows={cryptoDeposits
                          .filter((row) =>
                            `${row.id} ${row.status} ${row.crypto_currency ?? ""} ${row.crypto_address ?? ""} ${row.external_payment_id ?? ""}`
                              .toLowerCase()
                              .includes(query),
                          )
                          .map((row) => (
                            <tr key={row.id}>
                              <td className="px-4 py-3 font-mono-num">{row.id}</td>
                              <td className="px-4 py-3 font-bold">{money(row.amount)}</td>
                              <td className="px-4 py-3 font-mono-num">
                                {row.crypto_amount != null ? `${Number(row.crypto_amount)} ` : ""}
                                {(row.crypto_currency ?? "-").toUpperCase()}
                              </td>
                              <td className="px-4 py-3 font-mono-num max-w-[180px] truncate" title={row.crypto_address ?? ""}>
                                {row.crypto_address || "-"}
                              </td>
                              <td className="px-4 py-3 font-mono-num">{row.external_payment_id || "-"}</td>
                              <td className="px-4 py-3"><Status status={row.status} /></td>
                              <td className="px-4 py-3 text-[var(--text-secondary)]">
                                {new Date(row.created_at).toLocaleString()}
                              </td>
                            </tr>
                          ))}
                      />
                    )}
                  </div>
                );
              })()}
              {tab === "withdrawals" && (
                <div className="space-y-3">
                  <MetricCards />
                  <TableCard title="Withdrawal requests" subtitle="Manual M-Pesa payout processing" headers={["Request","User","Amount","Destination","Status","Created",""]} rows={filteredWithdrawals.map((row)=>{
                    const profile = profileById.get(row.user_id);
                    return <tr key={row.id}><td className="px-4 py-3 font-mono-num">{row.id}</td><td className="px-4 py-3"><b>{profileDisplayName(profile)}</b><div className="text-[10px] text-[var(--text-muted)]">{profile?.email || ""}</div></td><td className="px-4 py-3 font-bold">{money(row.amount)}</td><td className="px-4 py-3">{row.phone_number || "-"}</td><td className="px-4 py-3"><Status status={row.status}/></td><td className="px-4 py-3 text-[var(--text-secondary)]">{new Date(row.created_at).toLocaleString()}</td><td className="px-4 py-3">{row.status==="pending"&&<div className="flex justify-end gap-2"><button type="button" onClick={()=>void handleWithdrawal(row.id,"approve")} className="rounded-lg bg-[var(--success)] px-3 py-1.5 text-[11px] font-bold text-white">Approve</button><button type="button" onClick={()=>void handleWithdrawal(row.id,"reject")} className="rounded-lg border border-[var(--border-main)] px-3 py-1.5 text-[11px]">Reject</button></div>}{row.status==="approved"&&<button type="button" onClick={()=>void handleWithdrawal(row.id,"complete")} className="rounded-lg bg-[var(--gold-primary)] px-3 py-1.5 text-[11px] font-bold text-[#111318]">Mark paid</button>}</td></tr>;
                  })}/>
                </div>
              )}
              {tab === "trades" && (
                <TableCard title="Trade activity" subtitle="Server-authoritative trade records" headers={["Trade","User","Symbol","Type","Stake","P/L","Status","Created"]} rows={trades.filter((row)=>`${row.id} ${row.symbol} ${row.status}`.toLowerCase().includes(search.toLowerCase())).map((row)=>{
                  const profile = profileById.get(row.user_id);
                  return <tr key={row.id}><td className="px-4 py-3 font-mono-num">{row.id}</td><td className="px-4 py-3">{profileDisplayName(profile)}</td><td className="px-4 py-3">{row.symbol}</td><td className="px-4 py-3 capitalize">{row.trade_type.replace("_"," / ")}</td><td className="px-4 py-3 font-bold">{money(row.stake)}</td><td className="px-4 py-3">{row.profit_loss == null ? "-" : money(row.profit_loss)}</td><td className="px-4 py-3"><Status status={row.status}/></td><td className="px-4 py-3 text-[var(--text-secondary)]">{new Date(row.created_at).toLocaleString()}</td></tr>;
                })}/>
              )}
              {tab === "reports" && (
                <MetricCards />
              )}
              {tab === "support" && (
                <div className="grid min-h-[600px] grid-cols-1 overflow-hidden rounded-xl border border-[var(--border-main)] bg-[var(--bg-card)] lg:grid-cols-[320px_1fr]">
                  <div className="border-b border-[var(--border-main)] lg:border-b-0 lg:border-r">
                    <div className="border-b border-[var(--border-main)] px-4 py-3">
                      <h3 className="text-[14px] font-bold">Support inbox</h3>
                      <p className="text-[11px] text-[var(--text-muted)]">{supportThreads.length} thread{supportThreads.length === 1 ? "" : "s"}</p>
                    </div>
                    <div className="max-h-[520px] overflow-y-auto">
                      {supportThreads.map((thread) => {
                        const profile = profileById.get(thread.user_id);
                        return (
                          <button
                            key={thread.id}
                            type="button"
                            onClick={() => void markSupportThreadRead(thread.id)}
                            className={`w-full border-b border-[var(--border-subtle)] px-4 py-3 text-left ${selectedSupportThreadId === thread.id ? "bg-[var(--gold-tint)]" : "hover:bg-[var(--bg-elevated)]"}`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <b className="flex min-w-0 items-center gap-2 truncate text-[12px]">
                                {thread.unread_for_admin && <span className="h-2 w-2 shrink-0 rounded-full bg-[var(--danger)]" />}
                                <span className="truncate">{thread.subject}</span>
                              </b>
                              <Status status={thread.status} />
                            </div>
                            <p className="mt-1 truncate text-[10px] text-[var(--text-muted)]">{profileDisplayName(profile)} · {thread.type}</p>
                          </button>
                        );
                      })}
                      {supportThreads.length === 0 && <p className="p-5 text-center text-[11px] text-[var(--text-muted)]">No support requests or conversations.</p>}
                    </div>
                  </div>
                  <div className="flex min-h-[520px] flex-col">
                    {supportThreads.find((thread) => thread.id === selectedSupportThreadId) ? (
                      <>
                        {(() => {
                          const thread = supportThreads.find((item) => item.id === selectedSupportThreadId)!;
                          const messages = supportMessages.filter((message) => message.thread_id === thread.id);
                          return (
                            <>
                              <div className="flex items-center justify-between border-b border-[var(--border-main)] px-4 py-3">
                                <div><h3 className="text-[14px] font-bold">{thread.subject}</h3><p className="text-[10px] text-[var(--text-muted)]">{profileDisplayName(profileById.get(thread.user_id))} · {thread.type}</p></div>
                                <select value={thread.status} onChange={(event) => void updateSupportStatus(event.target.value as SupportThreadRow["status"])} className="h-8 rounded-lg border border-[var(--border-main)] bg-[var(--bg-input)] px-2 text-[11px]">
                                  <option value="open">Open</option><option value="pending">Pending</option><option value="resolved">Resolved</option><option value="closed">Closed</option>
                                </select>
                              </div>
                              <div className="flex-1 space-y-3 overflow-y-auto p-4">
                                {messages.map((message) => (
                                  <div key={message.id} className={`flex ${message.sender_role === "support" ? "justify-end" : "justify-start"}`}>
                                    <div className={`max-w-[82%] rounded-xl px-3 py-2 ${message.sender_role === "support" ? "bg-[var(--gold-primary)] text-[#111318]" : "border border-[var(--border-subtle)] bg-[var(--bg-input)]"}`}>
                                      <p className="text-[12px] whitespace-pre-wrap">{message.message}</p>
                                      <p className={`mt-1 text-[9px] ${message.sender_role === "support" ? "text-[#111318]/70" : "text-[var(--text-muted)]"}`}>{message.sender_role === "support" ? "Support" : "Customer"} · {new Date(message.created_at).toLocaleString()}</p>
                                    </div>
                                  </div>
                                ))}
                                {messages.length === 0 && <p className="text-center text-[11px] text-[var(--text-muted)]">No messages in this thread.</p>}
                              </div>
                              <div className="flex gap-2 border-t border-[var(--border-main)] p-3">
                                <textarea value={supportReply} onChange={(event) => setSupportReply(event.target.value)} rows={2} placeholder="Reply to customer..." className="min-h-10 flex-1 resize-none rounded-lg border border-[var(--border-main)] bg-[var(--bg-input)] px-3 py-2 text-[12px] outline-none" />
                                <button type="button" disabled={!supportReply.trim()} onClick={() => void sendSupportReply()} className="self-end rounded-lg bg-[var(--gold-primary)] px-4 py-2 text-[12px] font-bold text-[#111318] disabled:opacity-40">Send</button>
                              </div>
                            </>
                          );
                        })()}
                      </>
                    ) : (
                      <div className="flex flex-1 items-center justify-center text-[12px] text-[var(--text-muted)]">Select a support thread.</div>
                    )}
                  </div>
                </div>
              )}
              {tab === "settings" && (
                <div className="grid grid-cols-1 gap-3 xl:grid-cols-2">
                  <div className="rounded-xl border border-[var(--border-main)] bg-[var(--bg-card)] p-4"><h3 className="text-[14px] font-bold">Trading configuration</h3><p className="mt-0.5 text-[11px] text-[var(--text-muted)]">Database-backed platform settings</p><div className="mt-5 space-y-4"><label className="block"><span className="mb-1.5 block text-[11px] text-[var(--text-muted)]">Payout percentage</span><input type="number" value={payoutPercentage} onChange={(event)=>setPayoutPercentage(event.target.value)} className="h-9 w-full rounded-lg border border-[var(--border-main)] bg-[var(--bg-input)] px-3 text-[12px]"/></label><label className="block"><span className="mb-1.5 block text-[11px] text-[var(--text-muted)]">Minimum stake</span><input type="number" value={minimumStake} onChange={(event)=>setMinimumStake(event.target.value)} className="h-9 w-full rounded-lg border border-[var(--border-main)] bg-[var(--bg-input)] px-3 text-[12px]"/></label><label className="flex items-center justify-between rounded-lg border border-[var(--border-main)] px-3 py-3 text-[12px]"><span>Trading enabled</span><input type="checkbox" checked={tradingEnabled} onChange={(event)=>setTradingEnabled(event.target.checked)} className="accent-[var(--gold-primary)]"/></label><div><span className="mb-1.5 block text-[11px] text-[var(--text-muted)]">M-Pesa STK Push Provider</span><div className="grid grid-cols-2 gap-2">{([["payhero","PayHero Kenya"],["daraja","Safaricom Daraja"]] as const).map(([key,label])=><button key={key} type="button" onClick={()=>setMpesaProvider(key)} className={`h-9 rounded-lg border px-3 text-[12px] font-semibold transition-colors ${mpesaProvider===key?"border-[var(--gold-primary)] bg-[var(--gold-tint)] text-[var(--gold-primary)]":"border-[var(--border-main)] bg-[var(--bg-input)] text-[var(--text-secondary)]"}`}>{label}</button>)}</div><p className="mt-1.5 text-[10px] text-[var(--text-muted)]">Active gateway for new M-Pesa deposits. Daraja remains preserved as fallback.</p></div><button type="button" onClick={()=>void saveSettings()} className="h-9 rounded-lg bg-[var(--gold-primary)] px-4 text-[12px] font-bold text-[#111318]">Save changes</button></div></div>
                  <div className="rounded-xl border border-[var(--border-main)] bg-[var(--bg-card)] p-4"><h3 className="text-[14px] font-bold">Database status</h3><p className="mt-2 text-[12px] text-[var(--text-secondary)]">Records are loaded directly from Supabase. Empty tables are displayed as zero or no records, never sample data.</p><button type="button" onClick={()=>void loadData()} className="mt-5 h-9 rounded-lg border border-[var(--border-main)] px-4 text-[12px] font-semibold">Refresh data</button></div>
                </div>
              )}
            </>
          )}
        </div>
      </main>
    </div>
  );
};

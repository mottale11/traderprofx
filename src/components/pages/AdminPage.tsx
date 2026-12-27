import React, { useEffect, useMemo, useState } from "react";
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

type Tab = "overview" | "users" | "payments" | "withdrawals" | "trades" | "reports" | "settings";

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

export const AdminPage: React.FC = () => {
  const { theme, toggleTheme, pushToast } = useTrading();
  const [tab, setTab] = useState<Tab>("overview");
  const [menu, setMenu] = useState(false);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [profiles, setProfiles] = useState<ProfileRow[]>([]);
  const [wallets, setWallets] = useState<WalletRow[]>([]);
  const [deposits, setDeposits] = useState<DepositRow[]>([]);
  const [withdrawals, setWithdrawals] = useState<WithdrawalRow[]>([]);
  const [trades, setTrades] = useState<TradeRow[]>([]);
  const [payoutPercentage, setPayoutPercentage] = useState("20");
  const [tradingEnabled, setTradingEnabled] = useState(false);
  const [minimumStake, setMinimumStake] = useState("1");
  const [mpesaProvider, setMpesaProvider] = useState<"payhero" | "daraja">("payhero");

  const loadData = async () => {
    if (!supabase) {
      setLoading(false);
      setLoadError("Supabase is not configured.");
      return;
    }
    setLoading(true);
    setLoadError("");
    const [profilesRes, walletsRes, depositsRes, withdrawalsRes, tradesRes, settingsRes, providerRes] =
      await Promise.all([
        supabase.from("profiles").select("*").order("created_at", { ascending: false }),
        supabase.from("wallets").select("*"),
        supabase.from("deposits").select("*").order("created_at", { ascending: false }).limit(250),
        supabase.from("withdrawal_requests").select("*").order("created_at", { ascending: false }).limit(250),
        supabase.from("trades").select("*").order("created_at", { ascending: false }).limit(250),
        supabase.from("trade_settings").select("*").eq("id", true).maybeSingle(),
        supabase.from("platform_settings").select("setting_value").eq("setting_key", "mpesa_provider").maybeSingle(),
      ]);

    const firstError =
      profilesRes.error ??
      walletsRes.error ??
      depositsRes.error ??
      withdrawalsRes.error ??
      tradesRes.error ??
      settingsRes.error;

    if (firstError) {
      setLoadError(firstError.message);
    } else {
      setProfiles((profilesRes.data ?? []) as ProfileRow[]);
      setWallets((walletsRes.data ?? []) as WalletRow[]);
      setDeposits((depositsRes.data ?? []) as DepositRow[]);
      setWithdrawals((withdrawalsRes.data ?? []) as WithdrawalRow[]);
      setTrades((tradesRes.data ?? []) as TradeRow[]);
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

  const profileById = useMemo(
    () => new Map(profiles.map((profile) => [profile.id, profile])),
    [profiles],
  );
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

  const nav: { id: Tab; label: string; icon: React.ReactNode }[] = [
    { id: "overview", label: "Overview", icon: <LayoutDashboard className="h-4 w-4" /> },
    { id: "users", label: "Users", icon: <Users className="h-4 w-4" /> },
    { id: "payments", label: "Payments", icon: <WalletCards className="h-4 w-4" /> },
    { id: "withdrawals", label: "Withdrawals", icon: <Banknote className="h-4 w-4" /> },
    { id: "trades", label: "Trade activity", icon: <Activity className="h-4 w-4" /> },
    { id: "reports", label: "Reports", icon: <ArrowDownRight className="h-4 w-4" /> },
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
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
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
          <div className="flex items-center gap-2"><div className="relative hidden sm:block"><Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search records..." className="h-9 w-48 rounded-lg border border-[var(--border-main)] bg-[var(--bg-card)] pl-8 pr-3 text-[12px] outline-none" /></div><button type="button" onClick={toggleTheme} className="flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--border-main)]">{theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}</button><button type="button" className="relative flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--border-main)]"><Bell className="h-4 w-4" /><span className="absolute right-2 top-2 h-1.5 w-1.5 rounded-full bg-[var(--danger)]" /></button></div>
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
                    <TableCard title="Recent users" subtitle="Profiles from Supabase" headers={["User","Status","Joined"]} rows={filteredProfiles.slice(0,8).map((profile)=><tr key={profile.id}><td className="px-4 py-3"><b>{profile.full_name||"Unnamed user"}</b><div className="text-[10px] text-[var(--text-muted)]">{profile.email}</div></td><td className="px-4 py-3"><Status status={profile.account_status==="suspended"?"Suspended":profile.verification_status==="verified"?"Verified":profile.verification_status}/></td><td className="px-4 py-3 text-[var(--text-secondary)]">{new Date(profile.created_at).toLocaleDateString()}</td></tr>)}/>
                    <TableCard title="Recent withdrawals" subtitle="Live payout requests" headers={["Request","Amount","Status"]} rows={filteredWithdrawals.slice(0,8).map((row)=><tr key={row.id}><td className="px-4 py-3 font-mono-num">{row.id}</td><td className="px-4 py-3 font-bold">{money(row.amount)}</td><td className="px-4 py-3"><Status status={row.status}/></td></tr>)}/>
                  </div>
                </div>
              )}
              {tab === "users" && (
                <TableCard title="All users" subtitle="Customer profiles and wallet balances" headers={["User","Wallet","Country","Status","Joined"]} rows={filteredProfiles.map((profile) => {
                  const wallet = walletById.get(profile.id);
                  return <tr key={profile.id}><td className="px-4 py-3"><b>{profile.full_name || "Unnamed user"}</b><div className="text-[10px] text-[var(--text-muted)]">{profile.email}</div></td><td className="px-4 py-3 font-bold">{money(wallet?.available_balance ?? 0)}</td><td className="px-4 py-3 text-[var(--text-secondary)]">{profile.phone_number || "-"}</td><td className="px-4 py-3"><Status status={profile.account_status === "suspended" ? "Suspended" : profile.verification_status} /></td><td className="px-4 py-3 text-[var(--text-secondary)]">{new Date(profile.created_at).toLocaleDateString()}</td></tr>;
                })}/>
              )}
              {tab === "payments" && (
                <TableCard title="Deposit transactions" subtitle="Daraja-backed customer deposits" headers={["Transaction","Amount","Phone","Receipt","Status","Created"]} rows={deposits.filter((row)=>`${row.id} ${row.status} ${row.phone_number ?? ""}`.toLowerCase().includes(search.toLowerCase())).map((row)=><tr key={row.id}><td className="px-4 py-3 font-mono-num">{row.id}</td><td className="px-4 py-3 font-bold">{money(row.amount)}</td><td className="px-4 py-3">{row.phone_number || "-"}</td><td className="px-4 py-3">{row.mpesa_receipt_number || "-"}</td><td className="px-4 py-3"><Status status={row.status}/></td><td className="px-4 py-3 text-[var(--text-secondary)]">{new Date(row.created_at).toLocaleString()}</td></tr>)}/>
              )}
              {tab === "withdrawals" && (
                <div className="space-y-3">
                  <MetricCards />
                  <TableCard title="Withdrawal requests" subtitle="Manual M-Pesa payout processing" headers={["Request","User","Amount","Destination","Status","Created",""]} rows={filteredWithdrawals.map((row)=>{
                    const profile = profileById.get(row.user_id);
                    return <tr key={row.id}><td className="px-4 py-3 font-mono-num">{row.id}</td><td className="px-4 py-3"><b>{profile?.full_name || "-"}</b><div className="text-[10px] text-[var(--text-muted)]">{profile?.email || ""}</div></td><td className="px-4 py-3 font-bold">{money(row.amount)}</td><td className="px-4 py-3">{row.phone_number || "-"}</td><td className="px-4 py-3"><Status status={row.status}/></td><td className="px-4 py-3 text-[var(--text-secondary)]">{new Date(row.created_at).toLocaleString()}</td><td className="px-4 py-3">{row.status==="pending"&&<div className="flex justify-end gap-2"><button type="button" onClick={()=>void handleWithdrawal(row.id,"approve")} className="rounded-lg bg-[var(--success)] px-3 py-1.5 text-[11px] font-bold text-white">Approve</button><button type="button" onClick={()=>void handleWithdrawal(row.id,"reject")} className="rounded-lg border border-[var(--border-main)] px-3 py-1.5 text-[11px]">Reject</button></div>}{row.status==="approved"&&<button type="button" onClick={()=>void handleWithdrawal(row.id,"complete")} className="rounded-lg bg-[var(--gold-primary)] px-3 py-1.5 text-[11px] font-bold text-[#111318]">Mark paid</button>}</td></tr>;
                  })}/>
                </div>
              )}
              {tab === "trades" && (
                <TableCard title="Trade activity" subtitle="Server-authoritative trade records" headers={["Trade","User","Symbol","Type","Stake","P/L","Status","Created"]} rows={trades.filter((row)=>`${row.id} ${row.symbol} ${row.status}`.toLowerCase().includes(search.toLowerCase())).map((row)=>{
                  const profile = profileById.get(row.user_id);
                  return <tr key={row.id}><td className="px-4 py-3 font-mono-num">{row.id}</td><td className="px-4 py-3">{profile?.full_name || "-"}</td><td className="px-4 py-3">{row.symbol}</td><td className="px-4 py-3 capitalize">{row.trade_type.replace("_"," / ")}</td><td className="px-4 py-3 font-bold">{money(row.stake)}</td><td className="px-4 py-3">{row.profit_loss == null ? "-" : money(row.profit_loss)}</td><td className="px-4 py-3"><Status status={row.status}/></td><td className="px-4 py-3 text-[var(--text-secondary)]">{new Date(row.created_at).toLocaleString()}</td></tr>;
                })}/>
              )}
              {tab === "reports" && (
                <MetricCards />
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

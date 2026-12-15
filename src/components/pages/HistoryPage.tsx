import React, { useMemo, useState } from "react";
import {
  ArrowDownLeft,
  ArrowLeft,
  ArrowUpRight,
  Download,
  Search,
} from "lucide-react";
import { useTrading } from "../../context/TradingContext";

export const HistoryPage: React.FC = () => {
  const { transactions, setActivePage, pushToast } = useTrading();
  const [search, setSearch] = useState("");
  const [txTypeFilter, setTxTypeFilter] = useState<"all" | "deposit" | "withdrawal">("all");

  // Only deposits and withdrawals on the History page
  const cashierTransactions = useMemo(
    () =>
      transactions.filter(
        (t) => t.type === "deposit" || t.type === "withdrawal"
      ),
    [transactions]
  );

  const filteredTx = useMemo(() => {
    const q = search.trim().toLowerCase();
    return cashierTransactions.filter((t) => {
      if (txTypeFilter !== "all" && t.type !== txTypeFilter) return false;
      if (!q) return true;
      return (
        t.id.toLowerCase().includes(q) ||
        t.description.toLowerCase().includes(q) ||
        (t.method ?? "").toLowerCase().includes(q) ||
        t.reference.toLowerCase().includes(q)
      );
    });
  }, [cashierTransactions, search, txTypeFilter]);

  const totals = useMemo(() => {
    let deposited = 0;
    let withdrawn = 0;
    let depositCount = 0;
    let withdrawalCount = 0;
    for (const tx of cashierTransactions) {
      if (tx.type === "deposit") {
        deposited += Math.abs(tx.amount);
        depositCount += 1;
      } else if (tx.type === "withdrawal") {
        withdrawn += Math.abs(tx.amount);
        withdrawalCount += 1;
      }
    }
    return { deposited, withdrawn, depositCount, withdrawalCount };
  }, [cashierTransactions]);

  const handleExport = () => {
    const rows = [
      "id,type,method,account,amount,status,reference,timestamp",
      ...filteredTx.map(
        (t) =>
          `${t.id},${t.type},"${t.method ?? ""}",${t.accountType},${t.amount},${t.status},"${t.reference}",${new Date(t.timestamp).toISOString()}`
      ),
    ];
    const blob = new Blob([rows.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "traderprofx-deposits-withdrawals.csv";
    a.click();
    URL.revokeObjectURL(url);
    pushToast({
      title: "History Exported",
      description: `Downloaded ${filteredTx.length} deposit/withdrawal records as CSV.`,
      variant: "gold",
    });
  };

  return (
    <div className="flex-1 overflow-y-auto thin-scrollbar p-4 sm:p-6 lg:p-8 pb-24 md:pb-8">
      <div className="max-w-6xl mx-auto space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <button
              type="button"
              onClick={() => setActivePage("trade")}
              className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[var(--text-secondary)] hover:text-[var(--gold-primary)] mb-2"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Trading Terminal</span>
            </button>
            <h1 className="text-[22px] sm:text-[24px] font-bold text-[var(--text-primary)] tracking-tight">
              Transaction History
            </h1>
            <p className="text-[13px] text-[var(--text-secondary)] mt-0.5">
              Records of deposits and withdrawals across your Traderprofx wallets.
            </p>
          </div>

          <button
            type="button"
            onClick={handleExport}
            disabled={filteredTx.length === 0}
            className="inline-flex items-center justify-center gap-2 h-9 px-3.5 rounded-lg border border-[var(--border-main)] bg-[var(--bg-card)] hover:border-[var(--gold-border)] disabled:opacity-40 text-[13px] font-semibold text-[var(--text-primary)] shrink-0"
          >
            <Download className="w-4 h-4 text-[var(--gold-primary)]" />
            <span>Export CSV</span>
          </button>
        </div>

        {/* Summary Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="p-4 rounded-xl bg-[var(--bg-card)] border border-[var(--border-main)]">
            <div className="text-[12px] text-[var(--text-muted)]">Total Deposited</div>
            <div className="font-mono-num text-[20px] font-bold text-[var(--success)] mt-0.5">
              +${totals.deposited.toFixed(2)}
            </div>
          </div>
          <div className="p-4 rounded-xl bg-[var(--bg-card)] border border-[var(--border-main)]">
            <div className="text-[12px] text-[var(--text-muted)]">Total Withdrawn</div>
            <div className="font-mono-num text-[20px] font-bold text-[var(--danger)] mt-0.5">
              -${totals.withdrawn.toFixed(2)}
            </div>
          </div>
          <div className="p-4 rounded-xl bg-[var(--bg-card)] border border-[var(--border-main)]">
            <div className="text-[12px] text-[var(--text-muted)]">Cashier Transactions</div>
            <div className="font-mono-num text-[20px] font-bold text-[var(--text-primary)] mt-0.5">
              {cashierTransactions.length}
            </div>
          </div>
        </div>

        {/* Filter Bar */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 p-3 rounded-xl bg-[var(--bg-card)] border border-[var(--border-main)]">
          <div className="inline-flex p-1 rounded-lg bg-[var(--bg-input)] border border-[var(--border-subtle)] self-start">
            {(
              [
                { id: "all", label: `All (${cashierTransactions.length})` },
                { id: "deposit", label: `Deposits (${totals.depositCount})` },
                { id: "withdrawal", label: `Withdrawals (${totals.withdrawalCount})` },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTxTypeFilter(item.id)}
                className={`px-3.5 py-1.5 rounded-md text-[12px] font-semibold transition-colors whitespace-nowrap ${
                  txTypeFilter === item.id
                    ? "bg-[var(--gold-primary)] text-[#111318]"
                    : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <div className="relative flex-1 sm:flex-initial">
            <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search ID, method, reference..."
              className="w-full sm:w-64 h-9 pl-8 pr-3 rounded-lg bg-[var(--bg-input)] border border-[var(--border-main)] text-[12px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--gold-primary)]"
            />
          </div>
        </div>

        {/* Table */}
        <div className="rounded-xl bg-[var(--bg-card)] border border-[var(--border-main)] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[var(--border-main)] bg-[var(--bg-secondary)] text-[11px] font-semibold text-[var(--text-muted)]">
                  <th className="py-3 px-4">ID</th>
                  <th className="py-3 px-4">Type</th>
                  <th className="py-3 px-4">Method & Reference</th>
                  <th className="py-3 px-4">Account</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Amount</th>
                  <th className="py-3 px-4 text-right">Timestamp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)] text-[12px]">
                {filteredTx.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-12 px-4 text-center">
                      <div className="text-[14px] font-semibold text-[var(--text-primary)]">
                        No deposit or withdrawal transactions found
                      </div>
                      <p className="text-[12px] text-[var(--text-muted)] mt-1 mb-4">
                        Your completed deposits and withdrawal requests will appear here.
                      </p>
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setActivePage("deposit")}
                          className="px-4 py-2 rounded-lg bg-[var(--gold-primary)] hover:bg-[var(--gold-hover)] text-[#111318] text-[12px] font-semibold"
                        >
                          Deposit Funds
                        </button>
                        <button
                          type="button"
                          onClick={() => setActivePage("withdraw")}
                          className="px-4 py-2 rounded-lg border border-[var(--border-main)] bg-[var(--bg-elevated)] text-[var(--text-primary)] text-[12px] font-semibold"
                        >
                          Withdraw Funds
                        </button>
                      </div>
                    </td>
                  </tr>
                ) : (
                  filteredTx.map((tx) => {
                    const isDeposit = tx.type === "deposit";
                    return (
                      <tr key={tx.id} className="hover:bg-[var(--bg-elevated)]/35">
                        <td className="py-3 px-4 font-mono-num text-[var(--text-secondary)] whitespace-nowrap">
                          {tx.id}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center gap-1.5 font-semibold ${
                              isDeposit ? "text-[var(--success)]" : "text-[var(--danger)]"
                            }`}
                          >
                            {isDeposit ? (
                              <ArrowDownLeft className="w-3.5 h-3.5" />
                            ) : (
                              <ArrowUpRight className="w-3.5 h-3.5" />
                            )}
                            {isDeposit ? "Deposit" : "Withdrawal"}
                          </span>
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-medium text-[var(--text-primary)]">
                            {tx.method ?? tx.description}
                          </div>
                          <div className="text-[11px] font-mono-num text-[var(--text-muted)]">
                            {tx.reference}
                          </div>
                        </td>
                        <td className="py-3 px-4 uppercase text-[11px] font-semibold text-[var(--text-secondary)] whitespace-nowrap">
                          {tx.accountType}
                        </td>
                        <td
                          className={`py-3 px-4 capitalize font-semibold whitespace-nowrap ${
                            tx.status === "completed"
                              ? "text-[var(--success)]"
                              : tx.status === "pending"
                              ? "text-[var(--warning)]"
                              : "text-[var(--danger)]"
                          }`}
                        >
                          {tx.status}
                        </td>
                        <td
                          className={`py-3 px-4 text-right font-mono-num font-bold whitespace-nowrap ${
                            isDeposit ? "text-[var(--success)]" : "text-[var(--danger)]"
                          }`}
                        >
                          {isDeposit ? "+" : "-"}${Math.abs(tx.amount).toFixed(2)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono-num text-[var(--text-muted)] whitespace-nowrap">
                          {new Date(tx.timestamp).toLocaleString()}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};

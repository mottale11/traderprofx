import React, { useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  ShieldCheck,
} from "lucide-react";
import { useTrading } from "../../context/TradingContext";
import { MpesaLogo, UsdtLogo } from "../ui/PaymentLogos";

const WITHDRAW_METHODS = [
  { id: "M-Pesa", label: "M-Pesa / Mobile Money", eta: "Instant", icon: <MpesaLogo className="w-10 h-10" /> },
  { id: "USDT (TRC20)", label: "USDT (TRC20)", eta: "5 – 15 mins", icon: <UsdtLogo className="w-10 h-10" /> },
];

export const WithdrawPage: React.FC = () => {
  const { realBalance, withdrawFunds, setActivePage, transactions, user } =
    useTrading();

  const [method, setMethod] = useState(WITHDRAW_METHODS[0].id);
  const [amount, setAmount] = useState<string>("50");
  const [destination, setDestination] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const isMpesa = method === "M-Pesa";

  const isValidMpesaPhone = (raw: string) => {
    const cleaned = raw.replace(/[\s\-()]/g, "");
    return /^(?:\+?254|0)?(?:7|1)\d{8}$/.test(cleaned);
  };

  const isValidTrc20Address = (raw: string) => {
    return /^T[1-9A-HJ-NP-Za-km-z]{33}$/.test(raw.trim());
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);

    const trimmedDest = destination.trim();
    if (isMpesa) {
      if (!trimmedDest || !isValidMpesaPhone(trimmedDest)) {
        setError(
          "Please enter a valid M-Pesa phone number (e.g. 0712345678 or +254712345678)."
        );
        return;
      }
    } else {
      if (!trimmedDest || !isValidTrc20Address(trimmedDest)) {
        setError(
          "Please enter a valid USDT TRC20 wallet address (starts with T, 34 characters)."
        );
        return;
      }
    }

    const num = Number(amount);
    const res = await withdrawFunds(num, method, trimmedDest);
    if (!res.ok) {
      setError(res.error ?? "Withdrawal failed.");
      return;
    }

    setSuccessMsg(
      `Withdrawal of $${num.toFixed(2)} USD via ${method} (${trimmedDest}) has been queued for processing.`
    );
    setDestination("");
  };

  const recentWithdrawals = transactions
    .filter((t) => t.type === "withdrawal")
    .slice(0, 6);

  return (
    <div className="flex-1 overflow-y-auto thin-scrollbar p-4 sm:p-6 lg:p-8 pb-24 md:pb-8">
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="flex items-center justify-between gap-3">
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
              Withdraw Funds
            </h1>
            <p className="text-[13px] text-[var(--text-secondary)]">
              Transfer funds from your verified Real USD wallet.
            </p>
          </div>
          <div className="text-right">
            <div className="text-[11px] text-[var(--text-muted)]">Available Real Balance</div>
            <div className="font-mono-num text-[22px] font-bold text-[var(--text-primary)]">
              ${realBalance.toFixed(2)}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <form
            onSubmit={handleSubmit}
            noValidate
            className="lg:col-span-2 p-4 sm:p-5 rounded-xl bg-[var(--bg-card)] border border-[var(--border-main)] space-y-4"
          >
            <div>
              <h2 className="text-[15px] font-semibold text-[var(--text-primary)] mb-3">
                1. Payout Method
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {WITHDRAW_METHODS.map((m) => {
                  const active = method === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => {
                        setMethod(m.id);
                        setDestination("");
                        setError(null);
                        setSuccessMsg(null);
                      }}
                      className={`flex items-center gap-3 p-3 rounded-xl border text-left transition-colors ${
                        active
                          ? "bg-[var(--gold-tint)] border-[var(--gold-primary)]"
                          : "bg-[var(--bg-input)] border-[var(--border-main)] hover:border-[var(--text-muted)]"
                      }`}
                    >
                      <div
                        className={`w-10 h-10 rounded-lg overflow-hidden flex items-center justify-center shrink-0 border ${
                          active
                            ? "border-[var(--gold-primary)]"
                            : "border-[var(--border-subtle)]"
                        }`}
                      >
                        {m.icon}
                      </div>
                      <div>
                        <div className="text-[13px] font-semibold text-[var(--text-primary)]">
                          {m.label}
                        </div>
                        <div className="text-[11px] text-[var(--text-muted)]">
                          ETA: {m.eta}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[12px] font-medium text-[var(--text-secondary)] mb-1.5">
                  Withdrawal Amount (USD)
                </label>
                <div className="flex items-center h-11 px-3 rounded-xl bg-[var(--bg-input)] border border-[var(--border-main)] focus-within:border-[var(--gold-primary)]">
                  <span className="font-mono-num font-bold text-[var(--gold-primary)] mr-1.5">
                    $
                  </span>
                  <input
                    type="number"
                    min="5"
                    step="0.01"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    className="flex-1 bg-transparent font-mono-num text-[15px] font-bold text-[var(--text-primary)] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setAmount(realBalance.toFixed(2))}
                    className="text-[11px] font-semibold text-[var(--gold-primary)] hover:underline ml-2"
                  >
                    MAX
                  </button>
                </div>
              </div>

              <div>
                <label
                  htmlFor="withdraw-destination-input"
                  className="block text-[12px] font-medium text-[var(--text-secondary)] mb-1.5"
                >
                  {isMpesa ? (
                    <>
                      M-Pesa Phone Number <span className="text-[var(--danger)]">*</span>
                    </>
                  ) : (
                    <>
                      USDT TRC20 Wallet Address{" "}
                      <span className="text-[var(--danger)]">*</span>
                    </>
                  )}
                </label>
                <input
                  id="withdraw-destination-input"
                  type={isMpesa ? "tel" : "text"}
                  required
                  value={destination}
                  onChange={(e) => {
                    setDestination(e.target.value);
                    if (error) setError(null);
                  }}
                  placeholder={
                    isMpesa
                      ? "0712 345 678 or +254712345678"
                      : "T... (34-character TRC20 address)"
                  }
                  className="w-full h-11 px-3.5 rounded-xl bg-[var(--bg-input)] border border-[var(--border-main)] font-mono-num text-[13px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--gold-primary)]"
                />
              </div>
            </div>

            {error && (
              <div className="flex items-center gap-2 p-3 rounded-xl bg-[var(--danger-bg)] border border-[var(--danger-border)] text-[12px] text-[var(--danger)]">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {successMsg && (
              <div className="flex items-center gap-2 p-3 rounded-xl bg-[var(--success-bg)] border border-[var(--success-border)] text-[12px] text-[var(--success)]">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{successMsg}</span>
              </div>
            )}

            <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
              <button
                type="submit"
                className="flex-1 h-11 rounded-xl bg-[var(--gold-primary)] hover:bg-[var(--gold-hover)] text-[#111318] text-[14px] font-bold transition-colors"
              >
                Request Withdrawal
              </button>
              {realBalance <= 0 && (
                <button
                  type="button"
                  onClick={() => setActivePage("deposit")}
                  className="h-11 px-4 rounded-xl border border-[var(--gold-border)] bg-[var(--gold-tint)] text-[var(--gold-primary)] text-[13px] font-semibold"
                >
                  Fund Real Wallet
                </button>
              )}
            </div>
          </form>

          <div className="space-y-4">
            <div className="p-4 rounded-xl bg-[var(--bg-card)] border border-[var(--border-main)] space-y-2.5">
              <div className="flex items-center gap-2 text-[13px] font-semibold text-[var(--text-primary)]">
                <ShieldCheck className="w-4 h-4 text-[var(--success)]" />
                <span>Verification Status: {user.kycStatus}</span>
              </div>
              <p className="text-[12px] text-[var(--text-secondary)]">
                Daily withdrawal limit: <strong className="font-mono-num text-[var(--text-primary)]">$25,000.00 USD</strong>. Two-factor authentication is {user.twoFactorEnabled ? "enabled" : "disabled"}.
              </p>
            </div>

            <div className="p-4 rounded-xl bg-[var(--bg-card)] border border-[var(--border-main)] space-y-3">
              <h3 className="text-[14px] font-semibold text-[var(--text-primary)]">
                Withdrawal Requests
              </h3>
              {recentWithdrawals.length === 0 ? (
                <p className="text-[12px] text-[var(--text-muted)]">
                  No withdrawals submitted yet.
                </p>
              ) : (
                <div className="space-y-2">
                  {recentWithdrawals.map((tx) => (
                    <div
                      key={tx.id}
                      className="p-2.5 rounded-lg bg-[var(--bg-input)] border border-[var(--border-subtle)] text-[12px]"
                    >
                      <div className="flex justify-between font-semibold">
                        <span className="text-[var(--text-primary)]">{tx.method}</span>
                        <span className="font-mono-num text-[var(--danger)]">
                          -${Math.abs(tx.amount).toFixed(2)}
                        </span>
                      </div>
                      <div className="flex justify-between text-[11px] text-[var(--text-muted)] mt-1">
                        <span className="truncate max-w-[140px]">{tx.reference}</span>
                        <span className="uppercase font-semibold text-[var(--warning)]">
                          {tx.status}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

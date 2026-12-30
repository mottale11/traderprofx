import React, { useEffect, useRef, useState } from "react";
import { ArrowLeft, CheckCircle2, Clock, Copy, Check, AlertTriangle } from "lucide-react";
import { useTrading } from "../../context/TradingContext";
import { MpesaLogo, UsdtLogo, VisaLogo } from "../ui/PaymentLogos";
import trc20Logo from "../../assets/images/TRC20.jpeg";
import erc20Logo from "../../assets/images/ERC20.jpeg";
import bitcoinLogo from "../../assets/images/Bitcoin.jpeg";
import ethereumLogo from "../../assets/images/Ethereum.jpeg";
import ltcLogo from "../../assets/images/LTC.jpeg";
import tronLogo from "../../assets/images/tron.jpeg";
import solanaLogo from "../../assets/images/Solana.jpeg";
import usdcLogo from "../../assets/images/USDC.jpeg";

const METHODS = [
  {
    id: "M-Pesa",
    label: "M-Pesa / Mobile Money",
    timing: "Instant STK push",
    limits: "$2 - $2,500",
    fee: "0% Fee",
    icon: <MpesaLogo className="w-10 h-10" />,
    available: true,
  },
  {
    id: "USDT (TRC20)",
    label: "Crypto (USDT / BTC / ETH)",
    timing: "NOWPayments · 1 confirmation",
    limits: "$10 - $50,000",
    fee: "0% Fee",
    icon: <UsdtLogo className="w-10 h-10" />,
    available: true,
  },
  {
    id: "Visa / Mastercard",
    label: "Visa / Mastercard",
    timing: "Instant processing",
    limits: "$10 - $10,000",
    fee: "0% Fee",
    icon: <VisaLogo className="w-10 h-10" />,
    available: false,
  },
];

const CRYPTO_OPTIONS = [
  { code: "usdttrc20", label: "USDT", network: "TRC20", logo: trc20Logo },
  { code: "usdterc20", label: "USDT", network: "ERC20", logo: erc20Logo },
  { code: "btc", label: "BTC", network: "Bitcoin", logo: bitcoinLogo },
  { code: "eth", label: "ETH", network: "Ethereum", logo: ethereumLogo },
  { code: "ltc", label: "LTC", network: "Litecoin", logo: ltcLogo },
  { code: "trx", label: "TRX", network: "TRON", logo: tronLogo },
  { code: "sol", label: "SOL", network: "Solana", logo: solanaLogo },
  { code: "usdcerc20", label: "USDC", network: "ERC20", logo: usdcLogo },
];

const QUICK_AMOUNTS_MPESA = [25, 50, 100, 250, 500, 1000];
const QUICK_AMOUNTS_CRYPTO = [15, 25, 50, 100, 250, 500];

export const DepositPage: React.FC = () => {
  const {
    realBalance,
    depositFunds,
    setActivePage,
    transactions,
    pushToast,
    checkDepositStatus,
    initiateCryptoDeposit,
    checkCryptoDepositStatus,
  } = useTrading();

  const [selectedMethod, setSelectedMethod] = useState(METHODS[0].id);
  const [selectedCrypto, setSelectedCrypto] = useState(CRYPTO_OPTIONS[0].code);
  const [amountInput, setAmountInput] = useState<string>("100");
  const amount = amountInput.trim() === "" ? NaN : Number(amountInput);
  const [referenceNote, setReferenceNote] = useState("");
  const [phoneError, setPhoneError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [copiedField, setCopiedField] = useState<"address" | "amount" | null>(null);
  const submissionLock = useRef(false);

  const isCrypto = selectedMethod === "USDT (TRC20)";
  const minAmount = isCrypto ? 10 : 2;
  const maxAmount = isCrypto ? 50000 : 2500;
  const quickAmounts = isCrypto ? QUICK_AMOUNTS_CRYPTO : QUICK_AMOUNTS_MPESA;

  const [receipt, setReceipt] = useState<{
    depositId: string;
    amountUsd: number;
    amountKes: number;
    status: "pending" | "completed" | "failed" | "expired" | "cancelled";
    receiptNumber: string | null;
    failureReason: string | null;
    time: string;
  } | null>(null);

  const [cryptoReceipt, setCryptoReceipt] = useState<{
    depositId: string;
    paymentId: string | null;
    amountUsd: number;
    payAmount: number;
    payCurrency: string;
    payAddress: string;
    expiresAt: string | null;
    paymentStatus: string;
    status: "pending" | "completed" | "failed" | "expired" | "cancelled";
    receiptNumber: string | null;
    failureReason: string | null;
    time: string;
  } | null>(null);

  useEffect(() => {
    let active = true;
    const checkStatus = async () => {
      const latest = await checkDepositStatus(receipt?.depositId);
      if (!active || !latest) return;
      setReceipt((current) => {
        if (!current) {
          if (latest.status !== "pending" || latest.amountKes == null) return current;
          return {
            depositId: latest.depositId,
            amountUsd: latest.amountUsd,
            amountKes: latest.amountKes,
            status: latest.status,
            receiptNumber: latest.receiptNumber,
            failureReason: latest.failureReason,
            time: new Date().toLocaleTimeString(),
          };
        }
        if (current.depositId !== latest.depositId) return current;
        return { ...current, ...latest, amountKes: latest.amountKes ?? current.amountKes };
      });
    };
    void checkStatus();
    const timer = receipt?.status === "pending"
      ? window.setInterval(() => void checkStatus(), 5000)
      : undefined;
    return () => {
      active = false;
      if (timer) window.clearInterval(timer);
    };
  }, [receipt?.depositId, receipt?.status, checkDepositStatus]);

  useEffect(() => {
    let active = true;
    const checkCrypto = async () => {
      const latest = await checkCryptoDepositStatus(cryptoReceipt?.depositId);
      if (!active || !latest || !latest.depositId) return;
      setCryptoReceipt((current) => {
        if (!current) {
          if (latest.status !== "pending" || !latest.payAddress || latest.payAmount == null) return current;
          return {
            depositId: latest.depositId!,
            paymentId: latest.paymentId ?? null,
            amountUsd: latest.amountUsd ?? 0,
            payAmount: latest.payAmount,
            payCurrency: latest.payCurrency ?? "usdttrc20",
            payAddress: latest.payAddress,
            expiresAt: latest.expiresAt ?? null,
            paymentStatus: latest.paymentStatus ?? "waiting",
            status: latest.status,
            receiptNumber: latest.receiptNumber ?? null,
            failureReason: latest.failureReason ?? null,
            time: new Date().toLocaleTimeString(),
          };
        }
        if (current.depositId !== latest.depositId) return current;
        return {
          ...current,
          status: latest.status ?? current.status,
          paymentStatus: latest.paymentStatus ?? current.paymentStatus,
          receiptNumber: latest.receiptNumber ?? current.receiptNumber,
          failureReason: latest.failureReason ?? current.failureReason,
        };
      });
    };
    void checkCrypto();
    const timer = cryptoReceipt?.status === "pending"
      ? window.setInterval(() => void checkCrypto(), 8000)
      : undefined;
    return () => {
      active = false;
      if (timer) window.clearInterval(timer);
    };
  }, [cryptoReceipt?.depositId, cryptoReceipt?.status, checkCryptoDepositStatus]);

  const isValidMpesaPhone = (raw: string) => {
    const cleaned = raw.replace(/[\s\-()]/g, "");
    return /^(?:\+?254|0)?(?:7|1)\d{8}$/.test(cleaned);
  };

  const copyText = async (value: string, field: "address" | "amount") => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(field);
      window.setTimeout(() => setCopiedField(null), 1800);
    } catch {
      pushToast({ title: "Copy failed", description: "Please copy the value manually.", variant: "info" });
    }
  };

  const handleDeposit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submissionLock.current || !Number.isFinite(amount) || amount < minAmount || amount > maxAmount) return;

    if (isCrypto) {
      submissionLock.current = true;
      setIsSubmitting(true);
      try {
        const started = await initiateCryptoDeposit(
          amount,
          selectedCrypto,
          crypto.randomUUID().replaceAll("-", ""),
        );
        if (!started.ok || !started.depositId || !started.payAddress || started.payAmount == null) return;
        setCryptoReceipt({
          depositId: started.depositId,
          paymentId: started.paymentId ?? null,
          amountUsd: started.amountUsd ?? amount,
          payAmount: started.payAmount,
          payCurrency: started.payCurrency ?? selectedCrypto,
          payAddress: started.payAddress,
          expiresAt: started.expiresAt ?? null,
          paymentStatus: started.paymentStatus ?? "waiting",
          status: "pending",
          receiptNumber: null,
          failureReason: null,
          time: new Date().toLocaleTimeString(),
        });
      } finally {
        submissionLock.current = false;
        setIsSubmitting(false);
      }
      return;
    }

    const trimmedRef = referenceNote.trim();
    if (!trimmedRef || !isValidMpesaPhone(trimmedRef)) {
      setPhoneError(
        "Enter a valid M-Pesa phone number (e.g. 0712345678 or +254712345678) to send the M-Pesa prompt."
      );
      return;
    }

    setPhoneError(null);
    submissionLock.current = true;
    setIsSubmitting(true);
    try {
      const started = await depositFunds(
        amount,
        selectedMethod,
        "real",
        trimmedRef,
        crypto.randomUUID().replaceAll("-", ""),
      );
      if (!started.ok || !started.depositId || started.amountKes == null) return;
      setReceipt({
        depositId: started.depositId,
        amountUsd: amount,
        amountKes: started.amountKes,
        status: "pending",
        receiptNumber: null,
        failureReason: null,
        time: new Date().toLocaleTimeString(),
      });
    } finally {
      submissionLock.current = false;
      setIsSubmitting(false);
    }
  };

  const recentDeposits = transactions.filter((t) => t.type === "deposit").slice(0, 5);
  const formatDepositLabel = (raw?: string) => {
    const label = (raw ?? "").trim();
    if (!label || /daraja|safaricom|m-?pesa/i.test(label)) {
      return "M-Pesa deposit confirmed";
    }
    if (/nowpayments/i.test(label)) {
      return label.replace(/Verified\s+NOWPayments/i, "Crypto deposit").replace(/\s+deposit$/i, " confirmed");
    }
    return label;
  };
  const formatCryptoFailureReason = (reason: string | null) => {
    if (!reason) return null;
    if (/m-?pesa|daraja|stk/i.test(reason)) {
      return "Network confirmation was not received. Please try again.";
    }
    return reason;
  };
  const selectedCryptoMeta = CRYPTO_OPTIONS.find((c) => c.code === selectedCrypto) ?? CRYPTO_OPTIONS[0];
  const cryptoReceiptMeta = cryptoReceipt
    ? CRYPTO_OPTIONS.find((c) => c.code === cryptoReceipt.payCurrency)
    : undefined;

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
              Deposit Funds
            </h1>
            <p className="text-[13px] text-[var(--text-secondary)]">
              Fund your Traderprofx trading wallet with zero platform commission.
            </p>
          </div>
          <div className="hidden sm:block text-right">
            <div className="text-[11px] text-[var(--text-muted)]">Real Balance</div>
            <div className="font-mono-num text-[20px] font-bold text-[var(--text-primary)]">
              ${realBalance.toFixed(2)} USD
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Payment Methods */}
          <div className="lg:col-span-2 space-y-4">
            <div className="p-4 sm:p-5 rounded-xl bg-[var(--bg-card)] border border-[var(--border-main)] space-y-4">
              <div>
                <h2 className="text-[15px] font-semibold text-[var(--text-primary)]">
                  1. Select Payment Method
                </h2>
                <p className="mt-1 text-[11px] text-[var(--text-muted)]">Deposits are added to your Real USD wallet.</p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {METHODS.map((m) => {
                  const active = selectedMethod === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => {
                        if (!m.available) {
                          pushToast({
                            title: "Coming Soon",
                            description: `${m.label} deposits are coming soon.`,
                            variant: "info",
                          });
                          return;
                        }
                        setSelectedMethod(m.id);
                        setPhoneError(null);
                      }}
                      className={`flex items-start gap-3 p-3.5 rounded-xl border text-left transition-colors ${
                        active
                          ? "bg-[var(--gold-tint)] border-[var(--gold-primary)]"
                          : m.available
                            ? "bg-[var(--bg-input)] border-[var(--border-main)] hover:border-[var(--text-muted)]"
                            : "bg-[var(--bg-input)] border-[var(--border-main)] opacity-70 hover:border-[var(--gold-border)]"
                      }`}
                      aria-label={m.available ? m.label : `${m.label}, coming soon`}
                      aria-disabled={!m.available}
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
                      <div className="min-w-0">
                        <div className="text-[13px] font-semibold text-[var(--text-primary)] truncate">
                          {m.label}
                        </div>
                        <div className="text-[11px] text-[var(--text-secondary)] mt-0.5">
                          {m.available ? m.timing : "Coming soon"}
                        </div>
                        <div className="text-[11px] font-mono-num text-[var(--text-muted)] mt-1">
                          {m.limits} | {m.fee}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Deposit Form */}
            <form
              onSubmit={handleDeposit}
              noValidate
              className="p-4 sm:p-5 rounded-xl bg-[var(--bg-card)] border border-[var(--border-main)] space-y-4"
            >
              <h2 className="text-[15px] font-semibold text-[var(--text-primary)]">
                2. Deposit Amount (USD)
              </h2>

              <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                {quickAmounts.map((val) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => setAmountInput(String(val))}
                    className={`h-10 rounded-lg border font-mono-num text-[13px] font-semibold transition-colors ${
                      amount === val
                        ? "bg-[var(--gold-tint)] border-[var(--gold-primary)] text-[var(--gold-primary)]"
                        : "bg-[var(--bg-input)] border-[var(--border-main)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    ${val}
                  </button>
                ))}
              </div>

              {isCrypto ? (
                <div className="space-y-3">
                  <div>
                    <label className="block text-[12px] font-medium text-[var(--text-secondary)] mb-1.5">
                      Select Cryptocurrency / Network
                    </label>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {CRYPTO_OPTIONS.map((opt) => {
                        const active = selectedCrypto === opt.code;
                        return (
                          <button
                            key={opt.code}
                            type="button"
                            onClick={() => setSelectedCrypto(opt.code)}
                            className={`flex items-center gap-2.5 px-3 py-2 rounded-lg border text-left transition-colors ${
                              active
                                ? "bg-[var(--gold-tint)] border-[var(--gold-primary)] text-[var(--gold-primary)]"
                                : "bg-[var(--bg-input)] border-[var(--border-main)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                            }`}
                          >
                            <img
                              src={opt.logo}
                              alt={`${opt.label} ${opt.network} logo`}
                              className="w-7 h-7 rounded-full object-cover shrink-0 border border-[var(--border-subtle)] bg-white"
                            />
                            <div className="min-w-0">
                              <div className="text-[12px] font-bold leading-tight">{opt.label}</div>
                              <div className="text-[10px] opacity-75 leading-tight">{opt.network}</div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <label className="block text-[12px] font-medium text-[var(--text-secondary)] mb-1.5">
                      Custom Amount (USD)
                    </label>
                    <div className="relative">
                      <span className="absolute left-3.5 top-1/2 -translate-y-1/2 font-mono-num font-bold text-[var(--gold-primary)]">
                        $
                      </span>
                      <input
                        type="number"
                        min={minAmount}
                        max={maxAmount}
                        step="any"
                        placeholder="15.00"
                        value={amountInput}
                        onChange={(e) => setAmountInput(e.target.value)}
                        className="w-full h-11 pl-8 pr-3 rounded-xl bg-[var(--bg-input)] border border-[var(--border-main)] font-mono-num text-[15px] font-bold text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--gold-primary)]"
                      />
                    </div>
                    {amountInput.trim() !== "" && (!Number.isFinite(amount) || amount < minAmount || amount > maxAmount) && (
                      <p className="mt-1 text-[11px] font-medium text-[var(--danger)]">
                        Enter an amount between ${minAmount} and ${maxAmount.toLocaleString()} USD.
                      </p>
                    )}
                    <p className="mt-1 text-[11px] text-[var(--text-muted)]">
                      Powered by NOWPayments. Note: some networks (e.g. USDT TRC20) enforce a ~$11 USD dynamic minimum.
                    </p>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[12px] font-medium text-[var(--text-secondary)] mb-1.5">
                      Custom Amount (USD)
                    </label>
                    <div className="relative">
                      <span className="absolute left-3.5 top-1/2 -translate-y-1/2 font-mono-num font-bold text-[var(--gold-primary)]">
                        $
                      </span>
                      <input
                        type="number"
                        min={minAmount}
                        max={maxAmount}
                        step="any"
                        placeholder="2.00"
                        value={amountInput}
                        onChange={(e) => setAmountInput(e.target.value)}
                        className="w-full h-11 pl-8 pr-3 rounded-xl bg-[var(--bg-input)] border border-[var(--border-main)] font-mono-num text-[15px] font-bold text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--gold-primary)]"
                      />
                    </div>
                    {amountInput.trim() !== "" && (!Number.isFinite(amount) || amount < minAmount || amount > maxAmount) && (
                      <p className="mt-1 text-[11px] font-medium text-[var(--danger)]">
                        Enter an amount between ${minAmount} and ${maxAmount.toLocaleString()} USD.
                      </p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="deposit-reference-input"
                      className="block text-[12px] font-medium text-[var(--text-secondary)] mb-1.5"
                    >
                      M-Pesa Phone Number <span className="text-[var(--danger)]">*</span>
                    </label>
                    <input
                      id="deposit-reference-input"
                      type="tel"
                      required
                      value={referenceNote}
                      onChange={(e) => {
                        setReferenceNote(e.target.value);
                        if (phoneError) setPhoneError(null);
                      }}
                      placeholder="0712 345 678 or +254712345678"
                      className={`w-full h-11 px-3.5 rounded-xl bg-[var(--bg-input)] border text-[13px] font-mono-num text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none ${
                        phoneError
                          ? "border-[var(--danger)] focus:border-[var(--danger)]"
                          : "border-[var(--border-main)] focus:border-[var(--gold-primary)]"
                      }`}
                    />
                    {!phoneError && (
                      <p className="mt-1 text-[11px] text-[var(--text-muted)]">
                        Required to send the M-Pesa STK push prompt to your phone.
                      </p>
                    )}
                    {phoneError && (
                      <p className="mt-1 text-[11px] font-medium text-[var(--danger)]">
                        {phoneError}
                      </p>
                    )}
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={
                  isSubmitting ||
                  (!isCrypto && receipt?.status === "pending") ||
                  !Number.isFinite(amount) ||
                  amount < minAmount ||
                  amount > maxAmount
                }
                aria-busy={isSubmitting}
                className="w-full h-11 rounded-xl bg-[var(--gold-primary)] hover:bg-[var(--gold-hover)] active:bg-[var(--gold-pressed)] disabled:opacity-40 text-[#111318] text-[14px] font-bold transition-colors"
              >
                {isCrypto
                  ? isSubmitting
                    ? "Generating Deposit Address..."
                    : `Pay $${Number.isFinite(amount) ? amount.toFixed(2) : "0.00"} with ${selectedCryptoMeta.label} (${selectedCryptoMeta.network})`
                  : isSubmitting
                    ? "Sending M-Pesa Prompt..."
                    : receipt?.status === "pending"
                      ? "Deposit Pending"
                      : `Send M-Pesa Prompt - $${Number.isFinite(amount) ? amount.toFixed(2) : "0.00"} USD`}
              </button>
            </form>
          </div>

          {/* Right Summary & Receipt */}
          <div className="space-y-4">
            {cryptoReceipt && (isCrypto || cryptoReceipt.status === "pending") && (
              <div
                className={`p-4 rounded-xl border space-y-3 ${
                  cryptoReceipt.status === "completed"
                    ? "bg-[var(--success-bg)] border-[var(--success-border)]"
                    : cryptoReceipt.status === "pending"
                      ? "bg-[var(--gold-tint)] border-[var(--gold-border)]"
                      : "bg-[var(--danger-bg)] border-[var(--danger-border)]"
                }`}
              >
                <div
                  className={`flex items-center gap-2 font-semibold text-[13px] ${
                    cryptoReceipt.status === "completed"
                      ? "text-[var(--success)]"
                      : cryptoReceipt.status === "pending"
                        ? "text-[var(--gold-primary)]"
                        : "text-[var(--danger)]"
                  }`}
                >
                  {cryptoReceipt.status === "completed" ? (
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                  ) : cryptoReceipt.status === "pending" ? (
                    <Clock className="w-4 h-4 shrink-0" />
                  ) : (
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                  )}
                  <span className="capitalize">
                    {cryptoReceipt.status === "completed"
                      ? "Crypto deposit confirmed"
                      : cryptoReceipt.status === "expired"
                        ? "Deposit invoice expired"
                        : cryptoReceipt.status === "failed"
                          ? "Crypto deposit failed"
                          : `Awaiting payment (${cryptoReceipt.paymentStatus})`}
                  </span>
                </div>

                <div className="font-mono-num text-[20px] font-bold text-[var(--text-primary)]">
                  ${cryptoReceipt.amountUsd.toFixed(2)} USD
                </div>

                {cryptoReceipt.status === "pending" && (
                  <>
                    <div className="flex justify-center py-2 bg-white rounded-lg">
                      <img
                        src={`https://api.qrserver.com/v1/create-qr-code/?size=160x160&data=${encodeURIComponent(cryptoReceipt.payAddress)}`}
                        alt="Crypto deposit QR code"
                        className="w-40 h-40"
                      />
                    </div>

                    <div className="space-y-2 text-[12px]">
                      <div className="p-2.5 rounded-lg bg-[var(--bg-card)] border border-[var(--border-main)]">
                        <div className="text-[10px] text-[var(--text-muted)] uppercase">Send Exact Amount</div>
                        <div className="flex items-center justify-between gap-2 mt-0.5">
                          <span className="font-mono-num font-bold text-[var(--text-primary)] break-all">
                            {cryptoReceipt.payAmount} {cryptoReceiptMeta ? `${cryptoReceiptMeta.label} (${cryptoReceiptMeta.network})` : cryptoReceipt.payCurrency.toUpperCase()}
                          </span>
                          <button
                            type="button"
                            onClick={() => void copyText(String(cryptoReceipt.payAmount), "amount")}
                            className="p-1 rounded hover:bg-[var(--bg-elevated)] text-[var(--gold-primary)] shrink-0"
                            aria-label="Copy amount"
                          >
                            {copiedField === "amount" ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                          </button>
                        </div>
                      </div>

                      <div className="p-2.5 rounded-lg bg-[var(--bg-card)] border border-[var(--border-main)]">
                        <div className="text-[10px] text-[var(--text-muted)] uppercase">Deposit Address</div>
                        <div className="flex items-center justify-between gap-2 mt-0.5">
                          <span className="font-mono-num text-[11px] font-semibold text-[var(--text-primary)] break-all">
                            {cryptoReceipt.payAddress}
                          </span>
                          <button
                            type="button"
                            onClick={() => void copyText(cryptoReceipt.payAddress, "address")}
                            className="p-1 rounded hover:bg-[var(--bg-elevated)] text-[var(--gold-primary)] shrink-0"
                            aria-label="Copy address"
                          >
                            {copiedField === "address" ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                          </button>
                        </div>
                      </div>
                    </div>

                    <p className="text-[11px] text-[var(--text-secondary)]">
                      Only send <b>{cryptoReceiptMeta ? `${cryptoReceiptMeta.label} on ${cryptoReceiptMeta.network}` : cryptoReceipt.payCurrency.toUpperCase()}</b>. Your wallet updates automatically after network confirmation.
                    </p>
                  </>
                )}

                {cryptoReceipt.receiptNumber && (
                  <div className="text-[11px] text-[var(--text-secondary)]">Ref: {cryptoReceipt.receiptNumber}</div>
                )}
                {cryptoReceipt.failureReason && (
                  <div className="text-[11px] text-[var(--text-secondary)]">
                    {formatCryptoFailureReason(cryptoReceipt.failureReason)}
                  </div>
                )}
                {cryptoReceipt.status === "completed" && (
                  <div className="text-[11px] text-[var(--text-secondary)]">Your USD wallet has been credited.</div>
                )}
              </div>
            )}

            {receipt && (!isCrypto || receipt.status === "pending") && (
              <div className={`p-4 rounded-xl border space-y-2 ${receipt.status === "completed" ? "bg-[var(--success-bg)] border-[var(--success-border)]" : receipt.status === "pending" ? "bg-[var(--gold-tint)] border-[var(--gold-border)]" : "bg-[var(--danger-bg)] border-[var(--danger-border)]"}`}>
                <div className={`flex items-center gap-2 font-semibold text-[14px] ${receipt.status === "completed" ? "text-[var(--success)]" : receipt.status === "pending" ? "text-[var(--gold-primary)]" : "text-[var(--danger)]"}`}>
                  <CheckCircle2 className="w-4 h-4" />
                  <span>
                    {receipt.status === "pending"
                      ? "STK Push sent. Please check your phone and enter your M-Pesa PIN to complete the payment."
                      : receipt.status === "completed"
                        ? "Payment confirmed"
                        : receipt.status === "cancelled"
                          ? "Payment cancelled"
                          : receipt.status === "expired"
                            ? "Payment timed out"
                            : "Payment was not completed"}
                  </span>
                </div>
                <div className="font-mono-num text-[22px] font-bold text-[var(--text-primary)]">
                  ${receipt.amountUsd.toFixed(2)} USD
                </div>
                <div className="text-[12px] text-[var(--text-secondary)]">
                  Pay KES {receipt.amountKes.toLocaleString()} | {receipt.time}
                  {receipt.receiptNumber && <div className="mt-1">M-Pesa receipt: {receipt.receiptNumber}</div>}
                  {receipt.failureReason && <div className="mt-1">{receipt.failureReason}</div>}
                  {receipt.status === "completed" && <div className="mt-1">Your USD wallet has been credited.</div>}
                </div>
              </div>
            )}

            <div className="p-4 rounded-xl bg-[var(--bg-card)] border border-[var(--border-main)] space-y-3">
              <h3 className="text-[14px] font-semibold text-[var(--text-primary)]">
                Wallet Summary
              </h3>
              <div className="space-y-2 text-[13px]">
                <div className="flex justify-between">
                  <span className="text-[var(--text-secondary)]">Real Balance</span>
                  <span className="font-mono-num font-bold text-[var(--text-primary)]">
                    ${realBalance.toFixed(2)}
                  </span>
                </div>
                <div className="pt-2 border-t border-[var(--border-subtle)] flex justify-between">
                  <span className="text-[var(--text-secondary)]">Platform Fee</span>
                  <span className="font-mono-num font-semibold text-[var(--success)]">
                    $0.00 (0%)
                  </span>
                </div>
              </div>
            </div>

            <div className="p-4 rounded-xl bg-[var(--bg-card)] border border-[var(--border-main)] space-y-3">
              <h3 className="text-[14px] font-semibold text-[var(--text-primary)]">
                Recent Deposits
              </h3>
              {recentDeposits.length === 0 ? (
                <p className="text-[12px] text-[var(--text-muted)]">
                  No recent deposits recorded in this session.
                </p>
              ) : (
                <div className="space-y-2">
                  {recentDeposits.map((tx) => (
                    <div
                      key={tx.id}
                      className="flex items-center justify-between text-[12px] py-1.5 border-b border-[var(--border-subtle)] last:border-none"
                    >
                      <div>
                        <div className="font-medium text-[var(--text-primary)]">
                          {formatDepositLabel(tx.method ?? tx.description)}
                        </div>
                        <div className="text-[11px] text-[var(--text-muted)]">
                          {new Date(tx.timestamp).toLocaleTimeString()}
                        </div>
                      </div>
                      <span className="font-mono-num font-semibold text-[var(--success)]">
                        +${tx.amount.toFixed(2)}
                      </span>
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

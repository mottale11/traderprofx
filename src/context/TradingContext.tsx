import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import {
  AccountType,
  AppNotification,
  AppPage,
  ChartDrawing,
  ChartIndicators,
  ChartStyle,
  ChatMessage,
  ContractCategory,
  ContractDirection,
  DigitStat,
  Instrument,
  LanguageCode,
  PlatformMode,
  Position,
  ResponsibleLimits,
  StakeBasis,
  ThemeMode,
  TickPoint,
  TimeframeOption,
  ToastItem,
  TradingMode,
  TransactionRecord,
  UserProfile,
} from "../types/trading";
import { INSTRUMENTS, marketFeed } from "../services/marketEngine";
import { soundEngine } from "../utils/sound";
import { TRANSLATIONS } from "../utils/i18n";
import { isSupabaseConfigured, supabase } from "../services/supabase/client";

interface ContractQuote {
  stake: number;
  payout: number;
  returnPct: number;
  winProbPct: number;
  valid: boolean;
  reason?: string;
}

interface DepositInitiationResult {
  ok: boolean;
  depositId?: string;
  checkoutRequestId?: string;
  amountKes?: number;
}

interface DepositStatusResult {
  depositId: string;
  status: "pending" | "completed" | "failed" | "expired" | "cancelled";
  amountUsd: number;
  amountKes: number | null;
  receiptNumber: string | null;
  failureReason: string | null;
}

export interface CryptoDepositResult {
  ok: boolean;
  depositId?: string;
  paymentId?: string;
  payAddress?: string;
  payAmount?: number;
  payCurrency?: string;
  amountUsd?: number;
  expiresAt?: string | null;
  paymentStatus?: string;
  status?: "pending" | "completed" | "failed" | "expired" | "cancelled";
  receiptNumber?: string | null;
  failureReason?: string | null;
}

interface TradingContextValue {
  // Navigation & UI
  activePage: AppPage;
  setActivePage: (page: AppPage) => void;
  mobileTab: "trade" | "ai" | "positions";
  setMobileTab: (tab: "trade" | "ai" | "positions") => void;
  drawerOpen: boolean;
  setDrawerOpen: (open: boolean) => void;
  chatOpen: boolean;
  setChatOpen: (open: boolean) => void;
  theme: ThemeMode;
  toggleTheme: () => void;
  setTheme: (theme: ThemeMode) => void;
  soundEnabled: boolean;
  toggleSound: () => void;
  language: LanguageCode;
  setLanguage: (lang: LanguageCode) => void;
  t: (typeof TRANSLATIONS)["EN"];
  isAuthenticated: boolean;
  logout: () => void;
  loginDemo: () => void;

  // Account & Platform
  accountType: AccountType;
  setAccountType: (type: AccountType) => void;
  platformMode: PlatformMode;
  setPlatformMode: (mode: PlatformMode) => void;
  demoBalance: number;
  realBalance: number;
  currentBalance: number;
  resetDemoBalance: () => void;
  depositFunds: (amount: number, method: string, account: AccountType, phoneNumber: string, idempotencyKey: string) => Promise<DepositInitiationResult>;
  checkDepositStatus: (depositId?: string) => Promise<DepositStatusResult | null>;
  initiateCryptoDeposit: (amount: number, payCurrency: string, idempotencyKey: string) => Promise<CryptoDepositResult>;
  checkCryptoDepositStatus: (depositId?: string) => Promise<CryptoDepositResult | null>;
  withdrawFunds: (amount: number, method: string, destination: string) => Promise<{ ok: boolean; error?: string }>;

  // Market & Chart
  instruments: Instrument[];
  selectedInstrument: Instrument;
  selectInstrument: (symbol: string) => void;
  ticks: TickPoint[];
  allTicksMap: Record<string, TickPoint[]>;
  latestTick: TickPoint | null;
  priceDelta: number;
  priceDeltaPct: number;
  digitStats: DigitStat[];
  chartStyle: ChartStyle;
  setChartStyle: (style: ChartStyle) => void;
  timeframe: TimeframeOption;
  setTimeframe: (tf: TimeframeOption) => void;
  indicators: ChartIndicators;
  toggleIndicator: (key: keyof ChartIndicators) => void;
  drawings: ChartDrawing[];
  addDrawing: (drawing: ChartDrawing) => void;
  clearDrawings: () => void;

  // Trading Execution Controls
  tradingMode: TradingMode;
  setTradingMode: (mode: TradingMode) => void;
  contractCategory: ContractCategory;
  setContractCategory: (cat: ContractCategory) => void;
  stakeBasis: StakeBasis;
  setStakeBasis: (basis: StakeBasis) => void;
  stakeAmount: number;
  setStakeAmount: (val: number) => void;
  barrierDigit: number;
  setBarrierDigit: (digit: number) => void;
  ticksDuration: number;
  setTicksDuration: (ticks: number) => void;
  targetProfit: number;
  setTargetProfit: (val: number) => void;
  stopLoss: number;
  setStopLoss: (val: number) => void;
  multiplier: number;
  setMultiplier: (val: number) => void;
  autoBotRunning: boolean;
  autoDirection: ContractDirection;
  setAutoDirection: (dir: ContractDirection) => void;
  startAutoBot: (dir: ContractDirection) => void;
  stopAutoBot: () => void;
  getQuoteForDirection: (dir: ContractDirection) => ContractQuote;
  placeTrade: (dir: ContractDirection, overrideStake?: number, isAuto?: boolean) => Promise<boolean>;

  // Positions & Session
  positions: Position[];
  openPositions: Position[];
  closedPositions: Position[];
  transactions: TransactionRecord[];
  sessionStats: {
    totalTrades: number;
    wins: number;
    losses: number;
    netPL: number;
  };
  resetSession: () => void;

  // Profile, Limits, Notifications, Chat, Toasts
  user: UserProfile;
  updateUser: (patch: Partial<UserProfile>) => void;
  limits: ResponsibleLimits;
  updateLimits: (patch: Partial<ResponsibleLimits>) => void;
  notifications: AppNotification[];
  unreadCount: number;
  markAllNotificationsRead: () => void;
  toasts: ToastItem[];
  pushToast: (toast: Omit<ToastItem, "id">) => void;
  dismissToast: (id: string) => void;
  chatMessages: ChatMessage[];
  sendChatMessage: (text: string) => void;
}

const TradingContext = createContext<TradingContextValue | null>(null);

let uniqueSeq = 0;
function createUniqueId(prefix: string): string {
  uniqueSeq += 1;
  return `${prefix}-${Date.now().toString().slice(-6)}-${uniqueSeq}`;
}

function loadSaved<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export const TradingProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [activePage, setActivePage] = useState<AppPage>("landing");
  const [mobileTab, setMobileTab] = useState<"trade" | "ai" | "positions">("trade");
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);

  const [theme, setThemeState] = useState<ThemeMode>(() =>
    loadSaved<ThemeMode>("paloption_theme", "dark")
  );
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() =>
    loadSaved<boolean>("paloption_sound", true)
  );
  const [language, setLanguage] = useState<LanguageCode>(() =>
    loadSaved<LanguageCode>("paloption_lang", "EN")
  );
  const [isAuthenticated, setIsAuthenticated] = useState(false);

  const [accountType, setAccountType] = useState<AccountType>(() =>
    loadSaved<AccountType>("paloption_account_type", "demo")
  );
  const [platformMode, setPlatformMode] = useState<PlatformMode>("Traderprofx Trader");
  const [demoBalance, setDemoBalance] = useState<number>(() => {
    const savedBalance = loadSaved<number>("paloption_demo_balance", 10000);
    return Number.isFinite(savedBalance) && savedBalance > 0 ? savedBalance : 10000;
  });
  const [realBalance, setRealBalance] = useState<number>(0);

  const [selectedSymbol, setSelectedSymbol] = useState("1HZ10V");
  const [allTicksMap, setAllTicksMap] = useState<Record<string, TickPoint[]>>(() => {
    const map: Record<string, TickPoint[]> = {};
    for (const inst of INSTRUMENTS) {
      map[inst.symbol] = marketFeed.getHistory(inst.symbol);
    }
    return map;
  });

  const [chartStyle, setChartStyle] = useState<ChartStyle>("area");
  const [timeframe, setTimeframe] = useState<TimeframeOption>("1T");
  const [indicators, setIndicators] = useState<ChartIndicators>({
    sma14: false,
    ema9: false,
    bollinger: false,
  });
  const [drawings, setDrawings] = useState<ChartDrawing[]>([]);

  const [tradingMode, setTradingMode] = useState<TradingMode>("AUTO");
  const [contractCategory, setContractCategory] = useState<ContractCategory>("even_odd");
  const [stakeBasis, setStakeBasis] = useState<StakeBasis>("stake");
  const [stakeAmount, setStakeAmount] = useState<number>(10);
  const [barrierDigit, setBarrierDigit] = useState<number>(5);
  const [ticksDuration, setTicksDuration] = useState<number>(1);
  const [targetProfit, setTargetProfit] = useState<number>(200);
  const [stopLoss, setStopLoss] = useState<number>(999);
  const [multiplier, setMultiplier] = useState<number>(2);

  const [autoBotRunning, setAutoBotRunning] = useState(false);
  const [autoDirection, setAutoDirection] = useState<ContractDirection>("EVEN");
  const autoBaseStakeRef = useRef<number>(10);
  const autoCurrentStakeRef = useRef<number>(10);
  const autoSessionPLRef = useRef<number>(0);

  const [positions, setPositions] = useState<Position[]>([]);
  const positionsRef = useRef<Position[]>(positions);
  positionsRef.current = positions;

  const demoBalanceRef = useRef<number>(demoBalance);
  demoBalanceRef.current = demoBalance;
  const realBalanceRef = useRef<number>(realBalance);
  realBalanceRef.current = realBalance;

  const [transactions, setTransactions] = useState<TransactionRecord[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const [user, setUser] = useState<UserProfile>(() =>
    loadSaved<UserProfile>("paloption_user", {
      name: "Trader",
      email: "",
      maskedEmail: "",
      country: "",
      currency: "USD",
      phone: "",
      twoFactorEnabled: false,
      kycStatus: "Unverified",
      referralCode: "",
    })
  );

  const [limits, setLimits] = useState<ResponsibleLimits>(() =>
    loadSaved<ResponsibleLimits>("paloption_limits", {
      dailyStakeLimit: 5000,
      dailyLossLimit: 1000,
      sessionTimeLimitMins: 120,
      selfExclusionUntil: null,
      enabled: false,
    })
  );

  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([
    {
      id: "support-greeting",
      sender: "support",
      author: "Traderprofx Desk",
      text: "Hello! Please send your message and a support specialist will join this conversation.",
      timestamp: Date.now(),
    },
  ]);
  const supportChatThreadId = useRef<string | null>(null);

  const loadSupportChat = useCallback(async (isActive: () => boolean = () => true) => {
    const client = supabase;
    if (!isSupabaseConfigured || !client) return;

    const sessionResult = await client.auth.getSession();
    const userId = sessionResult.data.session?.user.id;
    if (!isActive() || !userId) return;

    const threadsResult = await client
      .from("support_threads")
      .select("id")
      .eq("user_id", userId)
      .eq("type", "chat")
      .order("updated_at", { ascending: false })
      .limit(1);

    const threadId = threadsResult.data?.[0]?.id as string | undefined;
    if (!threadId) {
      supportChatThreadId.current = null;
      return;
    }

    supportChatThreadId.current = threadId;
    const messagesResult = await client
      .from("support_messages")
      .select("id,sender_role,message,created_at")
      .eq("thread_id", threadId)
      .order("created_at", { ascending: true });

    if (!isActive()) return;

    setChatMessages([
      {
        id: "support-greeting",
        sender: "support",
        author: "Traderprofx Desk",
        text: "Hello! Please send your message and a support specialist will join this conversation.",
        timestamp: Date.now(),
      },
      ...(messagesResult.data ?? []).map((message) => ({
        id: message.id,
        sender: message.sender_role === "support" ? "support" as const : "user" as const,
        author: message.sender_role === "support" ? "Traderprofx Desk" : user.name,
        text: message.message,
        timestamp: new Date(message.created_at).getTime(),
      })),
    ]);
  }, [user.name]);

  const syncAccountData = useCallback(async (isActive: () => boolean = () => true) => {
    const client = supabase;
    if (!isSupabaseConfigured || !client) return;

    const sessionResult = await client.auth.getSession();
    const userId = sessionResult.data.session?.user.id;
    if (!isActive()) return;

    setIsAuthenticated(Boolean(userId));
    if (!userId) return;

    const [profileResult, walletResult, tradesResult, ledgerResult, notificationsResult] =
      await Promise.all([
        client.from("profiles").select("*").eq("id", userId).maybeSingle(),
        client.from("wallets").select("*").eq("user_id", userId).maybeSingle(),
        client
          .from("trades")
          .select("*")
          .eq("user_id", userId)
          .order("created_at", { ascending: false })
          .limit(200),
        client
          .from("wallet_transactions")
          .select("*")
          .eq("user_id", userId)
          .order("created_at", { ascending: false })
          .limit(200),
        client
          .from("notifications")
          .select("*")
          .eq("user_id", userId)
          .order("created_at", { ascending: false })
          .limit(100),
      ]);

    if (!isActive()) return;

    if (profileResult.data) {
      const profile = profileResult.data;
      const name = profile.full_name?.trim() || "Trader";
      const email = profile.email || sessionResult.data.session?.user.email || "";
      setUser((prev) => ({
        ...prev,
        name,
        email,
        maskedEmail: email.includes("@")
          ? `${email.slice(0, 2)}***@${email.split("@")[1]}`
          : "",
        country: prev.country,
        currency: walletResult.data?.currency || prev.currency,
        phone: profile.phone_number || "",
        kycStatus:
          profile.verification_status === "verified"
            ? "Verified"
            : profile.verification_status === "pending"
              ? "Pending Review"
              : "Unverified",
      }));
    }

    if (walletResult.data) {
      const balance = Number(walletResult.data.available_balance ?? 0);
      setRealBalance(Number.isFinite(balance) ? balance : 0);
    } else {
      setRealBalance(0);
    }

    const tradeRows = tradesResult.data ?? [];
    setPositions(
      tradeRows.map((row) => ({
        id: row.id,
        instrumentSymbol: row.symbol,
        instrumentName: row.symbol,
        category: row.trade_type === "higher_lower"
          ? "over_under"
          : "even_odd",
        direction: row.direction === "rise"
          ? "EVEN"
          : row.direction === "fall"
            ? "ODD"
            : row.direction === "higher"
              ? "OVER"
              : "UNDER",
        barrierDigit: row.barrier == null ? undefined : Number(row.barrier),
        accountType: "real",
        stake: Number(row.stake),
        payout: Number(row.expected_return),
        returnPct: Number(row.payout_percentage),
        entryPrice: String(row.entry_price),
        entryDigit: Number(String(row.entry_price).at(-1) ?? 0),
        entryTime: new Date(row.entry_timestamp).getTime(),
        ticksDuration: Math.max(
          1,
          Math.round(
            (new Date(row.expiry_timestamp).getTime() -
              new Date(row.entry_timestamp).getTime()) /
              1000,
          ),
        ),
        ticksRemaining: row.status === "open" || row.status === "pending"
          ? Math.max(
              0,
              Math.ceil(
                (new Date(row.expiry_timestamp).getTime() - Date.now()) / 1000,
              ),
            )
          : 0,
        exitPrice: row.settlement_price == null ? undefined : String(row.settlement_price),
        exitTime: row.settlement_timestamp
          ? new Date(row.settlement_timestamp).getTime()
          : undefined,
        status: row.status === "won"
          ? "won"
          : row.status === "lost"
            ? "lost"
            : "open",
        profitLoss: Number(row.profit_loss ?? 0),
      })),
    );

    const ledgerRows = ledgerResult.data ?? [];
    setTransactions(
      ledgerRows.map((row) => {
        const amount = Number(row.amount);
        const type =
          row.transaction_type === "deposit"
            ? "deposit"
            : row.transaction_type === "withdrawal_reservation" ||
                row.transaction_type === "withdrawal_reversal"
              ? "withdrawal"
              : row.transaction_type === "trade_reservation"
                ? "trade_stake"
                : "trade_payout";
        return {
          id: row.id,
          type,
          accountType: "real",
          amount,
          balanceAfter: Number(row.new_balance),
          method: row.description || undefined,
          reference: row.reference,
          status: row.status === "completed"
            ? "completed"
            : row.status === "failed"
              ? "failed"
              : "pending",
          timestamp: new Date(row.created_at).getTime(),
          description: row.description || row.transaction_type,
        };
      }),
    );

    const notificationRows = notificationsResult.data ?? [];
    setNotifications(
      notificationRows.map((row) => ({
        id: row.id,
        title: row.title,
        message: row.message,
        type: row.notification_type === "trade"
          ? "info"
          : row.notification_type === "deposit"
            ? "success"
            : "warning",
        timestamp: new Date(row.created_at).getTime(),
        read: row.is_read,
      })),
    );
  }, []);

  useEffect(() => {
    const client = supabase;
    if (!isSupabaseConfigured || !client) return;

    let active = true;
    const isActive = () => active;

    void syncAccountData(isActive);
    void loadSupportChat(isActive);

    const authSubscription = client.auth.onAuthStateChange((_event, session) => {
      setIsAuthenticated(Boolean(session));
      if (!session) {
        setRealBalance(0);
        setPositions([]);
        setTransactions([]);
        setNotifications([]);
        supportChatThreadId.current = null;
        setChatMessages([
          {
            id: "support-greeting",
            sender: "support",
            author: "Traderprofx Desk",
            text: "Hello! Please send your message and a support specialist will join this conversation.",
            timestamp: Date.now(),
          },
        ]);
      } else {
        void syncAccountData(isActive);
        void loadSupportChat(isActive);
      }
    });

    const dataChannel = client
      .channel("traderprofx-account-data")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "wallets" },
        () => void syncAccountData(isActive),
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "trades" },
        () => void syncAccountData(isActive),
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "wallet_transactions" },
        () => void syncAccountData(isActive),
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "notifications" },
        () => void syncAccountData(isActive),
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "support_threads" },
        () => void loadSupportChat(isActive),
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "support_messages" },
        () => void loadSupportChat(isActive),
      )
      .subscribe();

    return () => {
      active = false;
      authSubscription.data.subscription.unsubscribe();
      client.removeChannel(dataChannel);
    };
  }, [syncAccountData, loadSupportChat]);

  // Persist core user settings
  useEffect(() => {
    const root = document.documentElement;
    if (theme === "dark") {
      root.classList.add("dark");
    } else {
      root.classList.remove("dark");
    }
    try {
      window.localStorage.setItem("paloption_theme", JSON.stringify(theme));
    } catch {
      // ignore
    }
  }, [theme]);

  useEffect(() => {
    try {
      window.localStorage.setItem("paloption_sound", JSON.stringify(soundEnabled));
      window.localStorage.setItem("paloption_lang", JSON.stringify(language));
      window.localStorage.setItem("paloption_account_type", JSON.stringify(accountType));
      window.localStorage.setItem("paloption_demo_balance", JSON.stringify(demoBalance));
      window.localStorage.setItem("paloption_real_balance", JSON.stringify(realBalance));
      window.localStorage.setItem("paloption_positions", JSON.stringify(positions.slice(0, 120)));
      window.localStorage.setItem("paloption_transactions", JSON.stringify(transactions.slice(0, 120)));
      window.localStorage.setItem("paloption_user", JSON.stringify(user));
      window.localStorage.setItem("paloption_limits", JSON.stringify(limits));
    } catch {
      // ignore storage quota errors
    }
  }, [soundEnabled, language, accountType, demoBalance, realBalance, positions, transactions, user, limits]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const pushToast = useCallback((toast: Omit<ToastItem, "id">) => {
    const id = createUniqueId("TST");
    setToasts((prev) => [...prev.slice(-3), { ...toast, id }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3800);
  }, []);

  const selectedInstrument = useMemo(
    () => INSTRUMENTS.find((i) => i.symbol === selectedSymbol) ?? INSTRUMENTS[0],
    [selectedSymbol]
  );

  const selectInstrument = useCallback((symbol: string) => {
    setSelectedSymbol(symbol);
    marketFeed.setActiveSymbol(symbol);
    setDrawings([]);
  }, []);

  // Contract quote calculator
  const getQuoteForDirection = useCallback(
    (dir: ContractDirection): ContractQuote => {
      const cleanInput = Number.isFinite(stakeAmount) ? Math.max(0, stakeAmount) : 0;
      let multiplierFactor = 1.9522;
      let winProbPct = 50;
      let valid = true;
      let reason: string | undefined;

      if (dir === "EVEN" || dir === "ODD") {
        multiplierFactor = 1.9522;
        winProbPct = 50;
      } else if (dir === "MATCH") {
        multiplierFactor = 9.9;
        winProbPct = 10;
      } else if (dir === "DIFFER") {
        multiplierFactor = 1.109;
        winProbPct = 90;
      } else if (dir === "OVER") {
        if (barrierDigit >= 9) {
          valid = false;
          reason = "Over 9 has 0% probability";
          multiplierFactor = 0;
          winProbPct = 0;
        } else {
          const p = (9 - barrierDigit) / 10;
          winProbPct = p * 100;
          multiplierFactor = Number((0.952 / p).toFixed(4));
        }
      } else if (dir === "UNDER") {
        if (barrierDigit <= 0) {
          valid = false;
          reason = "Under 0 has 0% probability";
          multiplierFactor = 0;
          winProbPct = 0;
        } else {
          const p = barrierDigit / 10;
          winProbPct = p * 100;
          multiplierFactor = Number((0.952 / p).toFixed(4));
        }
      }

      const stake =
        stakeBasis === "stake"
          ? cleanInput
          : multiplierFactor > 0
          ? Number((cleanInput / multiplierFactor).toFixed(2))
          : 0;
      const payout =
        stakeBasis === "stake"
          ? Number((stake * multiplierFactor).toFixed(2))
          : cleanInput;

      if (stake < 0.35) {
        valid = false;
        reason = "Minimum stake is $0.35";
      } else if (stake > 5000) {
        valid = false;
        reason = "Maximum stake is $5,000.00";
      }

      const returnPct = Number(((multiplierFactor - 1) * 100).toFixed(2));
      return { stake, payout, returnPct, winProbPct, valid, reason };
    },
    [stakeAmount, stakeBasis, barrierDigit]
  );

  const settleTick = useCallback(
    (symbol: string, tick: TickPoint) => {
      const prev = positionsRef.current;
      let changed = false;
      const settledBatch: Position[] = [];

      const nextPositions = prev.map((pos) => {
        if (pos.status !== "open" || pos.instrumentSymbol !== symbol) return pos;
        if (pos.accountType === "real" && isSupabaseConfigured && supabase) return pos;
        changed = true;
        const remaining = pos.ticksRemaining - 1;
        if (remaining > 0) {
          return { ...pos, ticksRemaining: remaining };
        }

        const d = tick.lastDigit;
        let won = false;
        if (pos.direction === "EVEN") won = d % 2 === 0;
        else if (pos.direction === "ODD") won = d % 2 !== 0;
        else if (pos.direction === "MATCH") won = d === (pos.barrierDigit ?? 0);
        else if (pos.direction === "DIFFER") won = d !== (pos.barrierDigit ?? 0);
        else if (pos.direction === "OVER") won = d > (pos.barrierDigit ?? 4);
        else if (pos.direction === "UNDER") won = d < (pos.barrierDigit ?? 5);

        const profitLoss = won
          ? Number((pos.payout - pos.stake).toFixed(2))
          : -pos.stake;

        const closedPos: Position = {
          ...pos,
          ticksRemaining: 0,
          exitPrice: tick.formatted,
          exitDigit: d,
          exitTime: tick.epoch,
          status: won ? "won" : "lost",
          profitLoss,
        };
        settledBatch.push(closedPos);
        return closedPos;
      });

      if (!changed) return;

      positionsRef.current = nextPositions;
      setPositions(nextPositions);

      if (settledBatch.length === 0) return;

      let demoPayoutTotal = 0;
      let realPayoutTotal = 0;
      const newTxRecords: TransactionRecord[] = [];

      for (const settled of settledBatch) {
        const isWin = settled.status === "won";
        if (isWin) {
          soundEngine.playWin(soundEnabled);
          if (settled.accountType === "demo") {
            demoPayoutTotal += settled.payout;
          } else {
            realPayoutTotal += settled.payout;
          }
        } else {
          soundEngine.playLoss(soundEnabled);
        }

        newTxRecords.unshift({
          id: createUniqueId("TX"),
          type: isWin ? "trade_payout" : "trade_stake",
          accountType: settled.accountType,
          amount: isWin ? settled.payout : -settled.stake,
          balanceAfter: 0,
          reference: settled.id,
          status: "completed",
          timestamp: Date.now(),
          description: `${settled.direction} ${isWin ? "Won" : "Lost"} · ${settled.instrumentName}`,
        });

        if (!settled.isAuto) {
          pushToast({
            title: isWin
              ? `Won +$${settled.profitLoss.toFixed(2)}`
              : `Lost -$${settled.stake.toFixed(2)}`,
            description: `${settled.direction} · Exit digit ${settled.exitDigit} (${settled.exitPrice})`,
            variant: isWin ? "success" : "danger",
          });
        }

        if (settled.isAuto) {
          autoSessionPLRef.current = Number(
            (autoSessionPLRef.current + settled.profitLoss).toFixed(2)
          );
          if (isWin) {
            autoCurrentStakeRef.current = autoBaseStakeRef.current;
          } else {
            const nextStake = Number(
              (autoCurrentStakeRef.current * Math.max(1, multiplier)).toFixed(2)
            );
            autoCurrentStakeRef.current = Math.min(5000, nextStake);
          }

          if (autoSessionPLRef.current >= targetProfit) {
            setAutoBotRunning(false);
            pushToast({
              title: "Target Profit Reached",
              description: `Auto session stopped at +$${autoSessionPLRef.current.toFixed(2)}`,
              variant: "success",
            });
          } else if (autoSessionPLRef.current <= -Math.abs(stopLoss)) {
            setAutoBotRunning(false);
            pushToast({
              title: "Stop Loss Triggered",
              description: `Auto session stopped at -$${Math.abs(autoSessionPLRef.current).toFixed(2)}`,
              variant: "danger",
            });
          }
        }
      }

      if (demoPayoutTotal > 0) {
        const nextDemo = Number((demoBalanceRef.current + demoPayoutTotal).toFixed(2));
        demoBalanceRef.current = nextDemo;
        setDemoBalance(nextDemo);
      }
      if (realPayoutTotal > 0) {
        const nextReal = Number((realBalanceRef.current + realPayoutTotal).toFixed(2));
        realBalanceRef.current = nextReal;
        setRealBalance(nextReal);
      }
      if (newTxRecords.length > 0) {
        setTransactions((txs) => [...newTxRecords, ...txs]);
      }
    },
    [soundEnabled, pushToast, multiplier, targetProfit, stopLoss]
  );

  // Subscribe to market feed
  useEffect(() => {
    const unsub = marketFeed.subscribe((symbol, nextTicks) => {
      setAllTicksMap((prev) => ({
        ...prev,
        [symbol]: nextTicks,
      }));
      const newest = nextTicks[nextTicks.length - 1];
      if (newest) {
        settleTick(symbol, newest);
      }
    });
    return unsub;
  }, [settleTick]);

  const currentBalance = accountType === "demo" ? demoBalance : realBalance;

  const settleRealTrade = useCallback(
    async (tradeId: string, symbol: string, stake: number, dir: ContractDirection, isAuto = false) => {
      if (!supabase) return;
      const latestTicks = marketFeed.getHistory(symbol);
      const settlementQuote = latestTicks[latestTicks.length - 1]?.quote;
      const { data, error } = await supabase.functions.invoke("settle-trade", {
        body: { trade_id: tradeId, settlement_quote: settlementQuote },
      });
      if (error) return;
      const result = data?.result;
      if (!result) return;
      if (result.pending_expiry) {
        window.setTimeout(() => {
          void settleRealTrade(tradeId, symbol, stake, dir, isAuto);
        }, 1200);
        return;
      }

      await syncAccountData();
      if (result.status === "won" || result.status === "lost") {
        const won = result.status === "won";
        if (won) {
          soundEngine.playWin(soundEnabled);
        } else {
          soundEngine.playLoss(soundEnabled);
        }
        if (!isAuto) {
          const totalReturn = Number(result.total_return ?? 0);
          const profit = Number((totalReturn - stake).toFixed(2));
          pushToast({
            title: won ? `Won +$${Math.max(0, profit).toFixed(2)}` : `Lost -$${stake.toFixed(2)}`,
            description: `${dir} · Settlement ${result.settlement_price ?? ""}`,
            variant: won ? "success" : "danger",
          });
        }
      }
    },
    [pushToast, soundEnabled, syncAccountData],
  );

  const placeTrade = useCallback(
    async (
      dir: ContractDirection,
      overrideStake?: number,
      isAuto = false,
    ): Promise<boolean> => {
      if (accountType === "real" && realBalance <= 0) {
        if (isAuto) setAutoBotRunning(false);
        pushToast({
          title: "Deposit Required",
          description: "Add funds to your Real USD account before placing a real trade.",
          variant: "danger",
        });
        setActivePage("deposit");
        return false;
      }

      if (accountType === "real" && isSupabaseConfigured && supabase) {
        const effectiveStake = overrideStake ?? getQuoteForDirection(dir).stake;
        const tradeType: "rise_fall" | "higher_lower" =
          contractCategory === "even_odd"
            ? "rise_fall"
            : "higher_lower";
        const serverDirection =
          dir === "EVEN"
            ? "rise"
            : dir === "ODD"
              ? "fall"
              : dir === "OVER" || dir === "MATCH"
                ? "higher"
                : "lower";
        const idempotencyKey = createUniqueId("TRADE");
        const symbolHist = allTicksMap[selectedInstrument.symbol] ?? [];
        const entryQuote = symbolHist[symbolHist.length - 1]?.quote;
        const { data, error } = await supabase.functions.invoke("place-trade", {
          body: {
            symbol: selectedInstrument.symbol,
            trade_type: tradeType,
            direction: serverDirection,
            stake: effectiveStake,
            duration_seconds: ticksDuration,
            barrier: tradeType === "higher_lower" ? Number(barrierDigit) : null,
            entry_quote: entryQuote,
            idempotency_key: idempotencyKey,
          },
          headers: { "x-idempotency-key": idempotencyKey },
        });
        if (error) {
          let serverMessage = error.message;
          if (error.context instanceof Response) {
            try {
              const payload = await error.context.clone().json();
              if (typeof payload?.error === "string") serverMessage = payload.error;
            } catch {
              // Keep SDK fallback message.
            }
          }
          if (isAuto) setAutoBotRunning(false);
          pushToast({
            title: "Trade Rejected",
            description: serverMessage,
            variant: "danger",
          });
          return false;
        }
        const trade = data?.trade;
        soundEngine.playOrder(soundEnabled);
        pushToast({
          title: "Trade Accepted",
          description: `${selectedInstrument.shortName} · $${effectiveStake.toFixed(2)} · Entry ${trade?.entry_price ?? "server recorded"}`,
          variant: "success",
        });
        void syncAccountData();
        if (trade?.trade_id) {
          window.setTimeout(() => {
            void settleRealTrade(String(trade.trade_id), selectedInstrument.symbol, effectiveStake, dir, isAuto);
          }, ticksDuration * 1000 + 800);
        }
        return true;
      }

      if (limits.enabled && limits.selfExclusionUntil && Date.now() < limits.selfExclusionUntil) {
        pushToast({
          title: "Trading Paused (Self-Exclusion)",
          description: "Responsible Trading cool-off period is active.",
          variant: "danger",
        });
        return false;
      }

      const quote = getQuoteForDirection(dir);
      const effectiveStake = overrideStake !== undefined ? overrideStake : quote.stake;
      const ratio = quote.stake > 0 ? quote.payout / quote.stake : 1.9522;
      const effectivePayout = Number((effectiveStake * ratio).toFixed(2));

      if (!quote.valid && overrideStake === undefined) {
        pushToast({
          title: "Invalid Order",
          description: quote.reason ?? "Check stake and barrier parameters.",
          variant: "danger",
        });
        return false;
      }

      if (effectiveStake < 0.35 || effectiveStake > 5000) {
        pushToast({
          title: "Stake Out of Range",
          description: "Stake must be between $0.35 and $5,000.00",
          variant: "danger",
        });
        return false;
      }

      const bal = accountType === "demo" ? demoBalance : realBalance;
      if (effectiveStake > bal) {
        if (isAuto) setAutoBotRunning(false);
        pushToast({
          title: accountType === "demo" ? "Insufficient Demo Balance" : "Insufficient Real Balance",
          description: `Available ${accountType} balance is $${bal.toFixed(2)}.`,
          variant: "danger",
        });
        return false;
      }

      if (limits.enabled) {
        const todayStart = new Date().setHours(0, 0, 0, 0);
        const todayStaked = positions
          .filter((p) => p.entryTime >= todayStart)
          .reduce((acc, p) => acc + p.stake, 0);
        if (todayStaked + effectiveStake > limits.dailyStakeLimit) {
          if (isAuto) setAutoBotRunning(false);
          pushToast({
            title: "Daily Stake Limit Reached",
            description: `Configured limit: $${limits.dailyStakeLimit.toFixed(2)}`,
            variant: "danger",
          });
          return false;
        }
      }

      const hist = allTicksMap[selectedInstrument.symbol] ?? [];
      const currentTick = hist[hist.length - 1];
      if (!currentTick) return false;

      if (accountType === "demo") {
        const nextDemo = Number((demoBalanceRef.current - effectiveStake).toFixed(2));
        demoBalanceRef.current = nextDemo;
        setDemoBalance(nextDemo);
      } else {
        const nextReal = Number((realBalanceRef.current - effectiveStake).toFixed(2));
        realBalanceRef.current = nextReal;
        setRealBalance(nextReal);
      }

      soundEngine.playOrder(soundEnabled);

      const newPos: Position = {
        id: createUniqueId("POS"),
        instrumentSymbol: selectedInstrument.symbol,
        instrumentName: selectedInstrument.name,
        category: contractCategory,
        direction: dir,
        barrierDigit:
          contractCategory === "match_differ" || contractCategory === "over_under"
            ? barrierDigit
            : undefined,
        accountType,
        stake: effectiveStake,
        payout: effectivePayout,
        returnPct: quote.returnPct,
        entryPrice: currentTick.formatted,
        entryDigit: currentTick.lastDigit,
        entryTime: Date.now(),
        ticksDuration,
        ticksRemaining: ticksDuration,
        status: "open",
        profitLoss: 0,
        isAuto,
      };

      const nextPositions = [newPos, ...positionsRef.current];
      positionsRef.current = nextPositions;
      setPositions(nextPositions);
      return true;
    },
    [
      limits,
      getQuoteForDirection,
      accountType,
      demoBalance,
      realBalance,
      positions,
      allTicksMap,
      selectedInstrument,
      soundEnabled,
      contractCategory,
      barrierDigit,
      ticksDuration,
      pushToast,
      setActivePage,
      settleRealTrade,
      syncAccountData,
    ]
  );

  // Auto-bot loop: places next trade when no open auto positions exist
  const openCountForAuto = useMemo(
    () => positions.filter((p) => p.status === "open" && p.isAuto).length,
    [positions]
  );

  useEffect(() => {
    if (!autoBotRunning) return;
    if (openCountForAuto > 0) return;

    const timer = window.setTimeout(() => {
      void placeTrade(autoDirection, autoCurrentStakeRef.current, true).then((ok) => {
        if (!ok) setAutoBotRunning(false);
      });
    }, 650);

    return () => window.clearTimeout(timer);
  }, [autoBotRunning, openCountForAuto, autoDirection, placeTrade]);

  const startAutoBot = useCallback(
    (dir: ContractDirection) => {
      const quote = getQuoteForDirection(dir);
      if (!quote.valid) {
        pushToast({
          title: "Cannot Start Auto Trade",
          description: quote.reason ?? "Invalid contract configuration",
          variant: "danger",
        });
        return;
      }
      autoBaseStakeRef.current = quote.stake;
      autoCurrentStakeRef.current = quote.stake;
      autoSessionPLRef.current = 0;
      setAutoDirection(dir);
      setAutoBotRunning(true);
      pushToast({
        title: `Auto Strategy Started (${dir})`,
        description: `Base stake $${quote.stake.toFixed(2)} · TP $${targetProfit} · SL $${stopLoss}`,
        variant: "gold",
      });
    },
    [getQuoteForDirection, targetProfit, stopLoss, pushToast]
  );

  const stopAutoBot = useCallback(() => {
    setAutoBotRunning(false);
    pushToast({
      title: "Auto Strategy Stopped",
      description: `Session P/L: ${autoSessionPLRef.current >= 0 ? "+" : ""}$${autoSessionPLRef.current.toFixed(2)}`,
      variant: "info",
    });
  }, [pushToast]);

  const ticks = useMemo(
    () => allTicksMap[selectedSymbol] ?? [],
    [allTicksMap, selectedSymbol]
  );

  const latestTick = ticks.length > 0 ? ticks[ticks.length - 1] : null;
  const firstTick = ticks.length > 0 ? ticks[0] : null;
  const priceDelta =
    latestTick && firstTick ? latestTick.quote - firstTick.quote : 0;
  const priceDeltaPct =
    latestTick && firstTick && firstTick.quote !== 0
      ? (priceDelta / firstTick.quote) * 100
      : 0;

  const digitStats: DigitStat[] = useMemo(() => {
    const windowTicks = ticks.slice(-200);
    const counts = Array(10).fill(0);
    for (const tk of windowTicks) {
      counts[tk.lastDigit] += 1;
    }
    const total = windowTicks.length || 1;
    const pcts = counts.map((c) => Number(((c / total) * 100).toFixed(1)));
    const maxPct = Math.max(...pcts);
    const minPct = Math.min(...pcts);

    return counts.map((count, digit) => ({
      digit,
      count,
      percentage: pcts[digit],
      isHighest: pcts[digit] === maxPct,
      isLowest: pcts[digit] === minPct,
    }));
  }, [ticks]);

  const openPositions = useMemo(
    () => positions.filter((p) => p.status === "open"),
    [positions]
  );
  const closedPositions = useMemo(
    () => positions.filter((p) => p.status !== "open"),
    [positions]
  );

  const sessionStats = useMemo(() => {
    const closed = positions.filter((p) => p.status !== "open");
    const wins = closed.filter((p) => p.status === "won").length;
    const losses = closed.filter((p) => p.status === "lost").length;
    const netPL = Number(
      closed.reduce((acc, p) => acc + p.profitLoss, 0).toFixed(2)
    );
    return {
      totalTrades: closed.length,
      wins,
      losses,
      netPL,
    };
  }, [positions]);

  const resetSession = useCallback(() => {
    setPositions((prev) => prev.filter((p) => p.status === "open"));
    autoSessionPLRef.current = 0;
    pushToast({
      title: "Session History Cleared",
      description: "Closed session records have been reset.",
      variant: "info",
    });
  }, [pushToast]);

  const resetDemoBalance = useCallback(() => {
    demoBalanceRef.current = 10000;
    setDemoBalance(10000);
    setTransactions((prev) => [
      {
        id: createUniqueId("TX"),
        type: "demo_reset",
        accountType: "demo",
        amount: 10000,
        balanceAfter: 10000,
        method: "Virtual Credit",
        reference: "DEMO-RESET",
        status: "completed",
        timestamp: Date.now(),
        description: "Demo Account Balance Reset to $10,000.00",
      },
      ...prev,
    ]);
    pushToast({
      title: "Demo Balance Reset",
      description: "Your virtual balance is now $10,000.00 USD.",
      variant: "gold",
    });
  }, [pushToast]);

  const selectAccountType = useCallback((type: AccountType) => {
    if (type === "demo" && demoBalanceRef.current <= 0) {
      resetDemoBalance();
    }
    setAccountType(type);
  }, [resetDemoBalance]);

  const depositFunds = useCallback(
    async (
      amount: number,
      method: string,
      targetAccount: AccountType,
      phoneNumber: string,
      idempotencyKey: string,
    ): Promise<DepositInitiationResult> => {
      if (targetAccount === "demo") {
        pushToast({
          title: "Demo Funding Unavailable",
          description: "Demo balances are not backed by the live wallet database.",
          variant: "danger",
        });
        return { ok: false };
      }
      if (method !== "M-Pesa") {
        pushToast({
          title: "Method Requires Configuration",
          description: `${method} deposits are not yet enabled in the payment integration.`,
          variant: "danger",
        });
        return { ok: false };
      }
      if (!isSupabaseConfigured || !supabase) {
        pushToast({
          title: "Database Not Configured",
          description: "Connect Supabase and Daraja before initiating deposits.",
          variant: "danger",
        });
        return { ok: false };
      }

      if (!phoneNumber) {
        pushToast({
          title: "Phone Number Required",
          description: "Enter a valid M-Pesa phone number.",
          variant: "danger",
        });
        return { ok: false };
      }

      const normalizedPhone = phoneNumber.replace(/[\s\-()]/g, "");
      const withoutPlus = normalizedPhone.startsWith("+")
        ? normalizedPhone.slice(1)
        : normalizedPhone;
      const localPhone = withoutPlus.startsWith("0")
        ? `254${withoutPlus.slice(1)}`
        : /^(?:7|1)\d{8}$/.test(withoutPlus)
          ? `254${withoutPlus}`
          : withoutPlus;
      try {
        const { data: sessionData } = await supabase.auth.getSession();
        if (!sessionData.session?.access_token) {
          pushToast({
            title: "Sign In Required",
            description: "Please sign in to your Real account before starting an M-Pesa deposit.",
            variant: "danger",
          });
          return { ok: false };
        }
        const { data, error } = await supabase.functions.invoke("initiate-deposit", {
          body: {
            amount,
            phone_number: localPhone,
          },
          headers: { "x-idempotency-key": idempotencyKey },
        });
        if (error) {
          let serverMessage = error.message;
          if (error.context instanceof Response) {
            try {
              const payload = await error.context.clone().json();
              if (typeof payload?.error === "string") serverMessage = payload.error;
            } catch {
              // Keep the SDK's readable fallback message.
            }
          } else if (error.name === "FunctionsFetchError") {
            serverMessage =
              "Unable to reach the M-Pesa Edge Function (initiate-deposit). Ensure the Supabase Edge Functions are deployed and accessible.";
          }
          pushToast({
            title: "Deposit Could Not Start",
            description: serverMessage,
            variant: "danger",
          });
          return { ok: false };
        }
        if (!data?.deposit_id || !Number.isFinite(Number(data.amount_kes))) {
          pushToast({
            title: "Deposit Could Not Start",
            description: data?.error ?? "The payment service returned an invalid response.",
            variant: "danger",
          });
          return { ok: false };
        }

        pushToast({
          title: "M-Pesa Prompt Sent",
          description: `Pay KES ${Number(data.amount_kes).toLocaleString()} on your phone. Your USD wallet will update after confirmation.`,
          variant: "gold",
        });
        return {
          ok: true,
          depositId: String(data.deposit_id),
          checkoutRequestId: data.checkout_request_id ? String(data.checkout_request_id) : undefined,
          amountKes: Number(data.amount_kes),
        };
      } catch {
        pushToast({
          title: "Deposit Could Not Start",
          description: "Unable to contact the payment service. Check your connection and try again.",
          variant: "danger",
        });
        return { ok: false };
      }
    },
    [pushToast]
  );

  const checkDepositStatus = useCallback(async (depositId?: string): Promise<DepositStatusResult | null> => {
    if (!supabase) return null;
    try {
      const { data, error } = await supabase.functions.invoke("get-deposit-status", {
        body: depositId ? { deposit_id: depositId } : {},
      });
      if (error || !data || !["pending", "completed", "failed", "expired", "cancelled"].includes(data.status)) {
        return null;
      }
      const status = data.status as DepositStatusResult["status"];
      if (status === "completed") {
        const { data: wallet } = await supabase
          .from("wallets")
          .select("available_balance")
          .maybeSingle();
        if (wallet) {
          const balance = Number(wallet.available_balance);
          if (Number.isFinite(balance)) {
            realBalanceRef.current = balance;
            setRealBalance(balance);
          }
        }
      }
      return {
        depositId: String(data.deposit_id),
        status,
        amountUsd: Number(data.amount),
        amountKes: data.amount_kes != null && Number.isFinite(Number(data.amount_kes))
          ? Number(data.amount_kes)
          : null,
        receiptNumber: typeof data.receipt_number === "string" ? data.receipt_number : null,
        failureReason: typeof data.failure_reason === "string" ? data.failure_reason : null,
      };
    } catch {
      return null;
    }
  }, []);

  const initiateCryptoDeposit = useCallback(
    async (
      amount: number,
      payCurrency: string,
      idempotencyKey: string,
    ): Promise<CryptoDepositResult> => {
      if (!isSupabaseConfigured || !supabase) {
        pushToast({
          title: "Database Not Configured",
          description: "Connect Supabase and NOWPayments before initiating crypto deposits.",
          variant: "danger",
        });
        return { ok: false };
      }
      try {
        const { data: sessionData } = await supabase.auth.getSession();
        if (!sessionData.session?.access_token) {
          pushToast({
            title: "Sign In Required",
            description: "Please sign in to your Real account before starting a crypto deposit.",
            variant: "danger",
          });
          return { ok: false };
        }
        const { data, error } = await supabase.functions.invoke("initiate-crypto-deposit", {
          body: {
            amount,
            pay_currency: payCurrency,
          },
          headers: { "x-idempotency-key": idempotencyKey },
        });
        if (error) {
          let serverMessage = error.message;
          if (error.context instanceof Response) {
            try {
              const payload = await error.context.clone().json();
              if (typeof payload?.error === "string") serverMessage = payload.error;
            } catch {
              // Keep SDK fallback message.
            }
          } else if (error.name === "FunctionsFetchError") {
            serverMessage =
              "Unable to reach the crypto deposit Edge Function (initiate-crypto-deposit). Ensure it is deployed.";
          }
          pushToast({
            title: "Deposit Could Not Start",
            description: serverMessage,
            variant: "danger",
          });
          return { ok: false };
        }
        if (!data?.deposit_id || !data?.pay_address || !Number.isFinite(Number(data.pay_amount))) {
          pushToast({
            title: "Deposit Could Not Start",
            description: data?.error ?? "NOWPayments returned an invalid response.",
            variant: "danger",
          });
          return { ok: false };
        }

        pushToast({
          title: "Deposit Address Ready",
          description: `Send ${data.pay_amount} ${String(data.pay_currency ?? payCurrency).toUpperCase()} to the address shown.`,
          variant: "gold",
        });
        return {
          ok: true,
          depositId: String(data.deposit_id),
          paymentId: data.payment_id ? String(data.payment_id) : undefined,
          payAddress: String(data.pay_address),
          payAmount: Number(data.pay_amount),
          payCurrency: String(data.pay_currency ?? payCurrency),
          amountUsd: Number(data.amount_usd ?? amount),
          expiresAt: typeof data.expires_at === "string" ? data.expires_at : null,
          paymentStatus: typeof data.payment_status === "string" ? data.payment_status : "waiting",
          status: "pending",
        };
      } catch {
        pushToast({
          title: "Deposit Could Not Start",
          description: "Unable to contact NOWPayments service. Check your connection and try again.",
          variant: "danger",
        });
        return { ok: false };
      }
    },
    [pushToast],
  );

  const checkCryptoDepositStatus = useCallback(async (depositId?: string): Promise<CryptoDepositResult | null> => {
    if (!supabase) return null;
    try {
      const { data, error } = await supabase.functions.invoke("get-crypto-deposit-status", {
        body: depositId ? { deposit_id: depositId } : {},
      });
      if (error || !data || !["pending", "completed", "failed", "expired", "cancelled"].includes(data.status)) {
        return null;
      }
      const status = data.status as CryptoDepositResult["status"];
      if (status === "completed") {
        const { data: wallet } = await supabase
          .from("wallets")
          .select("available_balance")
          .maybeSingle();
        if (wallet) {
          const balance = Number(wallet.available_balance);
          if (Number.isFinite(balance)) {
            realBalanceRef.current = balance;
            setRealBalance(balance);
          }
        }
      }
      return {
        ok: true,
        depositId: String(data.deposit_id),
        paymentId: data.payment_id ? String(data.payment_id) : undefined,
        payAddress: typeof data.pay_address === "string" ? data.pay_address : undefined,
        payAmount: data.pay_amount != null && Number.isFinite(Number(data.pay_amount))
          ? Number(data.pay_amount)
          : undefined,
        payCurrency: typeof data.pay_currency === "string" ? data.pay_currency : undefined,
        amountUsd: Number(data.amount_usd),
        expiresAt: typeof data.expires_at === "string" ? data.expires_at : null,
        paymentStatus: typeof data.payment_status === "string" ? data.payment_status : undefined,
        status,
        receiptNumber: typeof data.receipt_number === "string" ? data.receipt_number : null,
        failureReason: typeof data.failure_reason === "string" ? data.failure_reason : null,
      };
    } catch {
      return null;
    }
  }, []);

  const withdrawFunds = useCallback(
    async (amount: number, method: string, destination: string): Promise<{ ok: boolean; error?: string }> => {
      if (amount <= 0) {
        return { ok: false, error: "Enter a valid withdrawal amount." };
      }
      if (amount > realBalanceRef.current) {
        return {
          ok: false,
          error: `Insufficient Real account balance ($${realBalanceRef.current.toFixed(2)} available).`,
        };
      }

      if (isSupabaseConfigured && supabase) {
        const { data, error } = await supabase.rpc("request_withdrawal", {
          p_amount: amount,
          p_phone_number: destination,
        });
        if (error) return { ok: false, error: error.message };
        pushToast({
          title: "Withdrawal Submitted",
          description: `$${amount.toFixed(2)} USD queued for ${method}.`,
          variant: "gold",
        });
        return { ok: true };
      }

      pushToast({
        title: "Database Not Configured",
        description: "Connect Supabase before submitting real withdrawal requests.",
        variant: "danger",
      });
      return { ok: false, error: "Database is not configured." };
    },
    [pushToast]
  );

  const toggleTheme = useCallback(() => {
    setThemeState((t) => (t === "dark" ? "light" : "dark"));
  }, []);

  const setTheme = useCallback((t: ThemeMode) => {
    setThemeState(t);
  }, []);

  const toggleSound = useCallback(() => {
    setSoundEnabled((s) => !s);
  }, []);

  const toggleIndicator = useCallback((key: keyof ChartIndicators) => {
    setIndicators((prev) => ({ ...prev, [key]: !prev[key] }));
  }, []);

  const addDrawing = useCallback((drawing: ChartDrawing) => {
    setDrawings((prev) => [...prev, drawing]);
  }, []);

  const clearDrawings = useCallback(() => {
    setDrawings([]);
  }, []);

  const updateUser = useCallback((patch: Partial<UserProfile>) => {
    setUser((prev) => ({ ...prev, ...patch }));
  }, []);

  const updateLimits = useCallback((patch: Partial<ResponsibleLimits>) => {
    setLimits((prev) => ({ ...prev, ...patch }));
  }, []);

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications]
  );

  const markAllNotificationsRead = useCallback(() => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  }, []);

  const sendChatMessage = useCallback((text: string) => {
    const clean = text.trim();
    if (!clean) return;
    const userMsg: ChatMessage = {
      id: createUniqueId("MSG"),
      sender: "user",
      author: user.name,
      text: clean,
      timestamp: Date.now(),
    };
    setChatMessages((prev) => [...prev, userMsg]);

    void (async () => {
      const client = supabase;
      if (!isSupabaseConfigured || !client) return;

      const { data: userData } = await client.auth.getUser();
      const userId = userData.user?.id;
      if (!userId) return;

      if (!supportChatThreadId.current) {
        const { data: thread, error: threadError } = await client
          .from("support_threads")
          .insert({
            user_id: userId,
            type: "chat",
            subject: "Live support conversation",
            status: "open",
          })
          .select("id")
          .single();
        if (threadError || !thread) return;
        supportChatThreadId.current = thread.id;
      }

      const { error: messageError } = await client.from("support_messages").insert({
        thread_id: supportChatThreadId.current,
        sender_id: userId,
        sender_role: "user",
        message: clean,
      });
      if (messageError) {
        setChatMessages((prev) => prev.filter((message) => message.id !== userMsg.id));
        return;
      }
      await client
        .from("support_threads")
        .update({ status: "open", updated_at: new Date().toISOString() })
        .eq("id", supportChatThreadId.current);
    })();
  }, [user.name]);

  const logout = useCallback(() => {
    setAutoBotRunning(false);
    setDrawerOpen(false);
    setIsAuthenticated(false);
    if (isSupabaseConfigured && supabase) {
      void supabase.auth.signOut();
    }
    window.history.pushState({}, "", "/login");
    window.dispatchEvent(new PopStateEvent("popstate"));
  }, []);

  const loginDemo = useCallback(() => {
    void (async () => {
      if (!isSupabaseConfigured || !supabase) return;
      const { data } = await supabase.auth.getSession();
      setIsAuthenticated(Boolean(data.session));
      if (data.session) setActivePage("trade");
    })();
  }, []);

  const t = TRANSLATIONS[language];

  const value: TradingContextValue = {
    activePage,
    setActivePage,
    mobileTab,
    setMobileTab,
    drawerOpen,
    setDrawerOpen,
    chatOpen,
    setChatOpen,
    theme,
    toggleTheme,
    setTheme,
    soundEnabled,
    toggleSound,
    language,
    setLanguage,
    t,
    isAuthenticated,
    logout,
    loginDemo,
    accountType,
    setAccountType: selectAccountType,
    platformMode,
    setPlatformMode,
    demoBalance,
    realBalance,
    currentBalance,
    resetDemoBalance,
    depositFunds,
    checkDepositStatus,
    initiateCryptoDeposit,
    checkCryptoDepositStatus,
    withdrawFunds,
    instruments: INSTRUMENTS,
    selectedInstrument,
    selectInstrument,
    ticks,
    allTicksMap,
    latestTick,
    priceDelta,
    priceDeltaPct,
    digitStats,
    chartStyle,
    setChartStyle,
    timeframe,
    setTimeframe,
    indicators,
    toggleIndicator,
    drawings,
    addDrawing,
    clearDrawings,
    tradingMode,
    setTradingMode,
    contractCategory,
    setContractCategory,
    stakeBasis,
    setStakeBasis,
    stakeAmount,
    setStakeAmount,
    barrierDigit,
    setBarrierDigit,
    ticksDuration,
    setTicksDuration,
    targetProfit,
    setTargetProfit,
    stopLoss,
    setStopLoss,
    multiplier,
    setMultiplier,
    autoBotRunning,
    autoDirection,
    setAutoDirection,
    startAutoBot,
    stopAutoBot,
    getQuoteForDirection,
    placeTrade,
    positions,
    openPositions,
    closedPositions,
    transactions,
    sessionStats,
    resetSession,
    user,
    updateUser,
    limits,
    updateLimits,
    notifications,
    unreadCount,
    markAllNotificationsRead,
    toasts,
    pushToast,
    dismissToast,
    chatMessages,
    sendChatMessage,
  };

  return <TradingContext.Provider value={value}>{children}</TradingContext.Provider>;
};

export function useTrading(): TradingContextValue {
  const ctx = useContext(TradingContext);
  if (!ctx) {
    throw new Error("useTrading must be used within TradingProvider");
  }
  return ctx;
}

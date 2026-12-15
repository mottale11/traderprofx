export type ThemeMode = "dark" | "light";

export type AppPage =
  | "landing"
  | "trade"
  | "hub"
  | "deposit"
  | "withdraw"
  | "history"
  | "positions"
  | "chat"
  | "ai"
  | "settings"
  | "refer"
  | "help"
  | "responsible";

export type TradingMode = "AUTO" | "MANUAL";

export type ContractCategory = "even_odd" | "match_differ" | "over_under";

export type ContractDirection =
  | "EVEN"
  | "ODD"
  | "MATCH"
  | "DIFFER"
  | "OVER"
  | "UNDER";

export type StakeBasis = "stake" | "payout";

export type AccountType = "demo" | "real";

export type PlatformMode = "Traderprofx Trader" | "Traderprofx Bot" | "SmartTrader";

export type ChartStyle = "area" | "line" | "candle";

export type TimeframeOption = "1T" | "1m" | "5m" | "15m" | "1h";

export type LanguageCode = "EN" | "FR" | "ES" | "DE";

export interface Instrument {
  symbol: string;
  name: string;
  shortName: string;
  category: "Volatility (1s)" | "Volatility" | "Jump Indices";
  decimals: number;
  basePrice: number;
  volatility: number;
  intervalMs: number;
}

export interface TickPoint {
  epoch: number;
  quote: number;
  formatted: string;
  lastDigit: number;
}

export interface DigitStat {
  digit: number;
  count: number;
  percentage: number;
  isHighest: boolean;
  isLowest: boolean;
}

export interface Position {
  id: string;
  instrumentSymbol: string;
  instrumentName: string;
  category: ContractCategory;
  direction: ContractDirection;
  barrierDigit?: number;
  accountType: AccountType;
  stake: number;
  payout: number;
  returnPct: number;
  entryPrice: string;
  entryDigit: number;
  entryTime: number;
  ticksDuration: number;
  ticksRemaining: number;
  exitPrice?: string;
  exitDigit?: number;
  exitTime?: number;
  status: "open" | "won" | "lost";
  profitLoss: number;
  isAuto?: boolean;
}

export interface TransactionRecord {
  id: string;
  type: "trade_stake" | "trade_payout" | "deposit" | "withdrawal" | "demo_reset";
  accountType: AccountType;
  amount: number;
  balanceAfter: number;
  method?: string;
  reference: string;
  status: "completed" | "pending" | "failed";
  timestamp: number;
  description: string;
}

export interface AppNotification {
  id: string;
  title: string;
  message: string;
  type: "success" | "danger" | "info" | "warning";
  timestamp: number;
  read: boolean;
}

export interface ToastItem {
  id: string;
  title: string;
  description?: string;
  variant: "success" | "danger" | "gold" | "info";
}

export interface ChartDrawing {
  id: string;
  type: "horizontal" | "alert";
  price: number;
  label: string;
}

export interface ChartIndicators {
  sma14: boolean;
  ema9: boolean;
  bollinger: boolean;
}

export interface ResponsibleLimits {
  dailyStakeLimit: number;
  dailyLossLimit: number;
  sessionTimeLimitMins: number;
  selfExclusionUntil: number | null;
  enabled: boolean;
}

export interface UserProfile {
  name: string;
  email: string;
  maskedEmail: string;
  country: string;
  currency: string;
  phone: string;
  twoFactorEnabled: boolean;
  kycStatus: "Verified" | "Pending Review" | "Unverified";
  referralCode: string;
}

export interface ChatMessage {
  id: string;
  sender: "user" | "support" | "system";
  author: string;
  text: string;
  timestamp: number;
}

import { Instrument, TickPoint } from "../types/trading";

export const INSTRUMENTS: Instrument[] = [
  {
    symbol: "1HZ10V",
    name: "Volatility 10 (1s) Index",
    shortName: "Vol 10 (1s)",
    category: "Volatility (1s)",
    decimals: 2,
    basePrice: 9255.68,
    volatility: 0.00045,
    intervalMs: 1000,
  },
  {
    symbol: "1HZ25V",
    name: "Volatility 25 (1s) Index",
    shortName: "Vol 25 (1s)",
    category: "Volatility (1s)",
    decimals: 2,
    basePrice: 41842.15,
    volatility: 0.00075,
    intervalMs: 1000,
  },
  {
    symbol: "1HZ50V",
    name: "Volatility 50 (1s) Index",
    shortName: "Vol 50 (1s)",
    category: "Volatility (1s)",
    decimals: 2,
    basePrice: 173490.42,
    volatility: 0.0011,
    intervalMs: 1000,
  },
  {
    symbol: "1HZ75V",
    name: "Volatility 75 (1s) Index",
    shortName: "Vol 75 (1s)",
    category: "Volatility (1s)",
    decimals: 2,
    basePrice: 5428.31,
    volatility: 0.0016,
    intervalMs: 1000,
  },
  {
    symbol: "1HZ100V",
    name: "Volatility 100 (1s) Index",
    shortName: "Vol 100 (1s)",
    category: "Volatility (1s)",
    decimals: 2,
    basePrice: 1294.74,
    volatility: 0.0021,
    intervalMs: 1000,
  },
  {
    symbol: "R_10",
    name: "Volatility 10 Index",
    shortName: "Vol 10",
    category: "Volatility",
    decimals: 3,
    basePrice: 6412.835,
    volatility: 0.00042,
    intervalMs: 2000,
  },
  {
    symbol: "R_25",
    name: "Volatility 25 Index",
    shortName: "Vol 25",
    category: "Volatility",
    decimals: 3,
    basePrice: 2491.184,
    volatility: 0.0008,
    intervalMs: 2000,
  },
  {
    symbol: "R_50",
    name: "Volatility 50 Index",
    shortName: "Vol 50",
    category: "Volatility",
    decimals: 4,
    basePrice: 184.5621,
    volatility: 0.0012,
    intervalMs: 2000,
  },
  {
    symbol: "R_75",
    name: "Volatility 75 Index",
    shortName: "Vol 75",
    category: "Volatility",
    decimals: 4,
    basePrice: 318245.1092,
    volatility: 0.0017,
    intervalMs: 2000,
  },
  {
    symbol: "R_100",
    name: "Volatility 100 Index",
    shortName: "Vol 100",
    category: "Volatility",
    decimals: 2,
    basePrice: 1821.45,
    volatility: 0.0022,
    intervalMs: 2000,
  },
  {
    symbol: "JD10",
    name: "Jump 10 Index",
    shortName: "Jump 10",
    category: "Jump Indices",
    decimals: 2,
    basePrice: 11240.62,
    volatility: 0.0009,
    intervalMs: 1000,
  },
  {
    symbol: "JD25",
    name: "Jump 25 Index",
    shortName: "Jump 25",
    category: "Jump Indices",
    decimals: 2,
    basePrice: 48620.19,
    volatility: 0.0015,
    intervalMs: 1000,
  },
  {
    symbol: "JD50",
    name: "Jump 50 Index",
    shortName: "Jump 50",
    category: "Jump Indices",
    decimals: 2,
    basePrice: 82410.35,
    volatility: 0.002,
    intervalMs: 1000,
  },
];

export function formatQuote(price: number, decimals: number): { formatted: string; lastDigit: number } {
  const formatted = price.toFixed(decimals);
  const lastChar = formatted.charAt(formatted.length - 1);
  const lastDigit = Number.parseInt(lastChar, 10) || 0;
  return { formatted, lastDigit };
}

function gaussianRandom(): number {
  let u = 0;
  let v = 0;
  while (u === 0) u = Math.random();
  while (v === 0) v = Math.random();
  return Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v);
}

export function generateInitialHistory(instrument: Instrument, count = 240): TickPoint[] {
  const now = Date.now();
  const points: TickPoint[] = [];
  let price = instrument.basePrice;

  // Walk backwards then reverse or walk forward ending near basePrice
  const raw: number[] = [price];
  for (let i = 1; i < count; i++) {
    const shock = gaussianRandom() * instrument.volatility;
    const jump =
      instrument.category === "Jump Indices" && Math.random() < 0.015
        ? (Math.random() < 0.5 ? -1 : 1) * instrument.volatility * 12
        : 0;
    price = Math.max(0.01, price * (1 + shock + jump));
    raw.push(price);
  }

  for (let i = 0; i < count; i++) {
    const epoch = now - (count - 1 - i) * instrument.intervalMs;
    const val = raw[i];
    const { formatted, lastDigit } = formatQuote(val, instrument.decimals);
    points.push({ epoch, quote: val, formatted, lastDigit });
  }
  return points;
}

export function generateNextTick(instrument: Instrument, lastPrice: number): TickPoint {
  const shock = gaussianRandom() * instrument.volatility;
  const jump =
    instrument.category === "Jump Indices" && Math.random() < 0.02
      ? (Math.random() < 0.5 ? -1 : 1) * instrument.volatility * 14
      : 0;
  const quote = Math.max(0.01, lastPrice * (1 + shock + jump));
  const { formatted, lastDigit } = formatQuote(quote, instrument.decimals);
  return {
    epoch: Date.now(),
    quote,
    formatted,
    lastDigit,
  };
}

export type TickListener = (
  symbol: string,
  ticks: TickPoint[],
  source: "live" | "stream"
) => void;

export class MarketFeedManager {
  private activeSymbol = "1HZ10V";
  private histories: Map<string, TickPoint[]> = new Map();
  private listeners: Set<TickListener> = new Set();
  private fallbackTimers: Map<string, number> = new Map();

  constructor() {
    for (const inst of INSTRUMENTS) {
      this.histories.set(inst.symbol, generateInitialHistory(inst, 240));
    }
    this.startBackgroundEngines();
  }

  private startBackgroundEngines() {
    if (typeof window === "undefined") return;
    for (const inst of INSTRUMENTS) {
      const id = window.setInterval(() => {
        const list = this.histories.get(inst.symbol) ?? [];
        const last = list[list.length - 1]?.quote ?? inst.basePrice;
        const tick = generateNextTick(inst, last);
        const next = [...list, tick].slice(-500);
        this.histories.set(inst.symbol, next);
        this.notify(inst.symbol, "stream");
      }, inst.intervalMs);
      this.fallbackTimers.set(inst.symbol, id);
    }
  }

  setActiveSymbol(symbol: string) {
    this.activeSymbol = symbol;
  }

  getActiveSymbol(): string {
    return this.activeSymbol;
  }

  getHistory(symbol: string): TickPoint[] {
    return this.histories.get(symbol) ?? [];
  }

  subscribe(listener: TickListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notify(symbol: string, source: "live" | "stream") {
    const ticks = this.histories.get(symbol) ?? [];
    for (const listener of this.listeners) {
      listener(symbol, ticks, source);
    }
  }
}

export const marketFeed = new MarketFeedManager();

import React, { useEffect, useRef, useState } from "react";
import { CheckCircle2, ChevronDown, Loader2, Search, Sparkles, X } from "lucide-react";
import { useTrading } from "../../context/TradingContext";
import { ContractCategory, ContractDirection, Instrument, TickPoint } from "../../types/trading";

interface ScanResult {
  symbol: string;
  instrumentName: string;
  category: ContractCategory;
  categoryLabel: string;
  direction: ContractDirection;
  barrierDigit?: number;
  predictionLabel: string;
  quality: number;
}

const CATEGORY_OPTIONS: { id: ContractCategory; label: string }[] = [
  { id: "over_under", label: "Over / Under" },
  { id: "even_odd", label: "Even / Odd" },
  { id: "match_differ", label: "Matches / Differs" },
];

function evaluateInstrumentForCategory(
  inst: Instrument,
  ticks: TickPoint[],
  category: ContractCategory
): ScanResult {
  const window200 = ticks.slice(-200);
  const window40 = ticks.slice(-40);
  const total200 = Math.max(1, window200.length);
  const total40 = Math.max(1, window40.length);

  const categoryLabel =
    CATEGORY_OPTIONS.find((c) => c.id === category)?.label ?? "Over / Under";

  if (category === "even_odd") {
    const even200 = window200.filter((t) => t.lastDigit % 2 === 0).length / total200;
    const even40 = window40.filter((t) => t.lastDigit % 2 === 0).length / total40;
    const odd200 = 1 - even200;
    const odd40 = 1 - even40;

    const evenScore = even200 * 0.65 + even40 * 0.35;
    const oddScore = odd200 * 0.65 + odd40 * 0.35;
    const pickEven = evenScore >= oddScore;
    const rawRate = pickEven ? evenScore : oddScore;
    const quality = Math.min(97.8, Math.max(71.5, 68 + rawRate * 46));

    return {
      symbol: inst.symbol,
      instrumentName: inst.name,
      category,
      categoryLabel,
      direction: pickEven ? "EVEN" : "ODD",
      predictionLabel: pickEven ? "Even" : "Odd",
      quality: Number(quality.toFixed(2)),
    };
  }

  if (category === "match_differ") {
    const counts200 = Array(10).fill(0);
    const counts40 = Array(10).fill(0);
    for (const t of window200) counts200[t.lastDigit] += 1;
    for (const t of window40) counts40[t.lastDigit] += 1;

    let coldestDigit = 0;
    let bestDifferRate = -1;
    for (let d = 0; d <= 9; d++) {
      const differ200 = 1 - counts200[d] / total200;
      const differ40 = 1 - counts40[d] / total40;
      const blended = differ200 * 0.6 + differ40 * 0.4;
      if (blended > bestDifferRate) {
        bestDifferRate = blended;
        coldestDigit = d;
      }
    }

    const quality = Math.min(98.4, Math.max(82.0, bestDifferRate * 102));
    return {
      symbol: inst.symbol,
      instrumentName: inst.name,
      category,
      categoryLabel,
      direction: "DIFFER",
      barrierDigit: coldestDigit,
      predictionLabel: `Differs ${coldestDigit}`,
      quality: Number(quality.toFixed(2)),
    };
  }

  // Over / Under evaluation across meaningful barriers
  let bestCandidate: {
    direction: "OVER" | "UNDER";
    barrier: number;
    score: number;
    quality: number;
  } = {
    direction: "UNDER",
    barrier: 7,
    score: 0,
    quality: 85,
  };

  for (let b = 1; b <= 5; b++) {
    const over200 = window200.filter((t) => t.lastDigit > b).length / total200;
    const over40 = window40.filter((t) => t.lastDigit > b).length / total40;
    const theoretical = (9 - b) / 10;
    const blended = over200 * 0.65 + over40 * 0.35;
    const edge = blended - theoretical;
    // Favor strong edge plus steady hit probability
    const score = blended * 0.72 + edge * 1.45;
    const quality = Math.min(97.9, Math.max(72.0, 62 + blended * 34 + Math.max(0, edge) * 65));
    if (score > bestCandidate.score) {
      bestCandidate = {
        direction: "OVER",
        barrier: b,
        score,
        quality,
      };
    }
  }

  for (let b = 3; b <= 8; b++) {
    const under200 = window200.filter((t) => t.lastDigit < b).length / total200;
    const under40 = window40.filter((t) => t.lastDigit < b).length / total40;
    const theoretical = b / 10;
    const blended = under200 * 0.65 + under40 * 0.35;
    const edge = blended - theoretical;
    const score = blended * 0.72 + edge * 1.45;
    const quality = Math.min(97.9, Math.max(72.0, 62 + blended * 34 + Math.max(0, edge) * 65));
    if (score > bestCandidate.score) {
      bestCandidate = {
        direction: "UNDER",
        barrier: b,
        score,
        quality,
      };
    }
  }

  return {
    symbol: inst.symbol,
    instrumentName: inst.name,
    category,
    categoryLabel,
    direction: bestCandidate.direction,
    barrierDigit: bestCandidate.barrier,
    predictionLabel: `${bestCandidate.direction === "OVER" ? "Over" : "Under"} ${bestCandidate.barrier}`,
    quality: Number(bestCandidate.quality.toFixed(2)),
  };
}

export const AIPage: React.FC = () => {
  const {
    instruments,
    allTicksMap,
    selectInstrument,
    setContractCategory,
    setBarrierDigit,
    setTradingMode,
    setAutoDirection,
    setActivePage,
    setMobileTab,
    pushToast,
  } = useTrading();

  const [selectedCategory, setSelectedCategory] = useState<ContractCategory>("over_under");
  const [scanning, setScanning] = useState(false);
  const [scanIndex, setScanIndex] = useState(0);
  const [scanningLabel, setScanningLabel] = useState("Ready to scan");
  const [scanResult, setScanResult] = useState<ScanResult | null>(null);

  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearInterval(timerRef.current);
      }
    };
  }, []);

  const totalMarkets = instruments.length;

  const handleClose = () => {
    setActivePage("trade");
    setMobileTab("trade");
  };

  const handleCategoryChange = (cat: ContractCategory) => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    setSelectedCategory(cat);
    setScanning(false);
    setScanIndex(0);
    setScanningLabel("Ready to scan");
    setScanResult(null);
  };

  const handleStartScan = () => {
    if (scanning) return;
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
    }

    setScanning(true);
    setScanResult(null);
    setScanIndex(0);
    setScanningLabel(instruments[0]?.name ?? "Scanning...");

    const candidates: ScanResult[] = instruments.map((inst) =>
      evaluateInstrumentForCategory(inst, allTicksMap[inst.symbol] ?? [], selectedCategory)
    );

    let step = 0;
    timerRef.current = window.setInterval(() => {
      step += 1;
      if (step <= totalMarkets) {
        const currentInst = instruments[Math.min(step - 1, totalMarkets - 1)];
        setScanIndex(step);
        setScanningLabel(currentInst.name);
      }

      if (step >= totalMarkets) {
        if (timerRef.current !== null) {
          window.clearInterval(timerRef.current);
          timerRef.current = null;
        }
        const best = candidates.reduce((acc, item) =>
          item.quality > acc.quality ? item : acc
        );
        setScanning(false);
        setScanningLabel(best.instrumentName);
        setScanResult(best);
      }
    }, 85);
  };

  const handleLoadMarket = () => {
    if (!scanResult) return;
    selectInstrument(scanResult.symbol);
    setContractCategory(scanResult.category);
    if (scanResult.barrierDigit !== undefined) {
      setBarrierDigit(scanResult.barrierDigit);
    }
    setTradingMode("AUTO");
    setAutoDirection(scanResult.direction);
    pushToast({
      title: `Loaded ${scanResult.instrumentName}`,
      description: `${scanResult.categoryLabel} · ${scanResult.predictionLabel} (${scanResult.quality.toFixed(2)}% Quality)`,
      variant: "success",
    });
    setActivePage("trade");
    setMobileTab("trade");
  };

  const progressPct = totalMarkets > 0 ? Math.min(100, (scanIndex / totalMarkets) * 100) : 0;

  return (
    <div className="flex-1 overflow-y-auto thin-scrollbar flex items-start sm:items-center justify-center p-4 sm:p-6 pb-24 md:pb-8 bg-[var(--bg-main)]">
      <div className="w-full max-w-[440px] rounded-2xl bg-[var(--bg-card)] border border-[var(--border-main)] shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-4 sm:px-5 py-3.5 border-b border-[var(--border-subtle)]">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[var(--gold-tint)] border border-[var(--gold-border)] text-[var(--gold-primary)] flex items-center justify-center shrink-0">
              <Sparkles className="w-4 h-4" />
            </div>
            <h1 className="text-[16px] font-bold text-[var(--text-primary)] tracking-tight">
              Entry Scanner
            </h1>
          </div>

          <button
            type="button"
            onClick={handleClose}
            aria-label="Close Entry Scanner"
            className="w-8 h-8 rounded-lg flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-5 space-y-3.5">
          {/* Scanner Description */}
          <div className="p-3.5 rounded-xl bg-[var(--bg-input)] border border-[var(--border-subtle)] text-[12.5px] leading-relaxed text-[var(--text-secondary)]">
            Pick the market category you want to scan. The deep scanner walks every{" "}
            <strong className="font-semibold text-[var(--text-primary)]">volatility</strong> /{" "}
            <strong className="font-semibold text-[var(--text-primary)]">synthetic</strong> index
            and surfaces the best entry point for that category based on historical tick patterns.
          </div>

          {/* Market Category Dropdown */}
          <div>
            <label
              htmlFor="entry-scanner-market"
              className="block text-[12px] font-medium text-[var(--text-secondary)] mb-1.5"
            >
              Market
            </label>
            <div className="relative">
              <select
                id="entry-scanner-market"
                value={selectedCategory}
                disabled={scanning}
                onChange={(e) => handleCategoryChange(e.target.value as ContractCategory)}
                className="w-full h-11 pl-3.5 pr-9 rounded-xl bg-[var(--bg-input)] border border-[var(--border-main)] text-[14px] font-semibold text-[var(--text-primary)] appearance-none focus:outline-none focus:border-[var(--gold-primary)] disabled:opacity-60 cursor-pointer"
              >
                {CATEGORY_OPTIONS.map((opt) => (
                  <option
                    key={opt.id}
                    value={opt.id}
                    className="bg-[var(--bg-card)] text-[var(--text-primary)]"
                  >
                    {opt.label}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-4 h-4 text-[var(--text-muted)] pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2" />
            </div>
          </div>

          {/* Scan Result Breakdown Cards */}
          {scanResult && (
            <div className="space-y-3">
              <div>
                <div className="text-[12px] font-medium text-[var(--text-secondary)] mb-1.5">
                  Selected Market
                </div>
                <div className="h-11 px-3.5 rounded-xl bg-[var(--bg-input)] border border-[var(--border-subtle)] flex items-center text-[14px] font-semibold text-[var(--text-primary)]">
                  {scanResult.instrumentName}
                </div>
              </div>

              <div>
                <div className="text-[12px] font-medium text-[var(--text-secondary)] mb-1.5">
                  Trade Type
                </div>
                <div className="h-11 px-3.5 rounded-xl bg-[var(--bg-input)] border border-[var(--border-subtle)] flex items-center text-[14px] font-semibold text-[var(--text-primary)]">
                  {scanResult.categoryLabel}
                </div>
              </div>

              <div>
                <div className="text-[12px] font-medium text-[var(--text-secondary)] mb-1.5">
                  Prediction (auto)
                </div>
                <div className="h-11 px-3.5 rounded-xl bg-[var(--bg-input)] border border-[var(--border-subtle)] flex items-center text-[14px] font-semibold text-[var(--text-primary)]">
                  {scanResult.predictionLabel}
                </div>
              </div>
            </div>
          )}

          {/* Scan Progress Indicator */}
          <div className="space-y-2 pt-0.5">
            <div className="flex items-center justify-between text-[12px]">
              <span className="font-medium text-[var(--text-secondary)] truncate pr-3">
                {scanningLabel}
              </span>
              <span className="font-mono-num font-bold text-[var(--text-primary)] shrink-0">
                {scanIndex}/{totalMarkets}
              </span>
            </div>
            <div className="h-2 w-full rounded-full bg-[var(--bg-elevated)] overflow-hidden">
              <div
                className="h-full rounded-full bg-[var(--gold-primary)] transition-[width] duration-100 ease-out"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>

          {/* Best Market Result Banner */}
          {scanResult && (
            <div className="p-3 rounded-xl bg-[var(--success-bg)] border border-[var(--success-border)] flex items-start gap-2.5 text-[12.5px] leading-relaxed">
              <CheckCircle2 className="w-4 h-4 text-[var(--success)] shrink-0 mt-0.5" />
              <div className="text-[var(--text-primary)]">
                <strong className="font-semibold">Best market:</strong>{" "}
                {scanResult.instrumentName} | {scanResult.categoryLabel}{" "}
                {scanResult.predictionLabel} |{" "}
                <strong className="font-semibold font-mono-num">
                  Quality {scanResult.quality.toFixed(2)}%
                </strong>
              </div>
            </div>
          )}

          {/* Primary & Secondary Action Buttons */}
          <div className="space-y-2.5 pt-1">
            <button
              type="button"
              onClick={handleStartScan}
              disabled={scanning}
              className="w-full h-11 rounded-xl bg-[var(--gold-primary)] hover:bg-[var(--gold-hover)] active:bg-[var(--gold-pressed)] disabled:opacity-75 text-[#111318] text-[13.5px] font-bold inline-flex items-center justify-center gap-2 transition-colors"
            >
              {scanning ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Scanning Markets...</span>
                </>
              ) : (
                <>
                  <Search className="w-4 h-4" />
                  <span>
                    {scanResult ? "Re-scan for Best Market" : "Deep Scan for Best Market"}
                  </span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleLoadMarket}
              disabled={!scanResult || scanning}
              className={`w-full h-11 rounded-xl border text-[13.5px] font-semibold transition-colors ${
                scanResult && !scanning
                  ? "border-[var(--gold-border)] bg-transparent hover:bg-[var(--gold-tint)] text-[var(--gold-primary)]"
                  : "border-[var(--border-main)] bg-transparent text-[var(--text-muted)] opacity-55 cursor-not-allowed"
              }`}
            >
              {scanResult
                ? `Load ${scanResult.instrumentName}`
                : "Load Deep Scanner Bot"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

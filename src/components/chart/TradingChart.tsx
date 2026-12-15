import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Activity,
  BarChart2,
  CandlestickChart,
  Crosshair,
  Download,
  LineChart,
  Maximize2,
  Minimize2,
  Minus,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
} from "lucide-react";
import { useTrading } from "../../context/TradingContext";
import { ChartStyle, TickPoint, TimeframeOption } from "../../types/trading";
import { InstrumentSelector } from "./InstrumentSelector";
import { DigitDistribution } from "./DigitDistribution";

interface CandleBar {
  epoch: number;
  open: number;
  high: number;
  low: number;
  close: number;
  lastDigit: number;
}

function buildCandles(ticks: TickPoint[], tf: TimeframeOption): CandleBar[] {
  if (ticks.length === 0) return [];
  const bucketSec =
    tf === "1T" ? 1 : tf === "1m" ? 6 : tf === "5m" ? 15 : tf === "15m" ? 30 : 60;
  // Since tick history spans ~4-8 minutes, group in realistic visual bucket sizes so switching timeframes immediately updates the structure
  const bars: CandleBar[] = [];
  for (let i = 0; i < ticks.length; i += bucketSec) {
    const slice = ticks.slice(i, i + bucketSec);
    if (slice.length === 0) continue;
    const open = slice[0].quote;
    const close = slice[slice.length - 1].quote;
    let high = open;
    let low = open;
    for (const s of slice) {
      if (s.quote > high) high = s.quote;
      if (s.quote < low) low = s.quote;
    }
    bars.push({
      epoch: slice[slice.length - 1].epoch,
      open,
      high,
      low,
      close,
      lastDigit: slice[slice.length - 1].lastDigit,
    });
  }
  return bars;
}

function computeSMA(values: number[], period: number): (number | null)[] {
  return values.map((_, idx) => {
    if (idx < period - 1) return null;
    let sum = 0;
    for (let j = idx - period + 1; j <= idx; j++) sum += values[j];
    return sum / period;
  });
}

function computeEMA(values: number[], period: number): (number | null)[] {
  const k = 2 / (period + 1);
  const out: (number | null)[] = [];
  let prev: number | null = null;
  for (let i = 0; i < values.length; i++) {
    if (i < period - 1) {
      out.push(null);
    } else if (i === period - 1) {
      const sma =
        values.slice(0, period).reduce((a, b) => a + b, 0) / period;
      prev = sma;
      out.push(sma);
    } else {
      prev = values[i] * k + (prev ?? values[i]) * (1 - k);
      out.push(prev);
    }
  }
  return out;
}

function computeBollinger(
  values: number[],
  period = 20,
  mult = 2
): { upper: (number | null)[]; lower: (number | null)[] } {
  const upper: (number | null)[] = [];
  const lower: (number | null)[] = [];
  for (let i = 0; i < values.length; i++) {
    if (i < period - 1) {
      upper.push(null);
      lower.push(null);
      continue;
    }
    const slice = values.slice(i - period + 1, i + 1);
    const mean = slice.reduce((a, b) => a + b, 0) / period;
    const variance =
      slice.reduce((a, b) => a + (b - mean) ** 2, 0) / period;
    const std = Math.sqrt(variance);
    upper.push(mean + mult * std);
    lower.push(mean - mult * std);
  }
  return { upper, lower };
}

interface TradingChartProps {
  mobile?: boolean;
  expanded?: boolean;
  onToggleExpand?: () => void;
}

export const TradingChart: React.FC<TradingChartProps> = ({
  mobile = false,
  expanded = false,
  onToggleExpand,
}) => {
  const {
    ticks,
    selectedInstrument,
    chartStyle,
    setChartStyle,
    timeframe,
    setTimeframe,
    indicators,
    toggleIndicator,
    drawings,
    addDrawing,
    clearDrawings,
    theme,
    pushToast,
  } = useTrading();

  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  // Visible tick count & pan offset from right edge
  const [visibleCount, setVisibleCount] = useState<number>(mobile ? 55 : 90);
  const [panOffset, setPanOffset] = useState<number>(0);
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);
  const [hoverPos, setHoverPos] = useState<{ x: number; y: number } | null>(null);
  const [drawingMode, setDrawingMode] = useState<"none" | "horizontal" | "alert">("none");

  const [openMenu, setOpenMenu] = useState<
    null | "tf" | "style" | "indicators" | "draw"
  >(null);

  const isDraggingRef = useRef(false);
  const dragStartXRef = useRef(0);
  const dragStartOffsetRef = useRef(0);

  const bars = useMemo(() => {
    if (timeframe === "1T") {
      return ticks.map((t) => ({
        epoch: t.epoch,
        open: t.quote,
        high: t.quote,
        low: t.quote,
        close: t.quote,
        lastDigit: t.lastDigit,
      }));
    }
    return buildCandles(ticks, timeframe);
  }, [ticks, timeframe]);

  const zoomPct = Math.round((90 / Math.max(20, visibleCount)) * 100);

  const handleZoomIn = () => {
    setVisibleCount((c) => Math.max(20, Math.round(c * 0.78)));
  };

  const handleZoomOut = () => {
    setVisibleCount((c) => Math.min(Math.max(60, bars.length), Math.round(c * 1.28)));
  };

  const handleResetView = () => {
    setVisibleCount(mobile ? 55 : 90);
    setPanOffset(0);
  };

  const handleExportCSV = () => {
    const header = "epoch,timestamp,price,last_digit\n";
    const rows = ticks
      .map(
        (t) =>
          `${t.epoch},${new Date(t.epoch).toISOString()},${t.formatted},${t.lastDigit}`
      )
      .join("\n");
    const blob = new Blob([header + rows], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `traderprofx-${selectedInstrument.symbol}-ticks.csv`;
    link.click();
    URL.revokeObjectURL(url);
    pushToast({
      title: "Chart Data Exported",
      description: `Downloaded ${ticks.length} ticks for ${selectedInstrument.shortName}`,
      variant: "gold",
    });
  };

  // Canvas Rendering
  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const render = () => {
      const rect = container.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;

      const dpr = window.devicePixelRatio || 1;
      canvas.width = Math.floor(rect.width * dpr);
      canvas.height = Math.floor(rect.height * dpr);

      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      ctx.scale(dpr, dpr);

      const width = rect.width;
      const height = rect.height;

      const styles = getComputedStyle(document.documentElement);
      const bgChart = styles.getPropertyValue("--bg-main").trim() || "#111318";
      const gridColor =
        styles.getPropertyValue("--chart-grid").trim() || "rgba(255,255,255,0.05)";
      const lineColor =
        styles.getPropertyValue("--chart-line").trim() || "#F5C542";
      const fillTop =
        styles.getPropertyValue("--chart-fill-top").trim() ||
        "rgba(245,197,66,0.16)";
      const fillBottom =
        styles.getPropertyValue("--chart-fill-bottom").trim() ||
        "rgba(245,197,66,0)";
      const textMuted =
        styles.getPropertyValue("--text-muted").trim() || "#707988";
      const textPrimary =
        styles.getPropertyValue("--text-primary").trim() || "#F5F6F8";
      const cardBg =
        styles.getPropertyValue("--bg-elevated").trim() || "#222833";
      const borderMain =
        styles.getPropertyValue("--border-main").trim() || "#2B323E";
      const successColor =
        styles.getPropertyValue("--success").trim() || "#22C58B";
      const dangerColor =
        styles.getPropertyValue("--danger").trim() || "#F06473";
      const infoColor =
        styles.getPropertyValue("--info").trim() || "#61A9EA";
      const warningColor =
        styles.getPropertyValue("--warning").trim() || "#E9A83A";

      ctx.fillStyle = bgChart;
      ctx.fillRect(0, 0, width, height);

      const rightAxisW = mobile ? 56 : 70;
      const bottomAxisH = 26;
      const topPad = mobile ? 56 : 52;
      const leftPad = mobile ? 8 : 16;
      const plotW = Math.max(40, width - rightAxisW - leftPad);
      const plotH = Math.max(40, height - bottomAxisH - topPad);

      const total = bars.length;
      if (total < 2) return;

      const count = Math.min(total, visibleCount);
      const endIdx = Math.max(count, total - panOffset);
      const startIdx = Math.max(0, endIdx - count);
      const slice = bars.slice(startIdx, endIdx);
      if (slice.length === 0) return;

      // Price range
      let minP = Infinity;
      let maxP = -Infinity;
      for (const b of slice) {
        if (b.low < minP) minP = b.low;
        if (b.high > maxP) maxP = b.high;
      }
      if (minP === maxP) {
        minP -= 0.5;
        maxP += 0.5;
      }
      const padRange = (maxP - minP) * 0.14;
      minP -= padRange;
      maxP += padRange;

      const yForPrice = (p: number) =>
        topPad + plotH - ((p - minP) / (maxP - minP)) * plotH;

      const xForIndex = (idx: number) =>
        leftPad + (idx / Math.max(1, slice.length - 1)) * (plotW - 18);

      // Grid Horizontal Lines + Y-Axis Prices
      const hLines = 5;
      ctx.font = `500 ${mobile ? 10 : 11}px "Plus Jakarta Sans", sans-serif`;
      ctx.textBaseline = "middle";
      ctx.textAlign = "left";

      for (let i = 0; i <= hLines; i++) {
        const frac = i / hLines;
        const y = topPad + frac * plotH;
        const priceVal = maxP - frac * (maxP - minP);

        ctx.strokeStyle = gridColor;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(leftPad, y);
        ctx.lineTo(width - rightAxisW, y);
        ctx.stroke();

        ctx.fillStyle = textMuted;
        ctx.fillText(
          priceVal.toFixed(selectedInstrument.decimals),
          width - rightAxisW + 6,
          y
        );
      }

      // Grid Vertical Lines + X-Axis Timestamps
      const vLines = mobile ? 4 : 6;
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      for (let i = 1; i < vLines; i++) {
        const idx = Math.floor((i / vLines) * (slice.length - 1));
        const x = xForIndex(idx);
        ctx.strokeStyle = gridColor;
        ctx.beginPath();
        ctx.moveTo(x, topPad);
        ctx.lineTo(x, topPad + plotH);
        ctx.stroke();

        const dt = new Date(slice[idx].epoch);
        const hh = String(dt.getHours()).padStart(2, "0");
        const mm = String(dt.getMinutes()).padStart(2, "0");
        const ss = String(dt.getSeconds()).padStart(2, "0");
        ctx.fillStyle = textMuted;
        ctx.fillText(`${hh}:${mm}:${ss}`, x, topPad + plotH + 7);
      }

      // Clip plot area for series
      ctx.save();
      ctx.beginPath();
      ctx.rect(leftPad, topPad - 6, plotW, plotH + 12);
      ctx.clip();

      // Technical Indicators (computed over full bars, sliced to window)
      const closes = bars.map((b) => b.close);
      if (indicators.bollinger) {
        const bb = computeBollinger(closes, 20, 2);
        const drawBand = (arr: (number | null)[]) => {
          ctx.beginPath();
          let started = false;
          for (let i = 0; i < slice.length; i++) {
            const v = arr[startIdx + i];
            if (v === null) continue;
            const x = xForIndex(i);
            const y = yForPrice(v);
            if (!started) {
              ctx.moveTo(x, y);
              started = true;
            } else {
              ctx.lineTo(x, y);
            }
          }
          ctx.strokeStyle = "rgba(97, 169, 234, 0.45)";
          ctx.lineWidth = 1;
          ctx.setLineDash([4, 3]);
          ctx.stroke();
          ctx.setLineDash([]);
        };
        drawBand(bb.upper);
        drawBand(bb.lower);
      }

      if (indicators.sma14) {
        const sma = computeSMA(closes, 14);
        ctx.beginPath();
        let started = false;
        for (let i = 0; i < slice.length; i++) {
          const v = sma[startIdx + i];
          if (v === null) continue;
          const x = xForIndex(i);
          const y = yForPrice(v);
          if (!started) {
            ctx.moveTo(x, y);
            started = true;
          } else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = infoColor;
        ctx.lineWidth = 1.4;
        ctx.stroke();
      }

      if (indicators.ema9) {
        const ema = computeEMA(closes, 9);
        ctx.beginPath();
        let started = false;
        for (let i = 0; i < slice.length; i++) {
          const v = ema[startIdx + i];
          if (v === null) continue;
          const x = xForIndex(i);
          const y = yForPrice(v);
          if (!started) {
            ctx.moveTo(x, y);
            started = true;
          } else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = warningColor;
        ctx.lineWidth = 1.4;
        ctx.stroke();
      }

      // Main Series Rendering
      if (chartStyle === "candle" && timeframe !== "1T") {
        const candleW = Math.max(3, Math.min(12, (plotW / slice.length) * 0.65));
        for (let i = 0; i < slice.length; i++) {
          const b = slice[i];
          const x = xForIndex(i);
          const isUp = b.close >= b.open;
          const col = isUp ? successColor : dangerColor;
          const yHigh = yForPrice(b.high);
          const yLow = yForPrice(b.low);
          const yOpen = yForPrice(b.open);
          const yClose = yForPrice(b.close);

          ctx.strokeStyle = col;
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(x, yHigh);
          ctx.lineTo(x, yLow);
          ctx.stroke();

          ctx.fillStyle = col;
          const bodyTop = Math.min(yOpen, yClose);
          const bodyH = Math.max(2, Math.abs(yClose - yOpen));
          ctx.fillRect(x - candleW / 2, bodyTop, candleW, bodyH);
        }
      } else {
        // Area / Line chart
        ctx.beginPath();
        for (let i = 0; i < slice.length; i++) {
          const x = xForIndex(i);
          const y = yForPrice(slice[i].close);
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }

        if (chartStyle === "area") {
          const areaPath = new Path2D();
          for (let i = 0; i < slice.length; i++) {
            const x = xForIndex(i);
            const y = yForPrice(slice[i].close);
            if (i === 0) areaPath.moveTo(x, y);
            else areaPath.lineTo(x, y);
          }
          areaPath.lineTo(xForIndex(slice.length - 1), topPad + plotH);
          areaPath.lineTo(xForIndex(0), topPad + plotH);
          areaPath.closePath();

          const grad = ctx.createLinearGradient(0, topPad, 0, topPad + plotH);
          grad.addColorStop(0, fillTop);
          grad.addColorStop(1, fillBottom);
          ctx.fillStyle = grad;
          ctx.fill(areaPath);
        }

        ctx.strokeStyle = lineColor;
        ctx.lineWidth = 1.8;
        ctx.lineJoin = "round";
        ctx.lineCap = "round";
        ctx.stroke();
      }

      // User Drawings
      for (const d of drawings) {
        if (d.price < minP || d.price > maxP) continue;
        const y = yForPrice(d.price);
        ctx.strokeStyle = d.type === "alert" ? warningColor : infoColor;
        ctx.lineWidth = 1.2;
        ctx.setLineDash([6, 4]);
        ctx.beginPath();
        ctx.moveTo(leftPad, y);
        ctx.lineTo(width - rightAxisW, y);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.fillStyle = d.type === "alert" ? warningColor : infoColor;
        ctx.font = '600 10px "Plus Jakarta Sans", sans-serif';
        ctx.textAlign = "left";
        ctx.textBaseline = "bottom";
        ctx.fillText(
          `${d.label}: ${d.price.toFixed(selectedInstrument.decimals)}`,
          leftPad + 6,
          y - 3
        );
      }

      ctx.restore();

      // Live Price Dashed Marker & Right Axis Pill
      const lastBar = slice[slice.length - 1];
      const lastX = xForIndex(slice.length - 1);
      const lastY = yForPrice(lastBar.close);

      ctx.strokeStyle = lineColor;
      ctx.globalAlpha = 0.55;
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(lastX, lastY);
      ctx.lineTo(width - rightAxisW, lastY);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.globalAlpha = 1;

      // Live endpoint dot
      ctx.beginPath();
      ctx.arc(lastX, lastY, 4, 0, Math.PI * 2);
      ctx.fillStyle = lineColor;
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = bgChart;
      ctx.stroke();

      // Right axis live price badge
      const priceStr = lastBar.close.toFixed(selectedInstrument.decimals);
      const badgeH = 20;
      const badgeW = rightAxisW - 4;
      const badgeY = Math.max(topPad, Math.min(topPad + plotH - badgeH, lastY - badgeH / 2));

      ctx.fillStyle = cardBg;
      ctx.strokeStyle = lineColor;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(width - rightAxisW + 2, badgeY, badgeW, badgeH, 5);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = textPrimary;
      ctx.font = '600 11px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(priceStr, width - rightAxisW + 2 + badgeW / 2, badgeY + badgeH / 2);

      // Hover Crosshair
      if (hoverIndex !== null && hoverIndex >= 0 && hoverIndex < slice.length && hoverPos) {
        const hx = xForIndex(hoverIndex);
        const hy = yForPrice(slice[hoverIndex].close);

        ctx.strokeStyle = borderMain;
        ctx.lineWidth = 1;
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.moveTo(hx, topPad);
        ctx.lineTo(hx, topPad + plotH);
        ctx.moveTo(leftPad, hy);
        ctx.lineTo(width - rightAxisW, hy);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.beginPath();
        ctx.arc(hx, hy, 4, 0, Math.PI * 2);
        ctx.fillStyle = textPrimary;
        ctx.fill();
      }
    };

    render();
    const ro = new ResizeObserver(render);
    ro.observe(container);
    return () => ro.disconnect();
  }, [
    bars,
    visibleCount,
    panOffset,
    chartStyle,
    timeframe,
    indicators,
    drawings,
    hoverIndex,
    hoverPos,
    selectedInstrument,
    theme,
    mobile,
  ]);

  const getSliceBounds = () => {
    const total = bars.length;
    const count = Math.min(total, visibleCount);
    const endIdx = Math.max(count, total - panOffset);
    const startIdx = Math.max(0, endIdx - count);
    return { startIdx, endIdx, slice: bars.slice(startIdx, endIdx) };
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    if (isDraggingRef.current) {
      const dx = e.clientX - dragStartXRef.current;
      const stepPx = Math.max(3, rect.width / Math.max(20, visibleCount));
      const deltaBars = Math.round(dx / stepPx);
      const maxOffset = Math.max(0, bars.length - visibleCount);
      setPanOffset(Math.max(0, Math.min(maxOffset, dragStartOffsetRef.current + deltaBars)));
      return;
    }

    const { slice } = getSliceBounds();
    if (slice.length < 2) return;
    const leftPad = mobile ? 8 : 16;
    const rightAxisW = mobile ? 56 : 70;
    const plotW = Math.max(40, rect.width - rightAxisW - leftPad - 18);
    const ratio = (x - leftPad) / plotW;
    if (ratio >= 0 && ratio <= 1) {
      const idx = Math.round(ratio * (slice.length - 1));
      setHoverIndex(idx);
      setHoverPos({ x, y });
    } else {
      setHoverIndex(null);
      setHoverPos(null);
    }
  };

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (openMenu !== null) {
      setOpenMenu(null);
    }
    if (drawingMode === "none") return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const y = e.clientY - rect.top;
    const { slice } = getSliceBounds();
    if (slice.length === 0) return;

    let minP = Infinity;
    let maxP = -Infinity;
    for (const b of slice) {
      if (b.low < minP) minP = b.low;
      if (b.high > maxP) maxP = b.high;
    }
    const padRange = (maxP - minP) * 0.14;
    minP -= padRange;
    maxP += padRange;

    const topPad = mobile ? 56 : 52;
    const bottomAxisH = 26;
    const plotH = Math.max(40, rect.height - bottomAxisH - topPad);
    const frac = Math.max(0, Math.min(1, (y - topPad) / plotH));
    const price = maxP - frac * (maxP - minP);

    addDrawing({
      id: `DRW-${Date.now()}`,
      type: drawingMode,
      price,
      label: drawingMode === "alert" ? "Alert" : "Level",
    });
    setDrawingMode("none");
    pushToast({
      title: drawingMode === "alert" ? "Price Alert Line Added" : "Horizontal Level Added",
      description: `${selectedInstrument.shortName} @ ${price.toFixed(selectedInstrument.decimals)}`,
      variant: "gold",
    });
  };

  const hoveredBar = useMemo(() => {
    if (hoverIndex === null) return null;
    const { slice } = getSliceBounds();
    return slice[hoverIndex] ?? null;
  }, [hoverIndex, bars, visibleCount, panOffset]);

  return (
    <div className="flex flex-col flex-1 min-h-0 min-w-0 bg-[var(--bg-main)] relative">
      {/* Main Chart Viewport */}
      <div
        ref={containerRef}
        className={`relative w-full min-h-0 ${
          mobile
            ? expanded
              ? "h-[52vh] min-h-[270px]"
              : "h-[36vh] min-h-[210px] max-h-[300px]"
            : "flex-1"
        }`}
      >
        <canvas
          ref={canvasRef}
          onMouseDown={(e) => {
            isDraggingRef.current = true;
            dragStartXRef.current = e.clientX;
            dragStartOffsetRef.current = panOffset;
          }}
          onMouseUp={() => {
            isDraggingRef.current = false;
          }}
          onMouseLeave={() => {
            isDraggingRef.current = false;
            setHoverIndex(null);
            setHoverPos(null);
          }}
          onMouseMove={handleMouseMove}
          onClick={handleCanvasClick}
          onWheel={(e) => {
            if (e.deltaY < 0) handleZoomIn();
            else handleZoomOut();
          }}
          className={`w-full h-full block ${
            drawingMode !== "none" ? "cursor-crosshair" : "cursor-grab active:cursor-grabbing"
          }`}
        />

        {/* Top-Left Instrument Selector */}
        <div className={`absolute ${mobile ? "top-2 left-2" : "top-3 left-14"}`}>
          <InstrumentSelector compact={mobile} />
        </div>

        {/* Top-Right Scale % + Mobile Expand */}
        <div
          className={`absolute ${
            mobile ? "top-2 right-2" : "top-3 right-3"
          } flex items-center gap-1.5 z-10`}
        >
          <span className="px-2.5 py-1 rounded-lg bg-[var(--bg-card)]/90 border border-[var(--border-main)] font-mono-num text-[11px] font-semibold text-[var(--text-secondary)]">
            {zoomPct}%
          </span>
          {mobile && onToggleExpand && (
            <button
              type="button"
              onClick={onToggleExpand}
              aria-label={expanded ? "Collapse chart" : "Expand chart"}
              className="w-7 h-7 rounded-lg bg-[var(--bg-card)]/90 border border-[var(--border-main)] flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--gold-primary)]"
            >
              {expanded ? (
                <Minimize2 className="w-3.5 h-3.5" />
              ) : (
                <Maximize2 className="w-3.5 h-3.5" />
              )}
            </button>
          )}
        </div>

        {/* Chart Toolbar (Vertical on Desktop, Compact Horizontal on Mobile) */}
        <div
          className={`absolute flex gap-1 p-1 rounded-xl bg-[var(--bg-card)]/95 border border-[var(--border-main)] shadow-md z-20 ${
            mobile ? "top-[54px] left-2 flex-row" : "top-3 left-3 flex-col"
          }`}
        >
          {/* Timeframe */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setOpenMenu(openMenu === "tf" ? null : "tf")}
              title="Timeframe"
              aria-label="Chart timeframe"
              className={`rounded-lg text-[11px] font-bold flex items-center justify-center transition-colors ${
                mobile ? "w-7 h-7" : "w-8 h-8"
              } ${
                openMenu === "tf"
                  ? "bg-[var(--gold-primary)] text-[#111318]"
                  : "bg-[var(--gold-tint)] text-[var(--gold-primary)] hover:bg-[var(--gold-primary)]/25"
              }`}
            >
              {timeframe}
            </button>
            {openMenu === "tf" && (
              <div
                className={`absolute w-24 rounded-xl bg-[var(--bg-card)] border border-[var(--border-main)] shadow-xl p-1 z-30 ${
                  mobile ? "left-0 top-9" : "left-10 top-0"
                }`}
              >
                {(["1T", "1m", "5m", "15m", "1h"] as TimeframeOption[]).map((tf) => (
                  <button
                    key={tf}
                    type="button"
                    onClick={() => {
                      setTimeframe(tf);
                      setOpenMenu(null);
                    }}
                    className={`w-full text-left px-2.5 py-1.5 rounded-lg text-[12px] font-semibold ${
                      timeframe === tf
                        ? "bg-[var(--gold-tint)] text-[var(--gold-primary)]"
                        : "text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]"
                    }`}
                  >
                    {tf}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Chart Style */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setOpenMenu(openMenu === "style" ? null : "style")}
              title="Chart Style"
              aria-label="Chart style"
              className={`rounded-lg flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] transition-colors ${
                mobile ? "w-7 h-7" : "w-8 h-8"
              }`}
            >
              {chartStyle === "candle" ? (
                <CandlestickChart className="w-4 h-4" />
              ) : (
                <LineChart className="w-4 h-4" />
              )}
            </button>
            {openMenu === "style" && (
              <div
                className={`absolute w-36 rounded-xl bg-[var(--bg-card)] border border-[var(--border-main)] shadow-xl p-1 z-30 ${
                  mobile ? "left-0 top-9" : "left-10 top-0"
                }`}
              >
                {(
                  [
                    { id: "area", label: "Area Gold" },
                    { id: "line", label: "Clean Line" },
                    { id: "candle", label: "Candlesticks" },
                  ] as { id: ChartStyle; label: string }[]
                ).map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => {
                      setChartStyle(st.id);
                      if (st.id === "candle" && timeframe === "1T") {
                        setTimeframe("1m");
                      }
                      setOpenMenu(null);
                    }}
                    className={`w-full text-left px-2.5 py-1.5 rounded-lg text-[12px] font-medium ${
                      chartStyle === st.id
                        ? "bg-[var(--gold-tint)] text-[var(--gold-primary)]"
                        : "text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]"
                    }`}
                  >
                    {st.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Indicators */}
          <div className="relative">
            <button
              type="button"
              onClick={() =>
                setOpenMenu(openMenu === "indicators" ? null : "indicators")
              }
              title="Technical Indicators"
              aria-label="Technical indicators"
              className={`rounded-lg flex items-center justify-center transition-colors ${
                mobile ? "w-7 h-7" : "w-8 h-8"
              } ${
                indicators.sma14 || indicators.ema9 || indicators.bollinger
                  ? "text-[var(--gold-primary)] bg-[var(--gold-tint)]"
                  : "text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
              }`}
            >
              <BarChart2 className="w-4 h-4" />
            </button>
            {openMenu === "indicators" && (
              <div
                className={`absolute w-48 rounded-xl bg-[var(--bg-card)] border border-[var(--border-main)] shadow-xl p-1.5 z-30 ${
                  mobile ? "-left-14 top-9" : "left-10 top-0"
                }`}
              >
                <div className="px-2 py-1 text-[11px] font-semibold text-[var(--text-muted)]">
                  Indicators
                </div>
                {(
                  [
                    { key: "sma14", label: "SMA (14)" },
                    { key: "ema9", label: "EMA (9)" },
                    { key: "bollinger", label: "Bollinger Bands (20)" },
                  ] as const
                ).map((ind) => (
                  <button
                    key={ind.key}
                    type="button"
                    onClick={() => toggleIndicator(ind.key)}
                    className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-[12px] text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
                  >
                    <span>{ind.label}</span>
                    <span
                      className={`w-2 h-2 rounded-full ${
                        indicators[ind.key]
                          ? "bg-[var(--gold-primary)]"
                          : "bg-[var(--border-main)]"
                      }`}
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Drawing Tools */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setOpenMenu(openMenu === "draw" ? null : "draw")}
              title="Drawing Tools"
              aria-label="Drawing tools"
              className={`rounded-lg flex items-center justify-center transition-colors ${
                mobile ? "w-7 h-7" : "w-8 h-8"
              } ${
                drawingMode !== "none" || drawings.length > 0
                  ? "text-[var(--gold-primary)] bg-[var(--gold-tint)]"
                  : "text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
              }`}
            >
              <Pencil className="w-4 h-4" />
            </button>
            {openMenu === "draw" && (
              <div
                className={`absolute w-48 rounded-xl bg-[var(--bg-card)] border border-[var(--border-main)] shadow-xl p-1.5 z-30 space-y-0.5 ${
                  mobile ? "-left-24 top-9" : "left-10 top-0"
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    setDrawingMode("horizontal");
                    setOpenMenu(null);
                  }}
                  className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-[12px] text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
                >
                  <Activity className="w-3.5 h-3.5 text-[var(--info)]" />
                  <span>Horizontal Line</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDrawingMode("alert");
                    setOpenMenu(null);
                  }}
                  className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-[12px] text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
                >
                  <Crosshair className="w-3.5 h-3.5 text-[var(--warning)]" />
                  <span>Price Alert Line</span>
                </button>
                {drawings.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      clearDrawings();
                      setOpenMenu(null);
                    }}
                    className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-[12px] text-[var(--danger)] hover:bg-[var(--danger-bg)]"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Clear Drawings ({drawings.length})</span>
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Export CSV */}
          <button
            type="button"
            onClick={handleExportCSV}
            title="Export Tick CSV"
            aria-label="Export tick CSV"
            className={`rounded-lg flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] transition-colors ${
              mobile ? "w-7 h-7" : "w-8 h-8"
            }`}
          >
            <Download className="w-4 h-4" />
          </button>
        </div>

        {/* Bottom-Left Zoom Controls */}
        <div
          className={`absolute ${
            mobile ? "bottom-7 left-2 flex-row" : "bottom-9 left-3 flex-col"
          } flex gap-1 p-1 rounded-xl bg-[var(--bg-card)]/90 border border-[var(--border-main)] shadow-sm z-10`}
        >
          <button
            type="button"
            onClick={handleZoomIn}
            aria-label="Zoom in"
            className="w-7 h-7 rounded-lg flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={handleResetView}
            aria-label="Reset chart zoom and pan"
            className="w-7 h-7 rounded-lg flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--gold-primary)] hover:bg-[var(--bg-elevated)]"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={handleZoomOut}
            aria-label="Zoom out"
            className="w-7 h-7 rounded-lg flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
          >
            <Minus className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Drawing Mode Instruction Banner */}
        {drawingMode !== "none" && (
          <div className="absolute top-3 left-1/2 -translate-x-1/2 px-3 py-1.5 rounded-lg bg-[var(--bg-card)] border border-[var(--gold-primary)] text-[12px] font-medium text-[var(--gold-primary)] shadow-lg z-20 flex items-center gap-2">
            <span>Click chart to place {drawingMode} line</span>
            <button
              type="button"
              onClick={() => setDrawingMode("none")}
              className="text-[var(--text-muted)] hover:text-[var(--text-primary)] underline"
            >
              Cancel
            </button>
          </div>
        )}

        {/* Crosshair Hover Readout */}
        {hoveredBar && hoverPos && !mobile && (
          <div
            style={{
              left: Math.min(hoverPos.x + 12, (containerRef.current?.clientWidth ?? 400) - 180),
              top: Math.max(12, hoverPos.y - 44),
            }}
            className="pointer-events-none absolute px-2.5 py-1.5 rounded-lg bg-[var(--bg-card)]/95 border border-[var(--border-main)] shadow-md font-mono-num text-[11px] z-20"
          >
            <div className="flex items-center gap-2">
              <span className="font-semibold text-[var(--text-primary)]">
                {hoveredBar.close.toFixed(selectedInstrument.decimals)}
              </span>
              <span className="text-[var(--gold-primary)] font-semibold">
                D:{hoveredBar.lastDigit}
              </span>
            </div>
            <div className="text-[10px] text-[var(--text-muted)]">
              {new Date(hoveredBar.epoch).toLocaleTimeString()}
            </div>
          </div>
        )}
      </div>

      {/* 10-Digit Statistical Distribution Strip */}
      <DigitDistribution compact={mobile} />
    </div>
  );
};

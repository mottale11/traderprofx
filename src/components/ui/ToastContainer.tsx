import React from "react";
import { AlertCircle, CheckCircle2, Info, Sparkles, X } from "lucide-react";
import { useTrading } from "../../context/TradingContext";

export const ToastContainer: React.FC = () => {
  const { toasts, dismissToast } = useTrading();

  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="fixed bottom-16 md:bottom-5 right-3 md:right-5 z-50 flex flex-col gap-2 max-w-[340px] w-[calc(100vw-24px)] pointer-events-none"
    >
      {toasts.map((toast) => {
        const styles =
          toast.variant === "success"
            ? "border-[var(--success-border)] bg-[var(--bg-card)] text-[var(--success)]"
            : toast.variant === "danger"
            ? "border-[var(--danger-border)] bg-[var(--bg-card)] text-[var(--danger)]"
            : toast.variant === "gold"
            ? "border-[var(--gold-border)] bg-[var(--bg-card)] text-[var(--gold-primary)]"
            : "border-[var(--border-main)] bg-[var(--bg-card)] text-[var(--info)]";

        const Icon =
          toast.variant === "success"
            ? CheckCircle2
            : toast.variant === "danger"
            ? AlertCircle
            : toast.variant === "gold"
            ? Sparkles
            : Info;

        return (
          <div
            key={toast.id}
            className={`pointer-events-auto flex items-start gap-2.5 p-3 rounded-xl border shadow-xl ${styles}`}
          >
            <Icon className="w-4 h-4 mt-0.5 shrink-0" />
            <div className="flex-1 min-w-0">
              <div className="text-[13px] font-semibold text-[var(--text-primary)]">
                {toast.title}
              </div>
              {toast.description && (
                <div className="text-[12px] text-[var(--text-secondary)] mt-0.5">
                  {toast.description}
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              aria-label="Dismiss notification"
              className="text-[var(--text-muted)] hover:text-[var(--text-primary)] p-0.5"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
};

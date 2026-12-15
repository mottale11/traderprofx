import React from "react";
import { LogOut, X } from "lucide-react";

interface LogoutModalProps {
  open: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

export const LogoutModal: React.FC<LogoutModalProps> = ({
  open,
  onCancel,
  onConfirm,
}) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="logout-modal-title"
    >
      <div className="w-full max-w-sm rounded-xl bg-[var(--bg-card)] border border-[var(--border-main)] p-5 shadow-2xl">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-[var(--danger-bg)] text-[var(--danger)] flex items-center justify-center">
              <LogOut className="w-4 h-4" />
            </div>
            <h2
              id="logout-modal-title"
              className="text-[16px] font-semibold text-[var(--text-primary)]"
            >
              Log out of Traderprofx
            </h2>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Close dialog"
            className="text-[var(--text-muted)] hover:text-[var(--text-primary)] p-1"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-[13px] text-[var(--text-secondary)] mb-5">
          Any running automated trading sequences will be paused. Your account balances and session history remain saved.
        </p>

        <div className="flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2 rounded-lg border border-[var(--border-main)] bg-[var(--bg-elevated)] text-[13px] font-medium text-[var(--text-primary)] hover:bg-[var(--border-main)] transition-colors"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="px-4 py-2 rounded-lg bg-[var(--danger)] hover:bg-[var(--danger-hover)] text-white text-[13px] font-semibold transition-colors"
          >
            Log out
          </button>
        </div>
      </div>
    </div>
  );
};

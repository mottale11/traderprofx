import React from "react";

export const PalOptionLogo: React.FC<{ size?: number; showWordmark?: boolean }> = ({
  size = 32,
  showWordmark = false,
}) => {
  return (
    <div className="inline-flex items-center gap-2.5 shrink-0 select-none">
      <div
        style={{ width: size, height: size }}
        className="rounded-lg bg-[var(--gold-primary)] flex items-center justify-center text-[#111318] shrink-0"
      >
        <svg
          width={Math.round(size * 0.6)}
          height={Math.round(size * 0.6)}
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M4 16L9.5 10.5L13.5 14.5L20 7"
            stroke="#111318"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M15 7H20V12"
            stroke="#111318"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>
      {showWordmark && (
        <span className="text-[16px] font-bold tracking-tight text-[var(--text-primary)] whitespace-nowrap">
          Traderprofx
        </span>
      )}
    </div>
  );
};

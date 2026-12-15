import React from "react";
import { ArrowLeft, Copy, Gift, Share2, Users } from "lucide-react";
import { useTrading } from "../../context/TradingContext";

export const ReferEarnPage: React.FC = () => {
  const { user, setActivePage, pushToast } = useTrading();
  const referralUrl = `https://traderprofx.com/?ref=${user.referralCode}`;

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(referralUrl);
      pushToast({
        title: "Referral Link Copied",
        description: "Share your link to earn 20% IB commission.",
        variant: "gold",
      });
    } catch {
      pushToast({
        title: "Referral Code Ready",
        description: user.referralCode,
        variant: "gold",
      });
    }
  };

  return (
    <div className="flex-1 overflow-y-auto thin-scrollbar p-4 sm:p-6 lg:p-8 pb-24 md:pb-8">
      <div className="max-w-4xl mx-auto space-y-6">
        <div>
          <button
            type="button"
            onClick={() => setActivePage("trade")}
            className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[var(--text-secondary)] hover:text-[var(--gold-primary)] mb-1.5"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Trading Terminal</span>
          </button>
          <h1 className="text-[22px] sm:text-[24px] font-bold text-[var(--text-primary)]">
            Refer & Earn
          </h1>
          <p className="text-[13px] text-[var(--text-secondary)]">
            Invite traders to Traderprofx and earn up to 20% revenue share on Real account turnover.
          </p>
        </div>

        <div className="p-5 rounded-xl bg-[var(--bg-card)] border border-[var(--gold-border)] space-y-4">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-[var(--gold-tint)] text-[var(--gold-primary)] flex items-center justify-center">
              <Gift className="w-5 h-5" />
            </div>
            <div>
              <div className="text-[15px] font-bold text-[var(--text-primary)]">
                Your Partner Referral Link
              </div>
              <div className="text-[12px] text-[var(--text-secondary)]">
                Partner Code: <strong className="font-mono-num text-[var(--gold-primary)]">{user.referralCode}</strong>
              </div>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              readOnly
              value={referralUrl}
              aria-label="Referral link"
              className="flex-1 h-10 px-3.5 rounded-lg bg-[var(--bg-input)] border border-[var(--border-main)] font-mono-num text-[12px] text-[var(--text-primary)]"
            />
            <button
              type="button"
              onClick={copyLink}
              className="inline-flex items-center justify-center gap-2 h-10 px-4 rounded-lg bg-[var(--gold-primary)] hover:bg-[var(--gold-hover)] text-[#111318] text-[13px] font-bold shrink-0"
            >
              <Copy className="w-4 h-4" />
              <span>Copy Link</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="p-4 rounded-xl bg-[var(--bg-card)] border border-[var(--border-main)]">
            <div className="flex items-center gap-2 text-[12px] text-[var(--text-muted)]">
              <Users className="w-4 h-4 text-[var(--gold-primary)]" />
              <span>Invited Traders</span>
            </div>
            <div className="font-mono-num text-[24px] font-bold text-[var(--text-primary)] mt-1">
              14
            </div>
          </div>
          <div className="p-4 rounded-xl bg-[var(--bg-card)] border border-[var(--border-main)]">
            <div className="flex items-center gap-2 text-[12px] text-[var(--text-muted)]">
              <Share2 className="w-4 h-4 text-[var(--success)]" />
              <span>Active Volume</span>
            </div>
            <div className="font-mono-num text-[24px] font-bold text-[var(--text-primary)] mt-1">
              $12,480.00
            </div>
          </div>
          <div className="p-4 rounded-xl bg-[var(--bg-card)] border border-[var(--border-main)]">
            <div className="text-[12px] text-[var(--text-muted)]">Commission Earned</div>
            <div className="font-mono-num text-[24px] font-bold text-[var(--success)] mt-1">
              $249.60
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

import React, { useState } from "react";
import { ArrowLeft, CheckCircle2, KeyRound, Shield, Sliders, User } from "lucide-react";
import { useTrading } from "../../context/TradingContext";
import { LanguageCode } from "../../types/trading";

type SettingsTab = "personal" | "security" | "verification" | "preferences";

export const SettingsPage: React.FC = () => {
  const {
    user,
    updateUser,
    theme,
    setTheme,
    soundEnabled,
    toggleSound,
    language,
    setLanguage,
    setActivePage,
    pushToast,
  } = useTrading();

  const [tab, setTab] = useState<SettingsTab>("personal");
  const [name, setName] = useState(user.name);
  const [email, setEmail] = useState(user.email);
  const [country, setCountry] = useState(user.country);
  const [phone, setPhone] = useState(user.phone);

  const handleSavePersonal = (e: React.FormEvent) => {
    e.preventDefault();
    const parts = email.split("@");
    const masked =
      parts.length === 2
        ? `${parts[0].slice(0, 2)}***${parts[0].slice(-2)}@${parts[1]}`
        : user.maskedEmail;
    updateUser({ name, email, maskedEmail: masked, country, phone });
    pushToast({
      title: "Profile Updated",
      description: "Personal account details have been saved.",
      variant: "success",
    });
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
            Profile & Account Settings
          </h1>
          <p className="text-[13px] text-[var(--text-secondary)]">
            Manage personal details, security authentication, verification, and terminal preferences.
          </p>
        </div>

        {/* Settings Tabs */}
        <div className="flex flex-wrap gap-1.5 p-1 rounded-xl bg-[var(--bg-input)] border border-[var(--border-main)]">
          {(
            [
              { id: "personal", label: "Personal Details", icon: <User className="w-3.5 h-3.5" /> },
              { id: "security", label: "Security & 2FA", icon: <KeyRound className="w-3.5 h-3.5" /> },
              { id: "verification", label: "Verification", icon: <Shield className="w-3.5 h-3.5" /> },
              { id: "preferences", label: "Preferences", icon: <Sliders className="w-3.5 h-3.5" /> },
            ] as { id: SettingsTab; label: string; icon: React.ReactNode }[]
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-[12px] font-semibold transition-colors ${
                tab === item.id
                  ? "bg-[var(--gold-primary)] text-[#111318]"
                  : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              {item.icon}
              <span>{item.label}</span>
            </button>
          ))}
        </div>

        {tab === "personal" && (
          <form
            onSubmit={handleSavePersonal}
            className="p-5 rounded-xl bg-[var(--bg-card)] border border-[var(--border-main)] space-y-4"
          >
            <div className="flex items-center gap-3 pb-4 border-b border-[var(--border-subtle)]">
              <div className="w-12 h-12 rounded-full bg-[var(--gold-primary)] text-[#111318] font-bold text-[18px] flex items-center justify-center">
                {name.slice(0, 1).toUpperCase()}
              </div>
              <div>
                <div className="text-[15px] font-bold text-[var(--text-primary)]">
                  {user.name}
                </div>
                <div className="text-[12px] text-[var(--text-muted)]">
                  {user.maskedEmail} · KYC {user.kycStatus}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-[12px] font-medium text-[var(--text-secondary)] mb-1">
                  Display Name
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg bg-[var(--bg-input)] border border-[var(--border-main)] text-[13px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--gold-primary)]"
                />
              </div>
              <div>
                <label className="block text-[12px] font-medium text-[var(--text-secondary)] mb-1">
                  Email Address
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg bg-[var(--bg-input)] border border-[var(--border-main)] text-[13px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--gold-primary)]"
                />
              </div>
              <div>
                <label className="block text-[12px] font-medium text-[var(--text-secondary)] mb-1">
                  Country of Residence
                </label>
                <input
                  type="text"
                  value={country}
                  onChange={(e) => setCountry(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg bg-[var(--bg-input)] border border-[var(--border-main)] text-[13px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--gold-primary)]"
                />
              </div>
              <div>
                <label className="block text-[12px] font-medium text-[var(--text-secondary)] mb-1">
                  Phone Number
                </label>
                <input
                  type="text"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg bg-[var(--bg-input)] border border-[var(--border-main)] text-[13px] text-[var(--text-primary)] focus:outline-none focus:border-[var(--gold-primary)]"
                />
              </div>
            </div>

            <button
              type="submit"
              className="px-5 h-10 rounded-lg bg-[var(--gold-primary)] hover:bg-[var(--gold-hover)] text-[#111318] text-[13px] font-bold transition-colors"
            >
              Save Changes
            </button>
          </form>
        )}

        {tab === "security" && (
          <div className="p-5 rounded-xl bg-[var(--bg-card)] border border-[var(--border-main)] space-y-4">
            <div className="flex items-center justify-between p-3.5 rounded-xl bg-[var(--bg-input)] border border-[var(--border-subtle)]">
              <div>
                <div className="text-[14px] font-semibold text-[var(--text-primary)]">
                  Two-Factor Authentication (2FA)
                </div>
                <div className="text-[12px] text-[var(--text-secondary)]">
                  Require authenticator code on login and withdrawals.
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  updateUser({ twoFactorEnabled: !user.twoFactorEnabled });
                  pushToast({
                    title: !user.twoFactorEnabled ? "2FA Enabled" : "2FA Disabled",
                    variant: !user.twoFactorEnabled ? "success" : "info",
                  });
                }}
                className={`px-3.5 py-1.5 rounded-lg text-[12px] font-semibold ${
                  user.twoFactorEnabled
                    ? "bg-[var(--success-bg)] text-[var(--success)] border border-[var(--success-border)]"
                    : "bg-[var(--bg-elevated)] text-[var(--text-secondary)] border border-[var(--border-main)]"
                }`}
              >
                {user.twoFactorEnabled ? "Enabled" : "Enable"}
              </button>
            </div>

            <div className="p-3.5 rounded-xl bg-[var(--bg-input)] border border-[var(--border-subtle)] space-y-3">
              <div className="text-[14px] font-semibold text-[var(--text-primary)]">
                Change Account Password
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="password"
                  placeholder="Current password"
                  className="h-10 px-3 rounded-lg bg-[var(--bg-card)] border border-[var(--border-main)] text-[13px] text-[var(--text-primary)]"
                />
                <input
                  type="password"
                  placeholder="New password"
                  className="h-10 px-3 rounded-lg bg-[var(--bg-card)] border border-[var(--border-main)] text-[13px] text-[var(--text-primary)]"
                />
              </div>
              <button
                type="button"
                onClick={() =>
                  pushToast({
                    title: "Password Reset Email Sent",
                    description: `Verification link dispatched to ${user.maskedEmail}`,
                    variant: "gold",
                  })
                }
                className="px-4 h-9 rounded-lg border border-[var(--gold-border)] bg-[var(--gold-tint)] text-[var(--gold-primary)] text-[12px] font-semibold"
              >
                Update Password
              </button>
            </div>
          </div>
        )}

        {tab === "verification" && (
          <div className="p-5 rounded-xl bg-[var(--bg-card)] border border-[var(--border-main)] space-y-4">
            <div className="flex items-center gap-3 p-4 rounded-xl bg-[var(--success-bg)] border border-[var(--success-border)]">
              <CheckCircle2 className="w-5 h-5 text-[var(--success)] shrink-0" />
              <div>
                <div className="text-[14px] font-bold text-[var(--text-primary)]">
                  Identity & Address Verified
                </div>
                <div className="text-[12px] text-[var(--text-secondary)]">
                  Tier 2 KYC active — full Real account deposit and $25,000 daily withdrawal limits unlocked.
                </div>
              </div>
            </div>
          </div>
        )}

        {tab === "preferences" && (
          <div className="p-5 rounded-xl bg-[var(--bg-card)] border border-[var(--border-main)] space-y-4">
            <div className="flex items-center justify-between py-2 border-b border-[var(--border-subtle)]">
              <div>
                <div className="text-[14px] font-semibold text-[var(--text-primary)]">
                  Appearance Theme
                </div>
                <div className="text-[12px] text-[var(--text-secondary)]">
                  Midnight Gold dark mode is recommended for extended terminal sessions.
                </div>
              </div>
              <div className="inline-flex p-1 rounded-lg bg-[var(--bg-input)] border border-[var(--border-main)]">
                {(["dark", "light"] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setTheme(m)}
                    className={`px-3 py-1 rounded-md text-[12px] font-semibold capitalize ${
                      theme === m
                        ? "bg-[var(--gold-primary)] text-[#111318]"
                        : "text-[var(--text-secondary)]"
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between py-2 border-b border-[var(--border-subtle)]">
              <div>
                <div className="text-[14px] font-semibold text-[var(--text-primary)]">
                  Trading Audio Feedback
                </div>
                <div className="text-[12px] text-[var(--text-secondary)]">
                  Play subtle audio cues on order placement and contract settlement.
                </div>
              </div>
              <button
                type="button"
                onClick={toggleSound}
                className={`px-3.5 py-1.5 rounded-lg text-[12px] font-semibold ${
                  soundEnabled
                    ? "bg-[var(--gold-tint)] text-[var(--gold-primary)] border border-[var(--gold-border)]"
                    : "bg-[var(--bg-input)] text-[var(--text-secondary)] border border-[var(--border-main)]"
                }`}
              >
                {soundEnabled ? "Sound On" : "Muted"}
              </button>
            </div>

            <div className="flex items-center justify-between py-2">
              <div>
                <div className="text-[14px] font-semibold text-[var(--text-primary)]">
                  Interface Language
                </div>
                <div className="text-[12px] text-[var(--text-secondary)]">
                  Select your preferred terminal language.
                </div>
              </div>
              <select
                aria-label="Language"
                value={language}
                onChange={(e) => setLanguage(e.target.value as LanguageCode)}
                className="h-9 px-3 rounded-lg bg-[var(--bg-input)] border border-[var(--border-main)] text-[13px] font-semibold text-[var(--text-primary)]"
              >
                <option value="EN">GB English (EN)</option>
                <option value="FR">Français (FR)</option>
                <option value="ES">Español (ES)</option>
                <option value="DE">Deutsch (DE)</option>
              </select>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

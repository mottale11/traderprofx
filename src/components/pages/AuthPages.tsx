import React, { useEffect, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Eye,
  EyeOff,
  LockKeyhole,
  Mail,
  ShieldCheck,
  User,
} from "lucide-react";
import { useTrading } from "../../context/TradingContext";
import { isSupabaseConfigured, supabase } from "../../services/supabase/client";
import { PalOptionLogo } from "../ui/PalOptionLogo";

type AuthMode = "login" | "signup";

interface AuthPagesProps {
  mode: AuthMode;
}

export const AuthPages: React.FC<AuthPagesProps> = ({ mode }) => {
  const { updateUser, theme, toggleTheme } = useTrading();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [remember, setRemember] = useState(true);
  const [agree, setAgree] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const goTo = (path: "/login" | "/signup" | "/") => {
    window.history.pushState({}, "", path);
    window.dispatchEvent(new PopStateEvent("popstate"));
  };

  useEffect(() => {
    const client = supabase;
    if (!isSupabaseConfigured || !client) return;
    let active = true;
    client.auth.getSession().then(({ data }) => {
      if (active && data.session) goTo("/");
    });
    return () => {
      active = false;
    };
  }, []);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError("");
    setNotice("");

    if (!email.trim() || !password) {
      setError("Enter your email address and password.");
      return;
    }

    if (mode === "signup") {
      if (!fullName.trim()) {
        setError("Enter your full name.");
        return;
      }
      if (password.length < 8) {
        setError("Password must contain at least 8 characters.");
        return;
      }
      if (password !== confirmPassword) {
        setError("Passwords do not match.");
        return;
      }
      if (!agree) {
        setError("Accept the Terms of Service and Privacy Policy to continue.");
        return;
      }
    }

    setSubmitting(true);
    try {
      if (!isSupabaseConfigured || !supabase) {
        setError("Database authentication is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.");
        return;
      }

      if (mode === "signup") {
        const { data, error: signUpError } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            data: {
              full_name: fullName.trim(),
              currency: "USD",
            },
          },
        });
        if (signUpError) throw signUpError;

        if (data.session) {
          updateUser({ name: fullName.trim(), email: email.trim() });
          goTo("/");
        } else {
          setNotice("Account created. Check your email to confirm your address before signing in.");
        }
      } else {
        const { data, error: signInError } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (signInError) throw signInError;
        if (!data.user) throw new Error("Sign-in did not return a user session.");

        const profileName =
          (data.user.user_metadata?.full_name as string | undefined) ||
          data.user.email?.split("@")[0] ||
          "Trader";
        updateUser({ name: profileName, email: data.user.email ?? email.trim() });
        goTo("/");
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Authentication failed.");
    } finally {
      setSubmitting(false);
    }
  };

  const passwordRules = [
    { label: "8+ characters", passed: password.length >= 8 },
    { label: "Uppercase & lowercase", passed: /[a-z]/.test(password) && /[A-Z]/.test(password) },
    { label: "Number", passed: /\d/.test(password) },
  ];

  const resetPassword = async () => {
    setError("");
    setNotice("");
    if (!email.trim()) {
      setError("Enter your email address first.");
      return;
    }
    if (!isSupabaseConfigured || !supabase) {
      setNotice("Password reset is available after Supabase is configured.");
      return;
    }
    const { error: resetError } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/login`,
    });
    if (resetError) {
      setError(resetError.message);
    } else {
      setNotice("Password reset instructions were sent to your email.");
    }
  };

  return (
    <main className="min-h-screen bg-[var(--bg-main)] text-[var(--text-primary)]">
      <div className="mx-auto flex min-h-screen max-w-7xl">
        <section className="relative hidden w-[44%] flex-col justify-between overflow-hidden border-r border-[var(--border-main)] bg-[var(--bg-secondary)] p-10 lg:flex">
          <button type="button" onClick={() => goTo("/")} className="inline-flex items-center gap-2 text-[12px] font-semibold text-[var(--text-secondary)] hover:text-[var(--gold-primary)]">
            <ArrowLeft className="h-4 w-4" />
            Back to Traderprofx
          </button>
          <div className="max-w-sm">
            <div className="mb-6 flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--gold-tint)] text-[var(--gold-primary)]">
              <ShieldCheck className="h-6 w-6" />
            </div>
            <h2 className="text-[30px] font-bold leading-tight tracking-tight">
              Trade with precision. Manage with confidence.
            </h2>
            <p className="mt-4 text-[14px] leading-relaxed text-[var(--text-secondary)]">
              Access live synthetic markets, risk controls, wallet activity, and professional execution tools in one secure account.
            </p>
          </div>
          <div className="flex items-center gap-3 text-[11px] text-[var(--text-muted)]">
            <span>256-bit secure authentication</span>
            <span aria-hidden="true">·</span>
            <span>24/7 market access</span>
          </div>
        </section>

        <section className="flex flex-1 items-center justify-center px-4 py-8 sm:px-8">
          <div className="w-full max-w-[420px]">
            <div className="mb-8 flex items-center justify-between lg:hidden">
              <button type="button" onClick={() => goTo("/")} aria-label="Back to Traderprofx">
                <PalOptionLogo size={34} showWordmark />
              </button>
              <button type="button" onClick={toggleTheme} className="rounded-lg border border-[var(--border-main)] px-3 py-2 text-[11px]">
                {theme === "dark" ? "Light" : "Dark"}
              </button>
            </div>

            <div className="mb-7">
              <p className="mb-2 text-[11px] font-bold uppercase tracking-[0.16em] text-[var(--gold-primary)]">
                {mode === "login" ? "Welcome back" : "Create account"}
              </p>
              <h1 className="text-[26px] font-bold tracking-tight">
                {mode === "login" ? "Sign in to Traderprofx" : "Start trading with Traderprofx"}
              </h1>
              <p className="mt-2 text-[13px] text-[var(--text-secondary)]">
                {mode === "login"
                  ? "Enter your account details to continue."
                  : "Create your customer account in less than a minute."}
              </p>
            </div>

            <form onSubmit={submit} className="space-y-4">
              {mode === "signup" && (
                <label className="block">
                  <span className="mb-1.5 block text-[12px] font-semibold">Full name</span>
                  <div className="relative">
                    <User className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
                    <input value={fullName} onChange={(event) => setFullName(event.target.value)} autoComplete="name" placeholder="Enter your full name" className="h-11 w-full rounded-lg border border-[var(--border-main)] bg-[var(--bg-card)] pl-10 pr-3 text-[13px] outline-none focus:border-[var(--gold-primary)]" />
                  </div>
                </label>
              )}

              <label className="block">
                <span className="mb-1.5 block text-[12px] font-semibold">Email address</span>
                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
                  <input type="email" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="email" placeholder="name@example.com" className="h-11 w-full rounded-lg border border-[var(--border-main)] bg-[var(--bg-card)] pl-10 pr-3 text-[13px] outline-none focus:border-[var(--gold-primary)]" />
                </div>
              </label>

              <label className="block">
                <span className="mb-1.5 block text-[12px] font-semibold">Password</span>
                <div className="relative">
                  <LockKeyhole className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
                  <input type={showPassword ? "text" : "password"} value={password} onChange={(event) => setPassword(event.target.value)} autoComplete={mode === "login" ? "current-password" : "new-password"} placeholder="Enter your password" className="h-11 w-full rounded-lg border border-[var(--border-main)] bg-[var(--bg-card)] pl-10 pr-10 text-[13px] outline-none focus:border-[var(--gold-primary)]" />
                  <button type="button" onClick={() => setShowPassword((value) => !value)} aria-label={showPassword ? "Hide password" : "Show password"} className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]">
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </label>

              {mode === "signup" && (
                <>
                  <label className="block">
                    <span className="mb-1.5 block text-[12px] font-semibold">Confirm password</span>
                    <input type={showPassword ? "text" : "password"} value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} autoComplete="new-password" placeholder="Re-enter your password" className="h-11 w-full rounded-lg border border-[var(--border-main)] bg-[var(--bg-card)] px-3 text-[13px] outline-none focus:border-[var(--gold-primary)]" />
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {passwordRules.map((rule) => (
                      <div key={rule.label} className={`rounded-lg border px-2 py-2 text-[9px] ${rule.passed ? "border-[var(--success-border)] bg-[var(--success-bg)] text-[var(--success)]" : "border-[var(--border-subtle)] text-[var(--text-muted)]"}`}>
                        <div className="flex items-center gap-1"><Check className={`h-3 w-3 ${rule.passed ? "opacity-100" : "opacity-30"}`} /><span>{rule.label}</span></div>
                      </div>
                    ))}
                  </div>
                  <label className="flex items-start gap-2 text-[11px] text-[var(--text-secondary)]">
                    <input type="checkbox" checked={agree} onChange={(event) => setAgree(event.target.checked)} className="mt-0.5 accent-[var(--gold-primary)]" />
                    <span>I agree to the Terms of Service and Privacy Policy.</span>
                  </label>
                </>
              )}

              {mode === "login" && (
                <div className="flex items-center justify-between text-[11px]">
                  <label className="flex items-center gap-2 text-[var(--text-secondary)]">
                    <input type="checkbox" checked={remember} onChange={(event) => setRemember(event.target.checked)} className="accent-[var(--gold-primary)]" />
                    Remember me
                  </label>
                  <button type="button" onClick={resetPassword} className="font-semibold text-[var(--gold-primary)]">Forgot password?</button>
                </div>
              )}

              {error && <div role="alert" className="rounded-lg border border-[var(--danger-border)] bg-[var(--danger-bg)] px-3 py-2.5 text-[12px] text-[var(--danger)]">{error}</div>}
              {notice && <div className="rounded-lg border border-[var(--success-border)] bg-[var(--success-bg)] px-3 py-2.5 text-[12px] text-[var(--success)]">{notice}</div>}

              <button type="submit" disabled={submitting} className="flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-[var(--gold-primary)] text-[13px] font-bold text-[#111318] disabled:opacity-60">
                {submitting ? "Please wait..." : mode === "login" ? "Sign in" : "Create account"}
                {!submitting && <ArrowRight className="h-4 w-4" />}
              </button>
            </form>

            <p className="mt-6 text-center text-[12px] text-[var(--text-secondary)]">
              {mode === "login" ? "New to Traderprofx?" : "Already have an account?"}{" "}
              <button type="button" onClick={() => goTo(mode === "login" ? "/signup" : "/login")} className="font-bold text-[var(--gold-primary)]">
                {mode === "login" ? "Create account" : "Sign in"}
              </button>
            </p>
          </div>
        </section>
      </div>
    </main>
  );
};

export const AdminLoginPage: React.FC<{ onAuthenticated: () => void }> = ({ onAuthenticated }) => {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const client = supabase;
    if (!isSupabaseConfigured || !client) return;
    let active = true;
    client.auth.getSession().then(async ({ data }) => {
      const session = data.session;
      if (!session || !active) return;
      const { data: admin } = await client
        .from("admin_users")
        .select("id")
        .eq("user_id", session.user.id)
        .eq("is_active", true)
        .maybeSingle();
      if (admin && active) onAuthenticated();
    });
    return () => {
      active = false;
    };
  }, [onAuthenticated]);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError("");
    if (!email.trim() || !password) {
      setError("Enter your administrator email and password.");
      return;
    }

    setSubmitting(true);
    try {
      if (!isSupabaseConfigured || !supabase) {
        setError("Supabase is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY, then configure an administrator account.");
        return;
      }

      const { data, error: signInError } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (signInError) throw signInError;
      if (!data.user) throw new Error("Administrator sign-in did not create a session.");

      const { data: admin, error: adminError } = await supabase
        .from("admin_users")
        .select("id,role,is_active")
        .eq("user_id", data.user.id)
        .eq("is_active", true)
        .maybeSingle();

      if (adminError) throw adminError;
      if (!admin) {
        await supabase.auth.signOut();
        throw new Error("This account does not have administrator access.");
      }

      onAuthenticated();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Administrator sign-in failed.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="min-h-screen bg-[var(--bg-main)] text-[var(--text-primary)]">
      <div className="mx-auto flex min-h-screen max-w-6xl items-center justify-center px-4 py-8">
        <div className="grid w-full max-w-[920px] overflow-hidden rounded-2xl border border-[var(--border-main)] bg-[var(--bg-card)] shadow-2xl lg:grid-cols-[1fr_1fr]">
          <section className="hidden flex-col justify-between border-r border-[var(--border-main)] bg-[var(--bg-secondary)] p-8 lg:flex">
            <PalOptionLogo size={34} showWordmark />
            <div>
              <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--gold-tint)] text-[var(--gold-primary)]">
                <ShieldCheck className="h-6 w-6" />
              </div>
              <h2 className="text-[28px] font-bold leading-tight">Administrator Console</h2>
              <p className="mt-3 max-w-sm text-[13px] leading-relaxed text-[var(--text-secondary)]">
                Securely manage users, payments, withdrawals, trades, reports, and platform settings.
              </p>
            </div>
            <p className="text-[10px] uppercase tracking-[0.14em] text-[var(--text-muted)]">Authorized personnel only</p>
          </section>

          <section className="flex min-h-[520px] items-center p-6 sm:p-10">
            <div className="w-full">
              <div className="mb-8 flex items-center justify-between lg:hidden">
                <PalOptionLogo size={32} showWordmark />
              </div>
              <p className="mb-2 text-[11px] font-bold uppercase tracking-[0.16em] text-[var(--gold-primary)]">Admin access</p>
              <h1 className="text-[24px] font-bold">Sign in to the console</h1>
              <p className="mt-2 text-[12px] text-[var(--text-secondary)]">Use an approved administrator account.</p>

              <form onSubmit={submit} className="mt-7 space-y-4">
                <label className="block">
                  <span className="mb-1.5 block text-[12px] font-semibold">Administrator email</span>
                  <div className="relative">
                    <Mail className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
                    <input type="email" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="username" placeholder="admin@traderprofx.com" className="h-11 w-full rounded-lg border border-[var(--border-main)] bg-[var(--bg-input)] pl-10 pr-3 text-[13px] outline-none focus:border-[var(--gold-primary)]" />
                  </div>
                </label>

                <label className="block">
                  <span className="mb-1.5 block text-[12px] font-semibold">Password</span>
                  <div className="relative">
                    <LockKeyhole className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
                    <input type={showPassword ? "text" : "password"} value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="current-password" placeholder="Enter your password" className="h-11 w-full rounded-lg border border-[var(--border-main)] bg-[var(--bg-input)] pl-10 pr-10 text-[13px] outline-none focus:border-[var(--gold-primary)]" />
                    <button type="button" onClick={() => setShowPassword((value) => !value)} aria-label={showPassword ? "Hide password" : "Show password"} className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]">
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </label>

                {error && <div role="alert" className="rounded-lg border border-[var(--danger-border)] bg-[var(--danger-bg)] px-3 py-2.5 text-[12px] text-[var(--danger)]">{error}</div>}

                <button type="submit" disabled={submitting} className="flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-[var(--gold-primary)] text-[13px] font-bold text-[#111318] disabled:opacity-60">
                  {submitting ? "Verifying..." : "Sign in"}
                  {!submitting && <ArrowRight className="h-4 w-4" />}
                </button>
              </form>

              <div className="mt-6 text-center">
                <button type="button" onClick={() => { window.history.pushState({}, "", "/"); window.dispatchEvent(new PopStateEvent("popstate")); }} className="text-[11px] font-semibold text-[var(--text-secondary)] hover:text-[var(--gold-primary)]">
                  Return to trading platform
                </button>
              </div>
            </div>
          </section>
        </div>
      </div>
    </main>
  );
};

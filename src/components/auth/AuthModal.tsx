"use client";

import { useState, useEffect } from "react";
import { X, Lock, Mail, User, Sparkles, Loader2, AlertCircle, ArrowLeft, CheckCircle2, Clock } from "lucide-react";
import { useCinnoirStore } from "@/store/useCinnoirStore";

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultMode?: "login" | "signup";
}

export default function AuthModal({
  isOpen,
  onClose,
  defaultMode = "login",
}: AuthModalProps) {
  const [mode, setMode] = useState<"login" | "signup" | "recover">(defaultMode);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [username, setUsername] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isRateLimit, setIsRateLimit] = useState(false);
  const [showResend, setShowResend] = useState(false);
  const [resending, setResending] = useState(false);
  const [recoverSent, setRecoverSent] = useState(false);

  const { showToast, userRatings, watchlist, setCurrentUser, checkAuth } = useCinnoirStore();

  if (!isOpen) return null;

  const handleEnterPersonalVault = async () => {
    setLoading(true);
    setErrorMessage(null);
    try {
      const res = await fetch("/api/auth/personal-session", { method: "POST" });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to activate personal vault");
      }
      const username = data.profile?.username || data.user?.email?.split("@")[0] || "sahil360";
      const displayName = data.profile?.display_name || "Sahil Rathod";
      const avatarUrl = data.profile?.avatar_url || "";
      setCurrentUser({
        id: data.user.id,
        email: data.user.email,
        username,
        displayName,
        avatarUrl,
      });
      showToast("Personal Vault Activated", `Welcome to your private cinema archive, ${displayName}.`, "gold");
      onClose();
      checkAuth();
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : "Failed to activate personal vault");
    } finally {
      setLoading(false);
    }
  };

  const handleResendConfirmation = async () => {
    if (!email) {
      setErrorMessage("Please enter your email address to resend confirmation.");
      return;
    }
    setResending(true);
    setErrorMessage(null);
    try {
      const res = await fetch("/api/auth/resend-confirmation", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (res.status === 429 || data.isRateLimit) {
          setIsRateLimit(true);
        }
        throw new Error(data.error || "Failed to resend confirmation.");
      }
      showToast("Email Dispatched", "A fresh verification link has been sent to your inbox.", "gold");
      setShowResend(false);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to resend confirmation.";
      setErrorMessage(message);
    } finally {
      setResending(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setIsRateLimit(false);
    setShowResend(false);
    setLoading(true);

    try {
      if (mode === "recover") {
        const res = await fetch("/api/auth/recover", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Recovery request failed");
        setRecoverSent(true);
        return;
      }

      const endpoint = mode === "signup" ? "/api/auth/signup" : "/api/auth/login";
      const payload =
        mode === "signup"
          ? { email, password, username, displayName: displayName || username }
          : { email, password };

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();

      if (!res.ok) {
        const isRate =
          res.status === 429 ||
          data.isRateLimit === true ||
          data.error?.toLowerCase().includes("rate limit") ||
          data.error?.toLowerCase().includes("over_email_send_rate_limit");
        if (isRate) {
          setIsRateLimit(true);
        }
        if (data.needsEmailConfirmation || data.code === "email_not_confirmed") {
          setShowResend(true);
        }
        throw new Error(data.error || "Authentication request failed");
      }

      if (mode === "signup" && (!data.session || data.needsEmailConfirmation)) {
        showToast(
          "Confirmation Required",
          "Passport registered! Please check your email to verify before signing in.",
          "gold"
        );
        setMode("login");
        setShowResend(true);
        setErrorMessage("Verification email dispatched to your inbox. Please click the link to activate your passport, then sign in.");
        return;
      }

      const resolvedUsername =
        data.profile?.username ||
        data.user?.user_metadata?.username ||
        data.user?.email?.split("@")[0] ||
        "curator";
      const resolvedDisplayName =
        data.profile?.displayName ||
        data.profile?.display_name ||
        data.user?.user_metadata?.display_name ||
        resolvedUsername;
      const resolvedAvatarUrl =
        data.profile?.avatarUrl ||
        data.profile?.avatar_url ||
        data.user?.user_metadata?.avatar_url ||
        "";

      useCinnoirStore.getState().setCurrentUser({
        id: data.user.id,
        email: data.user.email,
        username: resolvedUsername,
        displayName: resolvedDisplayName,
        avatarUrl: resolvedAvatarUrl,
      });

      showToast(
        mode === "signup" ? "Welcome to CINNOIR" : "Welcome Back",
        mode === "signup"
          ? "Your cinephile passport has been created."
          : "Logged in successfully to your cinema vault.",
        "gold"
      );

      // Trigger background local store migration if user has ratings or watchlist
      if (
        (userRatings && Object.keys(userRatings).length > 0) ||
        (watchlist && Object.keys(watchlist).length > 0)
      ) {
        fetch("/api/user/migrate-local-store", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ userRatings, watchlist }),
        }).catch(() => {});
      }

      onClose();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Authentication error occurred";
      const isRate =
        message.toLowerCase().includes("rate limit") ||
        message.toLowerCase().includes("over_email_send_rate_limit");
      if (isRate) {
        setIsRateLimit(true);
      }
      setErrorMessage(message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-fade-in"
      role="dialog"
      aria-modal="true"
    >
      <div className="relative w-full max-w-md rounded-2xl bg-[#111114] border border-[#C5A46D]/30 shadow-[0_20px_60px_rgba(0,0,0,0.9)] overflow-hidden">
        {/* Top ambient aura */}
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-48 h-1 bg-[#C5A46D] shadow-[0_0_30px_#C5A46D]" />

        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-2 rounded-lg text-[#77777F] hover:text-[#EDEAE3] hover:bg-white/5 transition-colors cursor-pointer"
          aria-label="Close authentication modal"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="p-6 sm:p-8 space-y-6">
          {/* Header */}
          <div className="text-center space-y-1.5">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#C5A46D]/10 border border-[#C5A46D]/20 text-[#C5A46D] text-[11px] font-mono tracking-wider mb-1">
              <Sparkles className="w-3 h-3" />
              <span>CURATOR PASSPORT</span>
            </div>
            <h2 className="font-cinzel text-2xl font-bold tracking-wider text-[#EDEAE3]">
              {mode === "recover"
                ? "Recover Password"
                : mode === "signup"
                ? "Join the Society"
                : "Welcome Back"}
            </h2>
            <p className="text-xs text-[#77777F] max-w-xs mx-auto">
              {mode === "recover"
                ? "Enter your email address to receive password reset instructions."
                : mode === "signup"
                ? "Create your personal cinema journal and join an intimate circle of film curators."
                : "Enter your credentials to unlock your private cinema archive."}
            </p>
          </div>

          {/* Primary 1-Click Personal Vault Access */}
          {mode !== "recover" && (
            <div className="space-y-3">
              <button
                type="button"
                onClick={handleEnterPersonalVault}
                disabled={loading}
                className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-[#C5A46D] to-[#DFCA9F] text-[#09090B] font-cinzel text-xs font-bold uppercase tracking-widest shadow-[0_0_25px_rgba(197,164,109,0.35)] hover:opacity-95 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                <Sparkles className="w-4 h-4 fill-current" />
                <span>{loading ? "Activating Vault..." : "Enter Personal Curator Vault"}</span>
              </button>

              <div className="relative flex py-1 items-center">
                <div className="flex-grow border-t border-white/8" />
                <span className="flex-shrink mx-3 text-[10px] font-mono text-[#77777F] uppercase tracking-wider">
                  or sign in with password
                </span>
                <div className="flex-grow border-t border-white/8" />
              </div>
            </div>
          )}

          {/* Mode Switcher Tabs */}
          {mode !== "recover" ? (
            <div className="grid grid-cols-2 p-1 rounded-xl bg-[#09090B] border border-white/6 text-xs">
              <button
                type="button"
                onClick={() => {
                  setMode("login");
                  setErrorMessage(null);
                }}
                className={`py-2 rounded-lg font-medium transition-all ${
                  mode === "login"
                    ? "bg-[#17171B] text-[#C5A46D] shadow-sm"
                    : "text-[#77777F] hover:text-[#EDEAE3]"
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode("signup");
                  setErrorMessage(null);
                }}
                className={`py-2 rounded-lg font-medium transition-all ${
                  mode === "signup"
                    ? "bg-[#17171B] text-[#C5A46D] shadow-sm"
                    : "text-[#77777F] hover:text-[#EDEAE3]"
                }`}
              >
                Create Account
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => {
                setMode("login");
                setErrorMessage(null);
                setRecoverSent(false);
              }}
              className="inline-flex items-center gap-1.5 text-xs text-[#C5A46D] hover:underline"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Sign In</span>
            </button>
          )}

          {/* Rate Limit Notice */}
          {errorMessage && isRateLimit && (
            <div className="p-4 rounded-xl bg-[#1A1410] border border-[#C5A46D]/40 text-xs space-y-2.5 text-[#DFCA9F] animate-fade-in">
              <div className="flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 shrink-0 text-[#C5A46D] mt-0.5" />
                <div className="space-y-1">
                  <p className="font-semibold text-[#DFCA9F] uppercase tracking-wider text-[11px]">
                    Built-In Email Quota Reached (2 emails/hr)
                  </p>
                  <p className="text-[11px] leading-relaxed text-[#DFCA9F]/80">
                    Supabase built-in mailer allows 2 emails per hour project-wide. Until custom SMTP (e.g. Brevo or Gmail App Password) is configured by the admin, verification emails cannot be dispatched.
                  </p>
                </div>
              </div>
              <p className="pt-2 border-t border-[#C5A46D]/20 text-[10px] text-[#DFCA9F]/60">
                You can sign in immediately using an existing confirmed curator account.
              </p>
            </div>
          )}

          {/* Standard Error Message */}
          {errorMessage && !isRateLimit && (
            <div className="p-3.5 rounded-xl bg-red-950/40 border border-red-500/30 text-xs text-red-200 animate-fade-in space-y-2">
              <div className="flex items-center gap-2.5">
                <AlertCircle className="w-4 h-4 shrink-0 text-red-400" />
                <span>{errorMessage}</span>
              </div>
              {showResend && (
                <div className="pt-1.5 border-t border-red-500/20 flex justify-end">
                  <button
                    type="button"
                    onClick={handleResendConfirmation}
                    disabled={resending}
                    className="text-[11px] text-[#C5A46D] hover:underline cursor-pointer font-medium disabled:opacity-50"
                  >
                    {resending ? "Dispatching..." : "Resend Verification Link"}
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Recovery Success */}
          {mode === "recover" && recoverSent ? (
            <div className="p-4 rounded-xl bg-emerald-950/30 border border-emerald-800/40 text-center space-y-2">
              <CheckCircle2 className="w-8 h-8 text-[#C5A46D] mx-auto" />
              <p className="font-cinzel text-xs font-semibold text-[#EDEAE3]">
                Check Your Inbox
              </p>
              <p className="text-[11px] text-[#77777F]">
                If an account matches {email}, a recovery link has been dispatched.
              </p>
            </div>
          ) : (
            /* Form */
            <form onSubmit={handleSubmit} className="space-y-4">
              {mode === "signup" && (
                <>
                  <div className="space-y-1.5">
                    <label className="text-[11px] uppercase tracking-wider font-semibold text-[#77777F]">
                      Username
                    </label>
                    <div className="relative">
                      <User className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#77777F]" />
                      <input
                        type="text"
                        required
                        placeholder="e.g. tarkovsky99"
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#09090B] border border-white/8 text-sm text-[#EDEAE3] placeholder:text-[#55555B] focus:outline-none focus:border-[#C5A46D]/60 transition-colors"
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-[11px] uppercase tracking-wider font-semibold text-[#77777F]">
                      Curator Display Name
                    </label>
                    <div className="relative">
                      <User className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#77777F]" />
                      <input
                        type="text"
                        placeholder="e.g. Andrei Tarkovsky"
                        value={displayName}
                        onChange={(e) => setDisplayName(e.target.value)}
                        className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#09090B] border border-white/8 text-sm text-[#EDEAE3] placeholder:text-[#55555B] focus:outline-none focus:border-[#C5A46D]/60 transition-colors"
                      />
                    </div>
                  </div>
                </>
              )}

              <div className="space-y-1.5">
                <label className="text-[11px] uppercase tracking-wider font-semibold text-[#77777F]">
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#77777F]" />
                  <input
                    type="email"
                    required
                    placeholder="cinephile@domain.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#09090B] border border-white/8 text-sm text-[#EDEAE3] placeholder:text-[#55555B] focus:outline-none focus:border-[#C5A46D]/60 transition-colors"
                  />
                </div>
              </div>

              {mode !== "recover" && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="text-[11px] uppercase tracking-wider font-semibold text-[#77777F]">
                      Password
                    </label>
                    {mode === "login" && (
                      <button
                        type="button"
                        onClick={() => {
                          setMode("recover");
                          setErrorMessage(null);
                        }}
                        className="text-[11px] text-[#C5A46D] hover:underline cursor-pointer"
                      >
                        Forgot password?
                      </button>
                    )}
                  </div>
                  <div className="relative">
                    <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#77777F]" />
                    <input
                      type="password"
                      required
                      placeholder="••••••••••••"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#09090B] border border-white/8 text-sm text-[#EDEAE3] placeholder:text-[#55555B] focus:outline-none focus:border-[#C5A46D]/60 transition-colors"
                    />
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full mt-2 py-3 rounded-xl bg-gradient-to-r from-[#C5A46D] to-[#9E804E] text-[#09090B] font-semibold text-xs uppercase tracking-widest hover:brightness-110 active:scale-[0.99] transition-all flex items-center justify-center gap-2 shadow-[0_4px_20px_rgba(197,164,109,0.25)] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
              >
                {loading && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>
                  {mode === "recover"
                    ? "Send Reset Link"
                    : mode === "login"
                    ? "Enter the Archive"
                    : "Create Account"}
                </span>
              </button>
            </form>
          )}

          {/* Privacy Note */}
          <p className="text-[10px] text-center text-[#55555B] leading-relaxed">
            By accessing CINNOIR you agree to the community guidelines and client vault privacy protocol. Zero advertising trackers.
          </p>
        </div>
      </div>
    </div>
  );
}

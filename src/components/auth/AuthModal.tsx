"use client";

import { useState } from "react";
import { X, Lock, Mail, User, Sparkles, Loader2, AlertCircle } from "lucide-react";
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
  const [mode, setMode] = useState<"login" | "signup">(defaultMode);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [username, setUsername] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const { showToast, userRatings, watchlist } = useCinnoirStore();

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setLoading(true);

    try {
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
        throw new Error(data.error || "Authentication request failed");
      }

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
      // Refresh page to re-run server auth state
      window.location.reload();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Authentication error occurred";
      setErrorMessage(message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-fade-in"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-md rounded-2xl bg-[#121215] border border-white/10 shadow-[0_20px_60px_rgba(0,0,0,0.8)] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Gold Accent Border */}
        <div className="h-1 w-full bg-gradient-to-r from-transparent via-[#C5A46D] to-transparent" />

        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-1.5 rounded-lg text-[#77777F] hover:text-[#EDEAE3] hover:bg-white/5 transition-colors"
          aria-label="Close dialog"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="p-6 sm:p-8 space-y-6">
          {/* Header */}
          <div className="text-center space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#C5A46D]/10 border border-[#C5A46D]/20 text-[#C5A46D] text-[10px] font-semibold tracking-widest uppercase mb-1">
              <Sparkles className="w-3 h-3" />
              <span>CINNOIR VAULT</span>
            </div>
            <h2 className="font-cinzel text-2xl font-bold tracking-wider text-[#EDEAE3]">
              {mode === "login" ? "ACCESS YOUR CANON" : "BEGIN YOUR ODYSSEY"}
            </h2>
            <p className="text-xs text-[#77777F]">
              {mode === "login"
                ? "Enter your credentials to manage your cinema journal and ratings."
                : "Create a public or private profile to track cinema and join the community."}
            </p>
          </div>

          {/* Mode Switcher Tabs */}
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

          {/* Error Message */}
          {errorMessage && (
            <div className="flex items-center gap-2.5 p-3 rounded-xl bg-red-950/40 border border-red-500/30 text-xs text-red-200">
              <AlertCircle className="w-4 h-4 shrink-0 text-red-400" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Form */}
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
                    Display Name (Optional)
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Andrei T."
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-xl bg-[#09090B] border border-white/8 text-sm text-[#EDEAE3] placeholder:text-[#55555B] focus:outline-none focus:border-[#C5A46D]/60 transition-colors"
                  />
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

            <div className="space-y-1.5">
              <label className="text-[11px] uppercase tracking-wider font-semibold text-[#77777F]">
                Password
              </label>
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

            <button
              type="submit"
              disabled={loading}
              className="w-full mt-2 py-3 rounded-xl bg-gradient-to-r from-[#C5A46D] to-[#9E804E] text-[#09090B] font-semibold text-xs uppercase tracking-widest hover:brightness-110 active:scale-[0.99] transition-all flex items-center justify-center gap-2 shadow-[0_4px_20px_rgba(197,164,109,0.25)] disabled:opacity-50"
            >
              {loading && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>{mode === "login" ? "Enter the Archive" : "Create Account"}</span>
            </button>
          </form>

          {/* Privacy Note */}
          <p className="text-[10px] text-center text-[#55555B] leading-relaxed">
            By accessing CINNOIR you agree to the community guidelines and client vault privacy protocol. Zero advertising trackers.
          </p>
        </div>
      </div>
    </div>
  );
}

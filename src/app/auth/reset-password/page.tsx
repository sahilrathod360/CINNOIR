"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Lock, Sparkles, Loader2, AlertCircle, CheckCircle2 } from "lucide-react";

export default function ResetPasswordPage() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (password.length < 8) {
      setError("Password must be at least 8 characters");
      return;
    }

    if (password !== confirmPassword) {
      setError("Passwords do not match");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to update password");
      }

      setSuccess(true);
      setTimeout(() => {
        router.push("/");
      }, 2500);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "An error occurred";
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[80vh] flex items-center justify-center px-4 py-16">
      <div className="w-full max-w-md rounded-2xl bg-gradient-to-b from-[#17171B] to-[#0D0D11] border border-[#C5A46D]/30 p-6 sm:p-8 shadow-[0_10px_40px_rgba(0,0,0,0.8)] relative">
        <div className="flex flex-col items-center text-center mb-6">
          <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-[#1E1E24] to-[#121216] border border-[#C5A46D]/50 flex items-center justify-center text-[#C5A46D] shadow-[0_0_20px_rgba(197,164,109,0.2)] mb-3">
            <Lock className="w-6 h-6" />
          </div>
          <h1 className="font-cinzel text-xl sm:text-2xl font-bold text-[#EDEAE3] tracking-wide">
            Reset Password
          </h1>
          <p className="text-xs text-[#77777F] mt-1 max-w-xs">
            Create a new, secure password for your CINNOIR curator passport.
          </p>
        </div>

        {error && (
          <div className="mb-4 p-3 rounded-lg bg-red-950/40 border border-red-800/50 flex items-start gap-2.5 text-xs text-red-300">
            <AlertCircle className="w-4 h-4 shrink-0 text-red-400 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {success ? (
          <div className="p-6 rounded-xl bg-emerald-950/30 border border-emerald-800/40 text-center space-y-3">
            <CheckCircle2 className="w-10 h-10 text-[#C5A46D] mx-auto animate-bounce" />
            <p className="font-cinzel text-sm font-semibold text-[#EDEAE3]">
              Password Updated Successfully
            </p>
            <p className="text-xs text-[#77777F]">
              Redirecting you to the home cinema vault...
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-[#EDEAE3]/80 mb-1.5">
                New Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#77777F]" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 8 characters"
                  className="w-full pl-9 pr-3 py-2.5 rounded-lg bg-[#0E0E12] border border-white/10 text-xs text-[#EDEAE3] placeholder-[#55555F] focus:outline-none focus:border-[#C5A46D] transition-colors"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#EDEAE3]/80 mb-1.5">
                Confirm New Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#77777F]" />
                <input
                  type="password"
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter your new password"
                  className="w-full pl-9 pr-3 py-2.5 rounded-lg bg-[#0E0E12] border border-white/10 text-xs text-[#EDEAE3] placeholder-[#55555F] focus:outline-none focus:border-[#C5A46D] transition-colors"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 mt-2 rounded-lg bg-[#C5A46D] hover:bg-[#d8b87d] text-[#09090B] font-semibold text-xs tracking-wide transition-all shadow-[0_0_15px_rgba(197,164,109,0.25)] flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Updating Password...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Update Password</span>
                </>
              )}
            </button>
          </form>
        )}

        <div className="mt-6 text-center">
          <Link
            href="/"
            className="text-xs text-[#77777F] hover:text-[#C5A46D] transition-colors"
          >
            ← Return to CINNOIR Home
          </Link>
        </div>
      </div>
    </div>
  );
}

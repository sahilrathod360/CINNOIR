"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import {
  X,
  Lock,
  Mail,
  User,
  Eye,
  EyeOff,
  Loader2,
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Search,
  Check,
  Upload,
} from "lucide-react";
import { useCinnoirStore } from "@/store/useCinnoirStore";
import CinnoirWordmark from "@/components/brand/CinnoirWordmark";
import MediaImage from "@/components/media/MediaImage";
import { MediaItem } from "@/types";

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultMode?: "login" | "signup";
}

const ONBOARDING_GENRES = [
  "Thriller",
  "Crime",
  "Drama",
  "Mystery",
  "Science Fiction",
  "Horror",
  "Action",
  "Romance",
  "Comedy",
];

export default function AuthModal(props: AuthModalProps) {
  return props.isOpen ? <AuthForm key={props.defaultMode} {...props} /> : null;
}

function AuthForm({
  onClose,
  defaultMode = "login",
}: AuthModalProps) {
  const [mode, setMode] = useState<"login" | "signup" | "recover" | "onboarding">(defaultMode);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [username, setUsername] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isRateLimit, setIsRateLimit] = useState(false);
  const [showResend, setShowResend] = useState(false);
  const [resending, setResending] = useState(false);
  const [recoverSent, setRecoverSent] = useState(false);

  // New-user optional onboarding state (Steps 1-4)
  const [onboardingStep, setOnboardingStep] = useState<1 | 2 | 3 | 4>(1);
  const [usernameAvailable, setUsernameAvailable] = useState<boolean | null>(null);
  const [selectedGenres, setSelectedGenres] = useState<string[]>([]);
  const [preferredLang, setPreferredLang] = useState("en");
  const [preferredFormat, setPreferredFormat] = useState<"all" | "movie" | "tv">("all");
  const [favSearchQuery, setFavSearchQuery] = useState("");
  const [favSearchResults, setFavSearchResults] = useState<MediaItem[]>([]);
  const [favSearching, setFavSearching] = useState(false);
  const [selectedFavMovies, setSelectedFavMovies] = useState<MediaItem[]>([]);
  const [selectedFavTv, setSelectedFavTv] = useState<MediaItem[]>([]);
  const [savingOnboarding, setSavingOnboarding] = useState(false);

  const { showToast, checkAuth, updateProfile, updateSettings } = useCinnoirStore();


  useEffect(() => {
    if (mode !== "onboarding" || onboardingStep !== 1) return;
    const clean = username.trim().toLowerCase();
    if (clean.length < 3) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      fetch(`/api/profiles/check-username?username=${encodeURIComponent(clean)}`, { signal: AbortSignal.any([controller.signal, AbortSignal.timeout(10000)]), cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (!controller.signal.aborted && typeof d?.available === "boolean") setUsernameAvailable(d.available);
        })
        .catch(() => {});
    }, 300);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [username, mode, onboardingStep]);

  useEffect(() => {
    if (mode !== "onboarding" || onboardingStep !== 3) return;
    const q = favSearchQuery.trim();
    if (q.length < 2) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      setFavSearching(true);
      fetch(`/api/media/search?query=${encodeURIComponent(q)}&type=all`, {
        signal: AbortSignal.any([controller.signal, AbortSignal.timeout(10000)]),
      })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          const list = Array.isArray(d?.results) ? d.results.slice(0, 8) : [];
          if (!controller.signal.aborted) setFavSearchResults(list);
        })
        .catch(() => {})
        .finally(() => {
          if (!controller.signal.aborted) setFavSearching(false);
        });
    }, 300);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [favSearchQuery, mode, onboardingStep]);

  const handleResendConfirmation = async () => {
    if (!email) {
      setErrorMessage("Enter your email address to resend confirmation.");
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
        if (res.status === 429 || data.isRateLimit) setIsRateLimit(true);
        throw new Error(data.error || "Failed to resend confirmation.");
      }
      showToast("Verification Sent", "Check your inbox for the verification link.", "gold");
      setShowResend(false);
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : "Failed to resend confirmation.");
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
        if (!res.ok) throw new Error(data.error || "Recovery request failed.");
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
          data.error?.toLowerCase().includes("rate limit");
        if (isRate) setIsRateLimit(true);
        if (data.needsEmailConfirmation || data.code === "email_not_confirmed") {
          setShowResend(true);
        }
        throw new Error(data.error || "Authentication failed.");
      }

      if (mode === "signup" && (!data.session || data.needsEmailConfirmation)) {
        showToast(
          "Check Your Email",
          "Account created. Verify your email address before signing in.",
          "gold"
        );
        setMode("login");
        setShowResend(true);
        setErrorMessage("Verification email sent. Confirm your email, then sign in.");
        return;
      }

      await checkAuth(true);

      if (mode === "signup") {
        setOnboardingStep(1);
        setMode("onboarding");
        return;
      }

      showToast("Welcome Back", "Signed in to your CINNOIR account.", "gold");
      onClose();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Authentication error.";
      if (msg.toLowerCase().includes("rate limit")) setIsRateLimit(true);
      setErrorMessage(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleFinishOnboarding = async () => {
    setSavingOnboarding(true);
    try {
      const favMovieIds = selectedFavMovies.map((m) => m.id).slice(0, 4);
      const favTvIds = selectedFavTv.map((t) => t.id).slice(0, 4);

      updateProfile({
        username: username.trim() || undefined,
        displayName: displayName.trim() || undefined,
        favoriteGenres: selectedGenres,
        favoriteMovieIds: favMovieIds,
        favoriteTVIds: favTvIds,
      });
      updateSettings("playback", {
        preferredLanguage: preferredLang,
        defaultContentType: preferredFormat,
      });

      await Promise.all([
        fetch("/api/profiles/me", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            username: username.trim() || undefined,
            displayName: displayName.trim() || undefined,
            favoriteGenres: selectedGenres,
            favoriteMovieIds: favMovieIds,
            favoriteTVIds: favTvIds,
          }),
        }),
        fetch("/api/user/settings", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            preferredLanguage: preferredLang,
            defaultContentType: preferredFormat,
          }),
        }),
      ]);

      showToast("Setup Complete", "Your CINNOIR taste profile is ready.", "gold");
      onClose();
    } catch {
      onClose();
    } finally {
      setSavingOnboarding(false);
    }
  };

  const toggleFavSelection = (item: MediaItem) => {
    if (item.type === "tv") {
      const exists = selectedFavTv.some((x) => x.id === item.id);
      if (exists) {
        setSelectedFavTv((p) => p.filter((x) => x.id !== item.id));
      } else if (selectedFavTv.length < 4) {
        setSelectedFavTv((p) => [...p, item]);
      }
    } else {
      const exists = selectedFavMovies.some((x) => x.id === item.id);
      if (exists) {
        setSelectedFavMovies((p) => p.filter((x) => x.id !== item.id));
      } else if (selectedFavMovies.length < 4) {
        setSelectedFavMovies((p) => [...p, item]);
      }
    }
  };

  return (
    <div
      className="fixed inset-0 z-[120] flex items-end sm:items-center justify-center sm:p-4 bg-black/85 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-label="CINNOIR Authentication"
      onClick={onClose}
    >
      <div
        className="relative w-full sm:max-w-3xl max-h-[92vh] rounded-t-2xl sm:rounded-xl bg-[#111214] border border-white/10 overflow-hidden grid grid-cols-1 md:grid-cols-12 text-[#E4E5E7]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Left Cinematic Brand Panel (Desktop) */}
        <div className="hidden md:flex md:col-span-5 relative flex-col justify-between p-7 bg-gradient-to-br from-[#08090A] via-[#120A0D] to-[#230B10] border-r border-white/[0.08]">
          <div>
            <CinnoirWordmark size="md" />
          </div>
          <div className="space-y-2">
            <p className="text-lg font-semibold text-[#E4E5E7] leading-snug">
              Your private cinema archive and taste sanctuary.
            </p>
            <p className="text-xs text-[#92979E] leading-relaxed">
              Log films, rate individual seasons, discover hidden gems, and keep your viewing history under your control.
            </p>
          </div>
          <p className="text-[11px] font-mono text-[#92979E]/70">
            Obsidian · Carbon · Blood Red
          </p>
        </div>

        {/* Right Form / Onboarding Panel */}
        <div className="md:col-span-7 p-6 sm:p-8 overflow-y-auto max-h-[92vh] relative">
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="absolute top-4 right-4 p-1.5 rounded-lg text-[#92979E] hover:text-[#E4E5E7] hover:bg-[#181A1E] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>

          {mode === "onboarding" ? (
            /* 4-Step Optional New-User Onboarding */
            <div className="space-y-5 pt-1">
              <div className="flex items-center justify-between pr-8">
                <div>
                  <p className="text-[11px] font-mono uppercase tracking-wider text-[#92979E]">
                    Step {onboardingStep} of 4 · Optional Setup
                  </p>
                  <h2 className="text-lg font-semibold text-[#E4E5E7]">
                    {onboardingStep === 1 && "Personalise your profile"}
                    {onboardingStep === 2 && "Pick your core tastes"}
                    {onboardingStep === 3 && "Select favourite films & shows"}
                    {onboardingStep === 4 && "Optional Letterboxd import"}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  className="text-xs text-[#92979E] hover:text-[#E4E5E7] cursor-pointer"
                >
                  Skip all
                </button>
              </div>

              {onboardingStep === 1 && (
                <div className="space-y-3">
                  <div className="space-y-1">
                    <label htmlFor="onb-username" className="text-xs text-[#92979E] block">
                      Username
                    </label>
                    <input
                      id="onb-username"
                      type="text"
                      value={username}
                      onChange={(e) => { setUsernameAvailable(null); setUsername(e.target.value); }}
                      className="w-full px-3 py-2.5 rounded-lg bg-[#08090A] border border-white/[0.08] text-sm text-[#E4E5E7]"
                    />
                    {usernameAvailable === false && (
                      <p className="text-[11px] text-[#A62633]">Username is already taken.</p>
                    )}
                    {usernameAvailable === true && (
                      <p className="text-[11px] text-emerald-400">Username is available.</p>
                    )}
                  </div>
                  <div className="space-y-1">
                    <label htmlFor="onb-display" className="text-xs text-[#92979E] block">
                      Display Name
                    </label>
                    <input
                      id="onb-display"
                      type="text"
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      className="w-full px-3 py-2.5 rounded-lg bg-[#08090A] border border-white/[0.08] text-sm text-[#E4E5E7]"
                    />
                  </div>
                </div>
              )}

              {onboardingStep === 2 && (
                <div className="space-y-4">
                  <div className="space-y-2">
                    <span className="text-xs text-[#92979E] block">Favourite Genres</span>
                    <div className="flex flex-wrap gap-1.5">
                      {ONBOARDING_GENRES.map((g) => {
                        const active = selectedGenres.includes(g);
                        return (
                          <button
                            key={g}
                            type="button"
                            onClick={() =>
                              setSelectedGenres((p) =>
                                active ? p.filter((x) => x !== g) : [...p, g]
                              )
                            }
                            className={`px-2.5 py-1 rounded-md text-xs border cursor-pointer ${
                              active
                                ? "bg-[#791B24] border-[#A62633] text-white"
                                : "bg-[#08090A] border-white/[0.08] text-[#92979E]"
                            }`}
                          >
                            {g}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-xs text-[#92979E] block">Preferred Language</label>
                      <select
                        value={preferredLang}
                        onChange={(e) => setPreferredLang(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg bg-[#08090A] border border-white/[0.08] text-xs text-[#E4E5E7]"
                      >
                        <option value="en">English</option>
                        <option value="hi">Hindi</option>
                        <option value="ta">Tamil</option>
                        <option value="ko">Korean</option>
                        <option value="ja">Japanese</option>
                      </select>
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs text-[#92979E] block">Primary Interest</label>
                      <select
                        value={preferredFormat}
                        onChange={(e) => setPreferredFormat(e.target.value as typeof preferredFormat)}
                        className="w-full px-3 py-2 rounded-lg bg-[#08090A] border border-white/[0.08] text-xs text-[#E4E5E7]"
                      >
                        <option value="all">Movies &amp; TV</option>
                        <option value="movie">Movies First</option>
                        <option value="tv">TV Shows First</option>
                      </select>
                    </div>
                  </div>
                </div>
              )}

              {onboardingStep === 3 && (
                <div className="space-y-3">
                  <p className="text-xs text-[#92979E]">
                    Selected favourites improve recommendations without marking titles as watched.
                  </p>
                  <div className="relative">
                    <Search className="w-4 h-4 text-[#92979E] absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={favSearchQuery}
                      onChange={(e) => { setFavSearching(false); setFavSearchResults([]); setFavSearchQuery(e.target.value); }}
                      placeholder="Search movies or TV shows..."
                      className="w-full pl-9 pr-3 py-2 rounded-lg bg-[#08090A] border border-white/[0.08] text-xs text-[#E4E5E7]"
                    />
                  </div>
                  {favSearching && (
                    <p className="text-xs text-[#92979E]">Searching TMDB catalogue...</p>
                  )}
                  <div className="grid grid-cols-2 gap-2 max-h-48 overflow-y-auto">
                    {favSearchResults.map((item) => {
                      const picked =
                        selectedFavMovies.some((x) => x.id === item.id) ||
                        selectedFavTv.some((x) => x.id === item.id);
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => toggleFavSelection(item)}
                          className={`flex items-center gap-2 p-2 rounded-lg border text-left cursor-pointer ${
                            picked
                              ? "bg-[#1A0E11] border-[#A62633]"
                              : "bg-[#08090A] border-white/[0.06]"
                          }`}
                        >
                          <div className="relative w-8 aspect-[2/3] rounded overflow-hidden shrink-0 bg-[#181A1E]">
                            <MediaImage src={item.posterUrl} alt={item.title} fill sizes="32px" className="object-cover" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-medium text-[#E4E5E7] truncate">{item.title}</p>
                            <p className="text-[10px] text-[#92979E] uppercase">{item.type}</p>
                          </div>
                          {picked && <Check className="w-3.5 h-3.5 text-[#A62633] shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {onboardingStep === 4 && (
                <div className="space-y-4">
                  <p className="text-xs text-[#92979E] leading-relaxed">
                    Already track films on Letterboxd? You can import your CSV/ZIP archive from your Profile Library anytime.
                  </p>
                  <Link
                    href="/profile?tab=library&import=true"
                    onClick={handleFinishOnboarding}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#181A1E] border border-white/[0.08] text-xs font-medium text-[#E4E5E7]"
                  >
                    <Upload className="w-3.5 h-3.5 text-[#A62633]" />
                    <span>Open Letterboxd Importer</span>
                  </Link>
                </div>
              )}

              <div className="flex items-center justify-between pt-3 border-t border-white/[0.08]">
                {onboardingStep > 1 ? (
                  <button
                    type="button"
                    onClick={() => setOnboardingStep((step) => step === 4 ? 3 : step === 3 ? 2 : 1)}
                    className="px-3 py-2 text-xs text-[#92979E] hover:text-[#E4E5E7] cursor-pointer"
                  >
                    Back
                  </button>
                ) : (
                  <span />
                )}
                {onboardingStep < 4 ? (
                  <button
                    type="button"
                    onClick={() => setOnboardingStep((step) => step === 1 ? 2 : step === 2 ? 3 : 4)}
                    className="px-4 py-2 rounded-lg bg-[#791B24] hover:bg-[#8E202B] text-white text-xs font-semibold cursor-pointer"
                  >
                    Continue
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={savingOnboarding}
                    onClick={handleFinishOnboarding}
                    className="px-4 py-2 rounded-lg bg-[#791B24] hover:bg-[#8E202B] text-white text-xs font-semibold cursor-pointer"
                  >
                    {savingOnboarding ? "Finishing..." : "Enter CINNOIR"}
                  </button>
                )}
              </div>
            </div>
          ) : (
            /* Login / Signup / Forgot Password */
            <div className="space-y-5">
              <div className="md:hidden pb-1">
                <CinnoirWordmark size="sm" />
              </div>

              <div>
                <h2 className="text-xl font-semibold text-[#E4E5E7]">
                  {mode === "login" && "Sign in to CINNOIR"}
                  {mode === "signup" && "Create your CINNOIR account"}
                  {mode === "recover" && "Reset your password"}
                </h2>
                <p className="text-xs text-[#92979E] mt-1">
                  {mode === "login" && "Access your watched library, ratings, and personalised picks."}
                  {mode === "signup" && "Start tracking films, TV seasons, and your taste profile."}
                  {mode === "recover" && "Enter your account email to receive a reset link."}
                </p>
              </div>

              {errorMessage && (
                <div className="p-3 rounded-lg bg-[#241114] border border-[#A62633]/40 text-xs text-[#E4E5E7] flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 text-[#A62633] shrink-0 mt-0.5" />
                  <div className="space-y-1.5">
                    <p>{errorMessage}</p>
                    {showResend && (
                      <button
                        type="button"
                        onClick={handleResendConfirmation}
                        disabled={resending}
                        className="underline text-[#E4E5E7] font-medium cursor-pointer"
                      >
                        {resending ? "Sending..." : "Resend verification email"}
                      </button>
                    )}
                    {isRateLimit && (
                      <p className="text-[11px] text-[#92979E]">
                        Please wait a few minutes before retrying.
                      </p>
                    )}
                  </div>
                </div>
              )}

              {recoverSent ? (
                <div className="p-4 rounded-lg bg-[#142019] border border-emerald-500/30 space-y-2 text-xs">
                  <div className="flex items-center gap-2 text-emerald-300 font-medium">
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Reset instructions dispatched</span>
                  </div>
                  <p className="text-[#92979E]">
                    If an account exists for {email}, a password reset link has been sent.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setRecoverSent(false);
                      setMode("login");
                    }}
                    className="text-[#E4E5E7] underline cursor-pointer"
                  >
                    Back to Sign In
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-3.5">
                  {mode === "signup" && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label htmlFor="auth-username" className="text-xs text-[#92979E] block">
                          Username
                        </label>
                        <div className="relative">
                          <User className="w-4 h-4 text-[#92979E] absolute left-3 top-1/2 -translate-y-1/2" />
                          <input
                            id="auth-username"
                            type="text"
                            required
                            autoComplete="username"
                            value={username}
                            onChange={(e) => { setUsernameAvailable(null); setUsername(e.target.value); }}
                            placeholder="cinephile"
                            className="w-full pl-9 pr-3 py-2.5 rounded-lg bg-[#08090A] border border-white/[0.08] text-sm text-[#E4E5E7] focus:outline-none focus:border-white/25"
                          />
                        </div>
                      </div>
                      <div className="space-y-1">
                        <label htmlFor="auth-displayname" className="text-xs text-[#92979E] block">
                          Display Name
                        </label>
                        <input
                          id="auth-displayname"
                          type="text"
                          autoComplete="name"
                          value={displayName}
                          onChange={(e) => setDisplayName(e.target.value)}
                          placeholder="Your Name"
                          className="w-full px-3 py-2.5 rounded-lg bg-[#08090A] border border-white/[0.08] text-sm text-[#E4E5E7] focus:outline-none focus:border-white/25"
                        />
                      </div>
                    </div>
                  )}

                  <div className="space-y-1">
                    <label htmlFor="auth-email" className="text-xs text-[#92979E] block">
                      Email Address
                    </label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-[#92979E] absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        id="auth-email"
                        type="email"
                        required
                        autoComplete="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="you@example.com"
                        className="w-full pl-9 pr-3 py-2.5 rounded-lg bg-[#08090A] border border-white/[0.08] text-sm text-[#E4E5E7] focus:outline-none focus:border-white/25"
                      />
                    </div>
                  </div>

                  {mode !== "recover" && (
                    <div className="space-y-1">
                      <div className="flex items-center justify-between">
                        <label htmlFor="auth-password" className="text-xs text-[#92979E] block">
                          Password
                        </label>
                        {mode === "login" && (
                          <button
                            type="button"
                            onClick={() => {
                              setErrorMessage(null);
                              setMode("recover");
                            }}
                            className="text-[11px] text-[#92979E] hover:text-[#E4E5E7] cursor-pointer"
                          >
                            Forgot password?
                          </button>
                        )}
                      </div>
                      <div className="relative">
                        <Lock className="w-4 h-4 text-[#92979E] absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          id="auth-password"
                          type={showPassword ? "text" : "password"}
                          required
                          minLength={6}
                          autoComplete={mode === "signup" ? "new-password" : "current-password"}
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder="••••••••"
                          className="w-full pl-9 pr-10 py-2.5 rounded-lg bg-[#08090A] border border-white/[0.08] text-sm text-[#E4E5E7] focus:outline-none focus:border-white/25"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((p) => !p)}
                          aria-label={showPassword ? "Hide password" : "Show password"}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-[#92979E] hover:text-[#E4E5E7] cursor-pointer"
                        >
                          {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full py-2.5 rounded-lg bg-[#791B24] hover:bg-[#8E202B] text-white text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 transition-colors"
                  >
                    {loading && <Loader2 className="w-4 h-4 animate-spin" />}
                    <span>
                      {mode === "login" && (loading ? "Signing in..." : "Sign In")}
                      {mode === "signup" && (loading ? "Creating account..." : "Create Account")}
                      {mode === "recover" && (loading ? "Sending..." : "Send Reset Link")}
                    </span>
                  </button>
                </form>
              )}

              <div className="pt-3 border-t border-white/[0.08] flex items-center justify-between text-xs text-[#92979E]">
                {mode === "recover" ? (
                  <button
                    type="button"
                    onClick={() => {
                      setErrorMessage(null);
                      setMode("login");
                    }}
                    className="inline-flex items-center gap-1 text-[#E4E5E7] hover:underline cursor-pointer"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>Back to Sign In</span>
                  </button>
                ) : mode === "login" ? (
                  <>
                    <span>New to CINNOIR?</span>
                    <button
                      type="button"
                      onClick={() => {
                        setErrorMessage(null);
                        setMode("signup");
                      }}
                      className="text-[#E4E5E7] font-medium hover:underline cursor-pointer"
                    >
                      Create an account
                    </button>
                  </>
                ) : (
                  <>
                    <span>Already have an account?</span>
                    <button
                      type="button"
                      onClick={() => {
                        setErrorMessage(null);
                        setMode("login");
                      }}
                      className="text-[#E4E5E7] font-medium hover:underline cursor-pointer"
                    >
                      Sign in
                    </button>
                  </>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

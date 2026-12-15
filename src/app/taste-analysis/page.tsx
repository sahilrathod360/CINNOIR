"use client";

import { useState, useMemo, useEffect } from "react";
import Link from "next/link";
import {
  Sparkles,
  Brain,
  ShieldCheck,
  Star,
  AlertCircle,
  HelpCircle,
  BarChart3,
  ArrowRight,
  RefreshCw,
  Bookmark,
  Check,
} from "lucide-react";
import { useCinnoirStore } from "@/store/useCinnoirStore";
import { useHydrated } from "@/hooks/useHydrated";
import { mediaMatchKey } from "@/lib/mediaIdentity";
import { TasteProfile, PersonalizedRecommendation } from "@/types";
import MediaImage from "@/components/media/MediaImage";
import { CentralTasteEngine, TasteDNA2Output } from "@/services/centralTasteEngine";

const INTERVIEW_QUESTIONS = [
  {
    id: "psychologicalVsEmotional",
    title: "1. Psychological Complexity vs Emotional Storytelling",
    question: "When selecting cinema, what intellectual or visceral experience do you primarily seek?",
    options: [
      { value: "psychological", label: "Cerebral Complexity", desc: "Mind-bending puzzle boxes, moral ambiguity, unreliable narrators." },
      { value: "emotional", label: "Emotional Resonance", desc: "Profound human vulnerability, deep catharsis, relational stakes." },
      { value: "balanced", label: "Equilibrium", desc: "Rich character psychology grounded in intricate narrative architecture." },
    ],
  },
  {
    id: "unpredictableEndings",
    title: "2. Narrative Conclusions & Twists",
    question: "How critical are subversive, unexpected endings to your satisfaction?",
    options: [
      { value: "essential", label: "Essential Twists", desc: "I crave shocking paradigm shifts that force me to re-evaluate the entire story." },
      { value: "preferred", label: "Measured Mystery", desc: "I enjoy unexpected turns, but only when organically earned by character actions." },
      { value: "indifferent", label: "Inevitable Arcs", desc: "I prefer inevitable, tragic, or quiet conclusions over gimmicky final twists." },
    ],
  },
  {
    id: "pacingPreference",
    title: "3. Narrative Pacing Rhythm",
    question: "Which tempo allows you to immerse most deeply into a film or television work?",
    options: [
      { value: "slow_burn", label: "Atmospheric Slow-Burn", desc: "Deliberate framing, lingering silence, tension built layer-by-layer." },
      { value: "fast_paced", label: "Kinetic Momentum", desc: "Rapid exposition, high urgency, relentless escalation without dead space." },
      { value: "moderate", label: "Dynamic Rhythm", desc: "Pulsing tempo that alternates quiet introspection with sudden bursts of impact." },
    ],
  },
  {
    id: "crimeVsSciFi",
    title: "4. Grounded Realism vs Speculative Fiction",
    question: "Between procedural realism and mind-expanding speculative concepts, where does your loyalty lie?",
    options: [
      { value: "realistic_crime", label: "Grounded Crime & Neo-Noir", desc: "Gritty street-level morality, police procedurals, underworld politics." },
      { value: "mind_bending_scifi", label: "Speculative High-Concept", desc: "Time paradoxes, alternate realities, existential questions of consciousness." },
      { value: "both", label: "Transcendent Synthesis", desc: "Speculative noir where futuristic tech collides with classical detective grit." },
    ],
  },
  {
    id: "characterImportance",
    title: "5. Character Psychology vs Plot Mechanics",
    question: "Would you rather watch a brilliant character study with a minimal plot, or a thrilling plot with serviceable characters?",
    options: [
      { value: "paramount", label: "Character Above All", desc: "Flawed, complex humans drive my fascination regardless of plot density." },
      { value: "plot_first", label: "Labyrinthine Plot", desc: "I admire clockwork ingenuity, clever setups, and intricate problem-solving." },
      { value: "balanced", label: "Symbiotic Fusion", desc: "Great plots only matter when characters have genuine psychological depth." },
    ],
  },
  {
    id: "formatPreference",
    title: "6. Cinema Formats",
    question: "Do you prefer the concentrated closure of feature films or the multi-hour expansion of serialized television?",
    options: [
      { value: "movies_only", label: "Feature Cinema", desc: "The focused thematic discipline of a 2-hour auteur vision." },
      { value: "tv_only", label: "Serialized Television", desc: "Deep multi-season character evolution and long-arc world building." },
      { value: "both", label: "Dual Cinephile", desc: "I seamlessly enjoy both depending on the scope of the storytelling." },
    ],
  },
];

const AVOID_GENRE_OPTIONS = [
  "Horror",
  "Romance",
  "Comedy",
  "Musical",
  "Action",
  "Documentary",
  "Animation",
  "Fantasy",
  "Western",
];

function useTasteRequest<T>(url: string | null, owner: string, revision: string) {
  const [attempt, setAttempt] = useState(0);
  const key = JSON.stringify([owner, revision, url, attempt]);
  const [result, setResult] = useState<{ key: string; data: T | null } | null>(null);
  useEffect(() => {
    if (!url) return;
    const controller = new AbortController();
    let active = true;
    const timeout = setTimeout(() => controller.abort(), 15000);
    fetch(url, { cache: "no-store", signal: controller.signal })
      .then(res => res.ok ? res.json() : null)
      .then(data => { if (active) setResult({ key, data }); })
      .catch(() => { if (active) setResult({ key, data: null }); })
      .finally(() => clearTimeout(timeout));
    return () => {
      active = false;
      clearTimeout(timeout);
      controller.abort();
    };
  }, [key, url]);
  return {
    data: result?.key === key ? result.data : null,
    loading: Boolean(url && result?.key !== key),
    retry: () => setAttempt(n => n + 1),
  };
}

export default function TasteAnalysisPage() {
  const {
    currentUser, isAuthLoading, trackedShows,
    userRatings,
    watchlist,
    trackedMovies,
    mediaCatalog,
    interviewAnswers,
    saveInterviewAnswers,
    calculateLiveTasteProfile,
    setWatchlistStatus,
    trackMovie,
    trackShow,
  } = useCinnoirStore();

  const isHydrated = useHydrated();
  const [activeTab, setActiveTab] = useState<"profile" | "interview" | "recommendations">("profile");
  const owner = currentUser?.id ?? "guest";
  const ready = isHydrated && !isAuthLoading;
  const revision = useMemo(() => JSON.stringify(Object.entries(userRatings).map(([id, r]) => [id, r.rating])), [userRatings]);
  const dna = useTasteRequest<{ tasteDna: TasteDNA2Output }>(
    ready && currentUser ? "/api/user/taste-dna" : null, owner, revision
  );
  const cloudTasteDna = dna.data?.tasteDna;
  const tasteDnaLoading = dna.loading;

  const localTasteDna = useMemo(() => {
    const safeRatings = isHydrated ? userRatings : {};
    const items = Object.entries(safeRatings).map(([id, r]) => {
      const m = mediaCatalog[id];
      return {
        id,
        userId: "local",
        mediaId: id,
        tmdbId: m?.tmdbId,
        mediaType: (m?.type || "movie") as "movie" | "tv",
        title: m?.title || id,
        releaseYear: m?.releaseYear,
        posterPath: m?.posterUrl,
        genres: m?.genres || [],
        overview: m?.synopsis,
        country: m?.country,
        language: m?.language,
        directors: m?.director ? [m.director] : [],
        isWatched: true,
        isLiked: r.rating >= 4,
        isFavorite: r.rating >= 4.5,
        inWatchlist: false,
        rating: r.rating,
        watchedDate: r.ratedAt?.split("T")[0],
        rewatch: false,
        importSource: "manual" as const,
      };
    });
    return CentralTasteEngine.computeTasteDNA2(items, [], {
      pacingPreference: isHydrated ? interviewAnswers?.pacingPreference : undefined,
    });
  }, [isHydrated, userRatings, mediaCatalog, interviewAnswers]);

  const tasteDna = cloudTasteDna || localTasteDna;
  type Shelves = {
    movies: PersonalizedRecommendation[];
    tvShows: PersonalizedRecommendation[];
    hiddenGems: PersonalizedRecommendation[];
    strongestMatches: PersonalizedRecommendation[];
    outsideUsualTaste: PersonalizedRecommendation[];
  };

  const ratedCount = isHydrated ? Object.keys(userRatings).length : 0;
  const isDataSufficient = ratedCount >= 3;

  const liveProfile: TasteProfile | null = useMemo(() => {
    return isHydrated && Object.keys(userRatings).length ? calculateLiveTasteProfile() : null;
  }, [isHydrated, userRatings, calculateLiveTasteProfile]);

  const params = new URLSearchParams({
    genres: liveProfile?.primaryGenres?.join(",") ?? "",
    themes: liveProfile?.favouriteThemes?.join(",") ?? "",
    avoided: interviewAnswers?.avoidedGenres?.join(",") ?? "",
  });
  const request = useTasteRequest<{ recommendations: Shelves }>(
    ready && activeTab === "recommendations" ? "/api/media/recommendations?" + params : null,
    owner, revision
  );
  const recLoading = request.loading;
  const recommendations = useMemo(() => {
    const shelves = request.data?.recommendations;
    if (!shelves) return null;
    const excluded = new Set([userRatings, watchlist, trackedMovies, trackedShows]
      .flatMap(records => Object.keys(records).map(id => mediaMatchKey(id))));
    const visible = { ...shelves };
    for (const key of Object.keys(visible) as (keyof Shelves)[]) {
      visible[key] = shelves[key].filter(({ media }) => !excluded.has(mediaMatchKey(media.id, media.type)));
    }
    return visible;
  }, [request.data, userRatings, watchlist, trackedMovies, trackedShows]);

  const handleToggleAvoidGenre = (genre: string) => {
    const current = interviewAnswers?.avoidedGenres || [];
    const next = current.includes(genre)
      ? current.filter((g) => g !== genre)
      : [...current, genre];
    saveInterviewAnswers({ avoidedGenres: next });
  };

  return (
    <div className="w-full min-h-screen py-12 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto space-y-10 relative z-1">
      {/* FIND MY TYPE SPOTLIGHT BANNER */}
      <div className="p-6 rounded-3xl bg-gradient-to-r from-[#C5A46D]/15 via-[#17171B] to-[#09090B] border border-[#C5A46D]/40 flex flex-col md:flex-row items-start md:items-center justify-between gap-6 shadow-[0_10px_30px_rgba(197,164,109,0.15)]">
        <div className="space-y-1.5 max-w-2xl">
          <div className="inline-flex items-center gap-2 text-xs font-mono font-bold uppercase tracking-wider text-[#C5A46D]">
            <Sparkles className="w-4 h-4" />
            <span>New Recommendation System</span>
          </div>
          <h2 className="font-cinzel text-xl sm:text-2xl font-bold text-[#EDEAE3]">
            FIND MY TYPE: High-Precision Personalized Discovery
          </h2>
          <p className="text-xs text-[#77777F] leading-relaxed">
            Import your Letterboxd archive, strictly exclude watched movies & TV, filter across 24+ languages, and discover catalogue-verified recommendations grounded in dual Gemini & Groq narrative analysis.
          </p>
        </div>
        <Link
          href="/find-my-type"
          className="shrink-0 px-6 py-3 rounded-2xl bg-[#C5A46D] hover:bg-[#DFCA9F] text-[#09090B] font-bold text-xs uppercase tracking-wider transition-all flex items-center gap-2 shadow-lg"
        >
          <span>Launch Find My Type</span>
          <ArrowRight className="w-4 h-4" />
        </Link>
      </div>

      {/* 1. TOP EDITORIAL BANNER */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-8 border-b border-white/8">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#C5A46D]/15 border border-[#C5A46D]/30 text-[#C5A46D] text-[10px] font-semibold tracking-widest uppercase mb-3">
            <Sparkles className="w-3.5 h-3.5" />
            <span>CINNOIR SIGNATURE INTELLIGENCE</span>
          </div>
          <h1 className="font-cinzel text-3xl sm:text-4xl md:text-5xl font-bold text-[#EDEAE3]">
            CINEMATIC DNA & TASTE PROFILE
          </h1>
          <p className="text-sm text-[#77777F] mt-2 max-w-2xl leading-relaxed">
            Your taste profile is constructed mathematically from verified ratings, watchlist habits, and your interactive interview. No fabricated traits or arbitrary descriptions.
          </p>
        </div>

        {/* Confidence Meter Pill */}
        <div className="p-4 rounded-2xl bg-[#17171B] border border-white/8 space-y-1.5 shrink-0 min-w-[200px]">
          <div className="flex items-center justify-between text-xs">
            <span className="text-[#77777F] uppercase font-mono text-[10px]">Confidence Level</span>
            <span
              className={`font-mono font-semibold uppercase text-xs ${
                liveProfile?.confidenceLevel === "high"
                  ? "text-[#C5A46D]"
                  : liveProfile?.confidenceLevel === "medium"
                  ? "text-[#DFCA9F]"
                  : "text-[#77777F]"
              }`}
            >
              {liveProfile?.confidenceLevel || "Low"}
            </span>
          </div>
          <div className="w-full h-1.5 rounded-full bg-[#09090B] overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-[#8E6E3A] to-[#C5A46D] transition-all duration-500"
              style={{ width: `${liveProfile?.confidenceScore || 15}%` }}
            />
          </div>
          <span className="text-[10px] text-[#77777F] font-mono block">
            {ratedCount} Verified Ratings • {interviewAnswers?.lastUpdated ? "Interview Saved" : "Interview Pending"}
          </span>
        </div>
      </div>

      {/* 2. NAVIGATION TABS */}
      <div className="flex items-center gap-2 border-b border-white/8 pb-1">
        <button
          onClick={() => setActiveTab("profile")}
          className={`flex items-center gap-2 px-5 py-3 rounded-xl text-xs font-semibold uppercase tracking-wider transition-all cursor-pointer ${
            activeTab === "profile"
              ? "bg-[#17171B] text-[#C5A46D] border border-[#C5A46D]/30 shadow-[0_0_15px_rgba(197,164,109,0.1)]"
              : "text-[#77777F] hover:text-[#EDEAE3]"
          }`}
        >
          <Brain className="w-4 h-4" />
          <span>Taste Profile & Evidence</span>
        </button>

        <button
          onClick={() => setActiveTab("interview")}
          className={`flex items-center gap-2 px-5 py-3 rounded-xl text-xs font-semibold uppercase tracking-wider transition-all cursor-pointer ${
            activeTab === "interview"
              ? "bg-[#17171B] text-[#C5A46D] border border-[#C5A46D]/30 shadow-[0_0_15px_rgba(197,164,109,0.1)]"
              : "text-[#77777F] hover:text-[#EDEAE3]"
          }`}
        >
          <HelpCircle className="w-4 h-4" />
          <span>Taste Interview ({interviewAnswers?.lastUpdated ? "Updated" : "Pending"})</span>
        </button>

        <button
          onClick={() => setActiveTab("recommendations")}
          className={`flex items-center gap-2 px-5 py-3 rounded-xl text-xs font-semibold uppercase tracking-wider transition-all cursor-pointer ${
            activeTab === "recommendations"
              ? "bg-[#17171B] text-[#C5A46D] border border-[#C5A46D]/30 shadow-[0_0_15px_rgba(197,164,109,0.1)]"
              : "text-[#77777F] hover:text-[#EDEAE3]"
          }`}
        >
          <Sparkles className="w-4 h-4" />
          <span>Tailored Recommendations</span>
        </button>
      </div>

      {/* TAB 1: TASTE PROFILE OVERVIEW & EVIDENCE */}
      {activeTab === "profile" && (
        <div className="space-y-10 animate-fade-in">
          {/* Insufficient Data Warning Banner */}
          {!isDataSufficient && (
            <div className="p-6 rounded-2xl bg-[#17171B] border border-[#C5A46D]/30 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <AlertCircle className="w-5 h-5 text-[#C5A46D] shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <h4 className="text-sm font-semibold text-[#EDEAE3]">
                    Preliminary Analysis: {ratedCount} Rated Titles
                  </h4>
                  <p className="text-xs text-[#77777F] leading-relaxed max-w-xl">
                    CINNOIR never invents personality types from a single title. To unlock high-confidence archetype mapping and deep evidence trails, rate at least 3 titles or complete the interactive interview.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2.5 shrink-0">
                <button
                  onClick={() => setActiveTab("interview")}
                  className="px-4 py-2 rounded-xl bg-[#C5A46D] text-[#09090B] text-xs font-semibold uppercase tracking-wider hover:bg-[#DFCA9F] transition-all cursor-pointer"
                >
                  Take Interview
                </button>
                <Link
                  href="/discover"
                  className="px-4 py-2 rounded-xl bg-[#222228] text-[#EDEAE3] text-xs font-semibold uppercase tracking-wider hover:bg-[#303038] transition-all"
                >
                  Rate Films
                </Link>
              </div>
            </div>
          )}

          {/* Archetype Hero Card */}
          {liveProfile && (
            <div className="p-8 sm:p-10 rounded-3xl bg-gradient-to-br from-[#17171B] via-[#141418] to-[#09090B] border border-[#C5A46D]/30 shadow-[0_20px_50px_rgba(0,0,0,0.8)] space-y-6">
              <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                <div className="space-y-2">
                  <span className="text-[10px] font-mono tracking-widest text-[#C5A46D] uppercase block">
                    {liveProfile.archetype.badge}
                  </span>
                  <h2 className="font-cinzel text-3xl sm:text-4xl font-bold text-[#EDEAE3]">
                    {liveProfile.archetype.title}
                  </h2>
                  <p className="text-xs sm:text-sm font-semibold text-[#DFCA9F]">
                    {liveProfile.archetype.subtitle}
                  </p>
                  <p className="text-xs sm:text-sm text-[#77777F] max-w-2xl leading-relaxed">
                    {liveProfile.archetype.description}
                  </p>
                </div>

                <div className="flex flex-col items-end shrink-0 text-right">
                  <span className="text-[10px] font-mono text-[#77777F] uppercase">Format Allocation</span>
                  <span className="font-cinzel text-lg font-bold text-[#EDEAE3]">
                    {liveProfile.mediaDistribution.moviePercentage}% Movies • {liveProfile.mediaDistribution.tvPercentage}% TV
                  </span>
                </div>
              </div>

              {/* Core Pillars Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-4 border-t border-white/6 text-xs">
                <div className="p-4 rounded-xl bg-[#09090B]/60 border border-white/5 space-y-1">
                  <span className="text-[10px] font-mono uppercase text-[#77777F] block">Primary Genres</span>
                  <span className="font-cinzel text-sm font-bold text-[#EDEAE3] block truncate">
                    {liveProfile.primaryGenres.length > 0 ? liveProfile.primaryGenres.join(", ") : "Pending calibration"}
                  </span>
                </div>
                <div className="p-4 rounded-xl bg-[#09090B]/60 border border-white/5 space-y-1">
                  <span className="text-[10px] font-mono uppercase text-[#77777F] block">Pacing Cadence</span>
                  <span className="font-cinzel text-sm font-bold text-[#C5A46D] block truncate">
                    {liveProfile.pacingPreference}
                  </span>
                </div>
                <div className="p-4 rounded-xl bg-[#09090B]/60 border border-white/5 space-y-1">
                  <span className="text-[10px] font-mono uppercase text-[#77777F] block">Storytelling Philosophy</span>
                  <span className="font-cinzel text-sm font-bold text-[#EDEAE3] block truncate">
                    {liveProfile.storytellingStyle}
                  </span>
                </div>
                <div className="p-4 rounded-xl bg-[#09090B]/60 border border-white/5 space-y-1">
                  <span className="text-[10px] font-mono uppercase text-[#77777F] block">Suspense & Twists</span>
                  <span className="font-cinzel text-sm font-bold text-[#DFCA9F] block truncate">
                    {liveProfile.twistSuspensePreference}
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* Evidence Trail Card */}
          {liveProfile && liveProfile.evidence.length > 0 && (
            <div className="p-6 sm:p-8 rounded-3xl bg-[#17171B] border border-white/8 space-y-5">
              <div className="flex items-center gap-2 pb-3 border-b border-white/6">
                <ShieldCheck className="w-4 h-4 text-[#C5A46D]" />
                <h3 className="font-cinzel text-lg font-bold text-[#EDEAE3]">
                  TRANSPARENT EVIDENCE TRAIL
                </h3>
              </div>
              <p className="text-xs text-[#77777F]">
                Every major conclusion in your cinematic profile is grounded in exact user actions:
              </p>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {liveProfile.evidence.map((ev, idx) => (
                  <div
                    key={idx}
                    className="p-4 rounded-xl bg-[#09090B]/70 border border-white/5 space-y-1 text-xs"
                  >
                    <div className="flex items-center gap-2 text-[#C5A46D] font-semibold">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#C5A46D]" />
                      <span>{ev.conclusion}</span>
                    </div>
                    <p className="text-[#77777F] leading-relaxed pl-3.5">{ev.evidenceText}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TASTE DNA 2.0 — DEEP SIGNAL & DIMENSION ANALYSIS */}
          <div className="space-y-6">
            <div className="p-6 sm:p-8 rounded-3xl bg-[#17171B] border border-[#C5A46D]/25 space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-white/8">
                <div>
                  <span className="text-[10px] font-mono uppercase tracking-widest text-[#C5A46D]">
                    CINNOIR Taste DNA 2.0
                  </span>
                  <h3 className="font-cinzel text-xl sm:text-2xl font-bold text-[#EDEAE3] mt-0.5">
                    Storytelling Dimensions &amp; Evidence Strength
                  </h3>
                </div>
                <span
                  className={`px-3 py-1 rounded-full text-[11px] font-mono uppercase tracking-wider border self-start sm:self-auto ${
                    tasteDna.evidence.level === "strong"
                      ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/30"
                      : tasteDna.evidence.level === "moderate"
                      ? "bg-[#C5A46D]/15 text-[#C5A46D] border-[#C5A46D]/30"
                      : "bg-white/5 text-[#A1A1AA] border-white/10"
                  }`}
                >
                  {tasteDnaLoading
                    ? "Syncing signals..."
                    : `Evidence: ${tasteDna.evidence.level}`}
                </span>
              </div>

              <p className="text-xs sm:text-sm text-[#A1A1AA] leading-relaxed">
                {tasteDna.evidence.summary}
              </p>

              {/* Signal Source Counters */}
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                {[
                  { label: "Ratings", val: tasteDna.evidence.ratedCount },
                  { label: "Watched", val: tasteDna.evidence.watchedCount },
                  { label: "Reviews", val: tasteDna.evidence.reviewCount },
                  { label: "Letterboxd", val: tasteDna.evidence.letterboxdCount },
                  { label: "This or That", val: tasteDna.evidence.thisOrThatCount },
                  { label: "Movies / TV", val: `${tasteDna.formatPreference.movieCount} / ${tasteDna.formatPreference.tvCount}` },
                ].map((stat) => (
                  <div key={stat.label} className="p-3 rounded-xl bg-[#09090B]/70 border border-white/5">
                    <span className="text-[10px] font-mono uppercase text-[#77777F] block">
                      {stat.label}
                    </span>
                    <span className="font-cinzel text-lg font-bold text-[#EDEAE3]">
                      {stat.val}
                    </span>
                  </div>
                ))}
              </div>

              {/* Storytelling Dimensions */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {tasteDna.dimensions.map((dim) => (
                  <div key={dim.key} className="p-4 rounded-2xl bg-[#09090B]/70 border border-white/8 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <h4 className="font-cinzel text-sm font-bold text-[#EDEAE3]">{dim.title}</h4>
                      <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded bg-white/5 text-[#C5A46D]">
                        {dim.evidenceStrength}
                      </span>
                    </div>
                    <p className="text-xs text-[#A1A1AA] leading-relaxed">{dim.summary}</p>
                    {dim.sources.length > 0 && (
                      <p className="text-[10px] font-mono text-[#77777F]">
                        Sources: {dim.sources.join(" • ")}
                      </p>
                    )}
                  </div>
                ))}
              </div>

              {/* Grounded Explanations */}
              {tasteDna.explanations.length > 0 && (
                <div className="space-y-2 pt-2 border-t border-white/6">
                  <span className="text-[10px] font-mono uppercase tracking-wider text-[#C5A46D] block">
                    Why These Conclusions Were Made
                  </span>
                  <div className="space-y-2">
                    {tasteDna.explanations.map((exp, idx) => (
                      <div key={idx} className="p-3 rounded-xl bg-[#09090B]/50 border border-white/5 text-xs text-[#EDEAE3]/90">
                        {exp.conclusion}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Countries, Languages, Directors & Actors */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-white/6">
                <div className="p-4 rounded-2xl bg-[#09090B]/60 border border-white/5 space-y-2">
                  <h4 className="text-xs font-mono uppercase tracking-wider text-[#C5A46D]">
                    Countries &amp; Languages
                  </h4>
                  {tasteDna.countryPreferences.length > 0 || tasteDna.languagePreferences.length > 0 ? (
                    <div className="flex flex-wrap gap-1.5">
                      {tasteDna.countryPreferences.map((c) => (
                        <span key={c.country} className="px-2.5 py-1 rounded-lg bg-[#17171B] border border-white/8 text-[11px] text-[#EDEAE3]">
                          {c.country} ({c.count})
                        </span>
                      ))}
                      {tasteDna.languagePreferences.map((l) => (
                        <span key={l.language} className="px-2.5 py-1 rounded-lg bg-[#C5A46D]/10 border border-[#C5A46D]/25 text-[11px] text-[#C5A46D]">
                          {l.language.toUpperCase()} ({l.count})
                        </span>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-[#77777F]">Rate or log titles to map your country &amp; language footprint.</p>
                  )}
                </div>

                <div className="p-4 rounded-2xl bg-[#09090B]/60 border border-white/5 space-y-2">
                  <h4 className="text-xs font-mono uppercase tracking-wider text-[#C5A46D]">
                    Favourite Directors &amp; Actors
                  </h4>
                  {tasteDna.favoriteDirectors.length > 0 || tasteDna.favoriteActors.length > 0 ? (
                    <div className="flex flex-wrap gap-1.5">
                      {tasteDna.favoriteDirectors.map((d) => (
                        <span key={d.name} className="px-2.5 py-1 rounded-lg bg-[#17171B] border border-[#C5A46D]/30 text-[11px] text-[#EDEAE3]">
                          Dir. {d.name} ({d.count})
                        </span>
                      ))}
                      {tasteDna.favoriteActors.map((a) => (
                        <span key={a.name} className="px-2.5 py-1 rounded-lg bg-[#17171B] border border-white/10 text-[11px] text-[#A1A1AA]">
                          {a.name} ({a.count})
                        </span>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-[#77777F]">No recurring directors or actors detected yet.</p>
                  )}
                </div>
              </div>

              {/* Evolving Taste History */}
              <div className="p-4 rounded-2xl bg-[#09090B]/60 border border-white/5 space-y-1.5">
                <span className="text-[10px] font-mono uppercase tracking-wider text-[#C5A46D]">
                  Evolving Taste History
                </span>
                <p className="text-xs text-[#EDEAE3]/90">{tasteDna.evolvingHistory.summary}</p>
                {tasteDna.evolvingHistory.available && (
                  <p className="text-[11px] text-[#77777F]">
                    Recent avg rating: {tasteDna.evolvingHistory.recentAvgRating ?? "N/A"} • Earlier avg rating: {tasteDna.evolvingHistory.earlierAvgRating ?? "N/A"}
                  </p>
                )}
              </div>
            </div>

            {/* Structured Evidence-Backed Sections (1–15, conditionally shown when sufficient evidence exists) */}
            {tasteDna.structuredSections && tasteDna.structuredSections.length > 0 && (
              <div className="space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
                  <div>
                    <span className="text-[10px] font-mono uppercase tracking-widest text-[#C5A46D]">
                      Evidence-Backed Cinema Profile
                    </span>
                    <h3 className="font-cinzel text-2xl font-bold text-[#EDEAE3]">
                      Detailed Taste Breakdown
                    </h3>
                  </div>
                  <p className="text-[11px] text-[#77777F]">
                    Only sections with sufficient real evidence in your history are shown.
                  </p>
                </div>

                <div className="space-y-5">
                  {tasteDna.structuredSections.map((sec) => (
                    <article
                      key={sec.id}
                      className="p-6 rounded-3xl bg-[#17171B]/90 border border-white/8 space-y-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-white/6">
                        <div className="space-y-0.5">
                          <span className="text-[10px] font-mono uppercase text-[#C5A46D]">
                            Section {sec.number}
                          </span>
                          <h4 className="font-cinzel text-lg sm:text-xl font-bold text-[#EDEAE3]">
                            {sec.title}
                          </h4>
                        </div>
                        <span
                          className={`px-3 py-1 rounded-full text-[10px] font-mono uppercase border ${
                            sec.evidenceStrength === "Strong"
                              ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/30"
                              : sec.evidenceStrength === "Moderate"
                              ? "bg-[#C5A46D]/15 text-[#C5A46D] border-[#C5A46D]/30"
                              : "bg-white/5 text-[#A1A1AA] border-white/10"
                          }`}
                        >
                          Evidence: {sec.evidenceStrength}
                        </span>
                      </div>

                      <p className="text-sm font-semibold text-[#DFCA9F]">{sec.pattern}</p>

                      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                        <div className="p-3.5 rounded-xl bg-[#09090B]/70 border border-white/5 space-y-1">
                          <span className="text-[10px] font-mono uppercase text-[#C5A46D] block">
                            Observed Behaviour
                          </span>
                          <p className="text-[#EDEAE3]/85 leading-relaxed">{sec.observedBehaviour}</p>
                        </div>
                        <div className="p-3.5 rounded-xl bg-[#09090B]/70 border border-white/5 space-y-1">
                          <span className="text-[10px] font-mono uppercase text-[#C5A46D] block">
                            Calculated Statistics
                          </span>
                          <p className="text-[#EDEAE3]/85 leading-relaxed">{sec.calculatedStatistics}</p>
                        </div>
                        <div className="p-3.5 rounded-xl bg-[#09090B]/70 border border-white/5 space-y-1">
                          <span className="text-[10px] font-mono uppercase text-[#C5A46D] block">
                            Interpretation
                          </span>
                          <p className="text-[#EDEAE3]/85 leading-relaxed">{sec.interpretation}</p>
                        </div>
                      </div>

                      {sec.evidenceTitles.length > 0 && (
                        <div className="space-y-2 pt-2">
                          <span className="text-[10px] font-mono uppercase tracking-wider text-[#77777F] block">
                            Supporting Titles from Your Library
                          </span>
                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                            {sec.evidenceTitles.map((et) => {
                              const targetHref = `/${et.mediaType}/${et.tmdbId || et.mediaId}`;
                              return (
                                <Link
                                  key={`${sec.id}-${et.mediaId}`}
                                  href={targetHref}
                                  className="flex gap-3 p-2.5 rounded-xl bg-[#09090B]/80 border border-white/8 hover:border-[#C5A46D]/40 transition-colors"
                                >
                                  <div className="relative w-12 aspect-[2/3] rounded-lg overflow-hidden bg-[#17171B] shrink-0">
                                    <MediaImage
                                      src={et.posterUrl || ""}
                                      alt={et.title}
                                      title={et.title}
                                      type={et.mediaType}
                                      aspectRatio="poster"
                                      fill
                                      sizes="60px"
                                      className="object-cover"
                                    />
                                  </div>
                                  <div className="min-w-0 flex-1 space-y-1">
                                    <div className="text-xs font-semibold text-[#EDEAE3] line-clamp-1">
                                      {et.title}
                                    </div>
                                    <div className="text-[10px] font-mono text-[#77777F]">
                                      {et.releaseYear || "—"} • {et.mediaType === "tv" ? "TV" : "Film"}
                                      {et.userRating ? ` • Your rating: ${et.userRating}★` : ""}
                                    </div>
                                    <p className="text-[10px] text-[#A1A1AA] line-clamp-2 leading-snug">
                                      {et.whySupports}
                                    </p>
                                  </div>
                                </Link>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </article>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Genre Breakdown & Ratings Distribution */}
          {liveProfile && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Genre Frequency & Mean Rating */}
              <div className="p-6 rounded-2xl bg-[#17171B] border border-white/8 space-y-4">
                <h4 className="font-cinzel text-base font-bold text-[#EDEAE3] flex items-center gap-2">
                  <BarChart3 className="w-4 h-4 text-[#C5A46D]" />
                  <span>Verified Genre Affinity</span>
                </h4>
                {liveProfile.topGenres.length > 0 ? (
                  <div className="space-y-3">
                    {liveProfile.topGenres.map((g) => (
                      <div key={g.name} className="space-y-1 text-xs">
                        <div className="flex items-center justify-between text-[#EDEAE3]">
                          <span className="font-medium">{g.name}</span>
                          <span className="font-mono text-[#C5A46D]">
                            {g.averageRating}★ ({g.count} rated)
                          </span>
                        </div>
                        <div className="w-full h-1.5 rounded-full bg-[#09090B] overflow-hidden">
                          <div
                            className="h-full bg-[#C5A46D]"
                            style={{ width: `${Math.min(100, (g.averageRating / 5) * 100)}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-[#77777F]">No ratings recorded yet to calculate genre frequencies.</p>
                )}
              </div>

              {/* Star Rating Distribution */}
              <div className="p-6 rounded-2xl bg-[#17171B] border border-white/8 space-y-4">
                <h4 className="font-cinzel text-base font-bold text-[#EDEAE3] flex items-center gap-2">
                  <Star className="w-4 h-4 text-[#C5A46D]" />
                  <span>Rating Scale Distribution</span>
                </h4>
                <div className="space-y-2.5">
                  {liveProfile.ratingDistribution.map((rd) => (
                    <div key={rd.star} className="flex items-center gap-3 text-xs">
                      <span className="w-12 font-mono text-[#77777F]">{rd.star} Stars</span>
                      <div className="flex-1 h-2 rounded-full bg-[#09090B] overflow-hidden">
                        <div
                          className="h-full bg-gradient-to-r from-[#8E6E3A] to-[#C5A46D]"
                          style={{ width: `${rd.percentage}%` }}
                        />
                      </div>
                      <span className="w-10 text-right font-mono text-[#EDEAE3]">{rd.count}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: INTERACTIVE TASTE INTERVIEW */}
      {activeTab === "interview" && (
        <div className="space-y-8 animate-fade-in max-w-4xl">
          <div className="p-6 rounded-2xl bg-[#17171B] border border-white/8 space-y-2">
            <h3 className="font-cinzel text-xl font-bold text-[#EDEAE3]">
              INTERACTIVE TASTE CALIBRATION
            </h3>
            <p className="text-xs text-[#77777F] leading-relaxed">
              Answer these 6 core cinema questions to bridge gaps in numerical rating data. Your answers save immediately and persist into your personal vault. You may update them at any time.
            </p>
          </div>

          <div className="space-y-6">
            {INTERVIEW_QUESTIONS.map((q) => {
              const currentVal = (interviewAnswers as Record<string, string | undefined>)[q.id];
              return (
                <div
                  key={q.id}
                  className="p-6 rounded-2xl bg-[#17171B] border border-white/8 space-y-4"
                >
                  <div>
                    <h4 className="font-cinzel text-base font-bold text-[#EDEAE3]">{q.title}</h4>
                    <p className="text-xs text-[#77777F] mt-1">{q.question}</p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {q.options.map((opt) => {
                      const isSelected = currentVal === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => saveInterviewAnswers({ [q.id]: opt.value })}
                          className={`p-4 rounded-xl text-left border transition-all cursor-pointer flex flex-col justify-between space-y-2 ${
                            isSelected
                              ? "bg-[#C5A46D]/15 border-[#C5A46D] shadow-[0_0_20px_rgba(197,164,109,0.2)]"
                              : "bg-[#09090B]/60 border-white/6 hover:border-white/20"
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <span
                              className={`text-xs font-bold uppercase tracking-wider ${
                                isSelected ? "text-[#C5A46D]" : "text-[#EDEAE3]"
                              }`}
                            >
                              {opt.label}
                            </span>
                            {isSelected && <Check className="w-4 h-4 text-[#C5A46D]" />}
                          </div>
                          <p className="text-[11px] text-[#77777F] leading-relaxed">{opt.desc}</p>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}

            {/* Avoided Genres Multi-Select */}
            <div className="p-6 rounded-2xl bg-[#17171B] border border-white/8 space-y-4">
              <div>
                <h4 className="font-cinzel text-base font-bold text-[#EDEAE3]">
                  7. Actively Avoided Genres
                </h4>
                <p className="text-xs text-[#77777F] mt-1">
                  Select genres you intentionally avoid. The recommendation engine will filter them out of recommendations.
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                {AVOID_GENRE_OPTIONS.map((g) => {
                  const isAvoided = interviewAnswers?.avoidedGenres?.includes(g);
                  return (
                    <button
                      key={g}
                      type="button"
                      onClick={() => handleToggleAvoidGenre(g)}
                      className={`px-4 py-2 rounded-xl text-xs font-semibold uppercase tracking-wider transition-all cursor-pointer border ${
                        isAvoided
                          ? "bg-[#722D35]/40 border-[#722D35] text-[#EDEAE3]"
                          : "bg-[#09090B]/60 border-white/10 text-[#77777F] hover:text-[#EDEAE3]"
                      }`}
                    >
                      {isAvoided ? `✕ Avoid ${g}` : `+ ${g}`}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: TAILORED RECOMMENDATIONS */}
      {activeTab === "recommendations" && (
        <div className="space-y-12 animate-fade-in">
          {recLoading ? (
            <div className="p-16 rounded-2xl bg-[#17171B]/50 border border-white/6 text-center space-y-4">
              <RefreshCw className="w-8 h-8 animate-spin mx-auto text-[#C5A46D]" />
              <p className="text-sm text-[#77777F] font-mono">
                Synthesizing Personalized Recommendations from TMDB...
              </p>
            </div>
          ) : recommendations ? (
            <>
              {/* Section 1: Strongest Matches */}
              <RecommendationSection
                title="Strongest Algorithmic Matches"
                subtitle="Highest composite alignment across your rated genres and interview choices."
                items={recommendations.strongestMatches}
                onWatchlist={setWatchlistStatus}
                onTrackMovie={trackMovie}
                onTrackShow={trackShow}
                badge="PEAK RESONANCE"
              />

              {/* Section 2: Feature Cinema */}
              <RecommendationSection
                title="Feature Film Discoveries"
                subtitle="Top-rated cinematic works matching your primary narrative pillars."
                items={recommendations.movies}
                onWatchlist={setWatchlistStatus}
                onTrackMovie={trackMovie}
                onTrackShow={trackShow}
                badge="FEATURE CINEMA"
              />

              {/* Section 3: Television Series */}
              <RecommendationSection
                title="Television & Serialized Arcs"
                subtitle="Prestige television series with deep character arcs and complex world-building."
                items={recommendations.tvShows}
                onWatchlist={setWatchlistStatus}
                onTrackMovie={trackMovie}
                onTrackShow={trackShow}
                badge="TELEVISION"
              />

              {/* Section 4: Hidden Gems */}
              <RecommendationSection
                title="Cinephile Hidden Gems"
                subtitle="High critical rating (≥7.8★) with smaller community footprints for true discovery."
                items={recommendations.hiddenGems}
                onWatchlist={setWatchlistStatus}
                onTrackMovie={trackMovie}
                onTrackShow={trackShow}
                badge="HIDDEN GEM"
              />

              {/* Section 5: Outside Usual Taste */}
              <RecommendationSection
                title="Beyond Your Normal Orbit"
                subtitle="Universally acclaimed masterworks in genres you rarely explore."
                items={recommendations.outsideUsualTaste}
                onWatchlist={setWatchlistStatus}
                onTrackMovie={trackMovie}
                onTrackShow={trackShow}
                badge="HORIZON EXPANSION"
              />
            </>
          ) : (
            <div className="p-12 rounded-2xl bg-[#17171B]/60 border border-white/8 text-center space-y-3">
              <p className="text-sm text-[#77777F]">Recommendations could not be retrieved.</p>
              <button
                onClick={request.retry}
                className="text-xs text-[#C5A46D] hover:underline cursor-pointer"
              >
                Retry Recommendation Engine
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function RecommendationSection({
  title,
  subtitle,
  items,
  badge,
  onWatchlist,
  onTrackMovie,
  onTrackShow,
}: {
  title: string;
  subtitle: string;
  items: PersonalizedRecommendation[];
  badge: string;
  onWatchlist: (id: string, status: "want_to_watch") => void;
  onTrackMovie: (id: string, date?: string) => void;
  onTrackShow: (id: string) => void;
}) {
  if (!items || items.length === 0) return null;

  return (
    <section className="space-y-6">
      <div className="flex items-end justify-between border-b border-white/6 pb-3">
        <div>
          <span className="text-[10px] font-mono tracking-widest uppercase text-[#C5A46D] block">
            {badge}
          </span>
          <h3 className="font-cinzel text-xl sm:text-2xl font-bold text-[#EDEAE3] mt-0.5">
            {title}
          </h3>
          <p className="text-xs text-[#77777F] mt-1">{subtitle}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {items.map(({ media, matchScore, whyMatch, potentialDislike }) => (
          <div
            key={media.id}
            className="p-5 rounded-2xl bg-[#17171B] border border-white/8 hover:border-[#C5A46D]/40 transition-all flex flex-col justify-between space-y-4"
          >
            <div className="flex gap-4">
              <div className="relative w-20 h-28 sm:w-24 sm:h-36 rounded-xl overflow-hidden shrink-0 bg-[#09090B] border border-white/10">
                <MediaImage
                  src={media.posterUrl}
                  alt={media.title}
                  fill
                  className="object-cover"
                  mediaType={media.type}
                />
              </div>

              <div className="flex-1 min-w-0 space-y-1.5">
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-[#C5A46D]/15 text-[#C5A46D] font-semibold">
                    {matchScore === 1 ? "1 GENRE" : `${matchScore} GENRES`}
                  </span>
                  <div className="flex items-center gap-1 text-xs text-[#C5A46D]">
                    <Star className="w-3.5 h-3.5 fill-[#C5A46D]" />
                    <span>{media.communityRating > 0 ? media.communityRating.toFixed(1) : "—"}</span>
                  </div>
                </div>

                <Link
                  href={`/${media.type}/${media.slug}`}
                  className="block font-cinzel text-base font-bold text-[#EDEAE3] hover:text-[#C5A46D] transition-colors truncate"
                >
                  {media.title}
                </Link>

                <div className="flex items-center gap-2 text-[11px] text-[#77777F]">
                  <span>{media.releaseYear}</span>
                  <span>•</span>
                  <span className="capitalize">{media.type}</span>
                  <span>•</span>
                  <span className="truncate">{media.genres[0]}</span>
                </div>

                <p className="text-[11px] text-[#77777F] line-clamp-2 leading-relaxed">
                  {media.synopsis}
                </p>
              </div>
            </div>

            {/* Why it matches & Potential Dislike */}
            <div className="pt-3 border-t border-white/5 space-y-2 text-xs">
              <div className="p-2.5 rounded-xl bg-[#09090B]/60 border border-white/5 space-y-0.5">
                <span className="text-[10px] font-mono uppercase text-[#C5A46D] block font-semibold">
                  Why It Matches Your Taste:
                </span>
                <p className="text-[11px] text-[#EDEAE3]/80 leading-relaxed">{whyMatch}</p>
              </div>

              <div className="p-2.5 rounded-xl bg-[#09090B]/40 border border-white/5 space-y-0.5">
                <span className="text-[10px] font-mono uppercase text-[#77777F] block font-semibold">
                  Potential Friction:
                </span>
                <p className="text-[11px] text-[#77777F] leading-relaxed">{potentialDislike}</p>
              </div>
            </div>

            {/* Quick Actions */}
            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => onWatchlist(media.id, "want_to_watch")}
                className="flex-1 py-2 rounded-xl bg-[#222228] hover:bg-[#303038] text-xs font-semibold text-[#EDEAE3] transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Bookmark className="w-3.5 h-3.5 text-[#C5A46D]" />
                <span>Watchlist</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  media.type === "tv"
                    ? onTrackShow(media.id)
                    : onTrackMovie(media.id, media.releaseDate)
                }
                className="flex-1 py-2 rounded-xl bg-[#C5A46D] text-[#09090B] hover:bg-[#DFCA9F] text-xs font-semibold uppercase tracking-wider transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <span>+ Track</span>
              </button>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

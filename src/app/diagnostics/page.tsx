"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Activity,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  RefreshCw,
  Clock,
  ShieldCheck,
  Server,
  Database,
  Film,
  Sparkles,
} from "lucide-react";

interface DiagnosticCheck {
  id: string;
  name: string;
  status: "pass" | "fail" | "warn";
  latencyMs: number;
  details: string;
  count?: number;
}

interface DiagnosticsData {
  status: "healthy" | "degraded";
  timestamp: string;
  totalDurationMs: number;
  summary: {
    total: number;
    passed: number;
    failed: number;
    warnings: number;
  };
  checks: DiagnosticCheck[];
}

export default function DiagnosticsPage() {
  const [data, setData] = useState<DiagnosticsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [lastRun, setLastRun] = useState<string | null>(null);

  const runDiagnostics = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/diagnostics");
      if (res.ok) {
        const json = await res.json();
        setData(json);
        setLastRun(new Date().toLocaleTimeString());
      }
    } catch (err) {
      console.error("Diagnostics execution failed:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const idRaf = requestAnimationFrame(() => {
      void runDiagnostics();
    });
    return () => cancelAnimationFrame(idRaf);
  }, []);

  return (
    <main className="w-full min-h-screen py-12 px-4 sm:px-6 lg:px-8 max-w-5xl mx-auto space-y-8 relative z-1">
      {/* Top Header */}
      <header className="border-b border-white/8 pb-8 flex flex-col md:flex-row md:items-end justify-between gap-6">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#C5A46D]/15 border border-[#C5A46D]/30 text-[#C5A46D] text-[10px] font-semibold tracking-widest uppercase mb-3 font-mono">
            <Activity className="w-3.5 h-3.5" />
            <span>CINNOIR SYSTEM HEALTH & DATA ENGINE</span>
          </div>
          <h1 className="font-cinzel text-3xl sm:text-4xl md:text-5xl font-bold text-[#EDEAE3]">
            SYSTEM DIAGNOSTICS
          </h1>
          <p className="text-sm text-[#77777F] mt-2 max-w-2xl leading-relaxed">
            Real-time verification of TMDB live feeds, poster CDN paths, database persistence, recommendation pipelines, and data engine invariants.
          </p>
        </div>

        <button
          onClick={runDiagnostics}
          disabled={loading}
          className="px-5 py-3 rounded-xl bg-[#C5A46D] text-[#09090B] text-xs font-semibold uppercase tracking-wider hover:bg-[#DFCA9F] transition-all flex items-center justify-center gap-2 cursor-pointer shrink-0 disabled:opacity-50"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          <span>{loading ? "Running Verification..." : "Re-run System Diagnostics"}</span>
        </button>
      </header>

      {/* Summary KPI Banner */}
      {data && (
        <section className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div className="p-5 rounded-2xl bg-[#17171B] border border-white/8 space-y-1">
            <span className="text-[10px] font-mono text-[#77777F] uppercase block">Platform State</span>
            <div className="flex items-center gap-2">
              <span
                className={`w-2.5 h-2.5 rounded-full ${
                  data.status === "healthy" ? "bg-emerald-500 animate-pulse" : "bg-amber-500"
                }`}
              />
              <span className="font-cinzel text-lg font-bold text-[#EDEAE3] uppercase">
                {data.status}
              </span>
            </div>
          </div>

          <div className="p-5 rounded-2xl bg-[#17171B] border border-white/8 space-y-1">
            <span className="text-[10px] font-mono text-[#77777F] uppercase block">Checks Passed</span>
            <span className="font-cinzel text-lg font-bold text-emerald-400">
              {data.summary.passed} / {data.summary.total}
            </span>
          </div>

          <div className="p-5 rounded-2xl bg-[#17171B] border border-white/8 space-y-1">
            <span className="text-[10px] font-mono text-[#77777F] uppercase block">Engine Latency</span>
            <span className="font-cinzel text-lg font-bold text-[#C5A46D]">
              {data.totalDurationMs} ms
            </span>
          </div>

          <div className="p-5 rounded-2xl bg-[#17171B] border border-white/8 space-y-1">
            <span className="text-[10px] font-mono text-[#77777F] uppercase block">Last Run</span>
            <span className="font-mono text-xs text-[#EDEAE3] block truncate">
              {lastRun || "Just now"}
            </span>
          </div>
        </section>
      )}

      {/* Detailed Checks Grid */}
      <section className="space-y-3">
        <h2 className="font-cinzel text-lg font-bold text-[#EDEAE3] flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-[#C5A46D]" />
          <span>Diagnostic Test Specifications</span>
        </h2>

        {data?.checks.map((check) => {
          const isPass = check.status === "pass";
          const isWarn = check.status === "warn";

          return (
            <article
              key={check.id}
              className={`p-5 rounded-2xl border transition-all ${
                isPass
                  ? "bg-[#17171B]/80 border-white/8"
                  : isWarn
                  ? "bg-[#17171B]/90 border-amber-500/30"
                  : "bg-[#17171B] border-red-500/40"
              }`}
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div className="mt-0.5">
                    {isPass ? (
                      <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                    ) : isWarn ? (
                      <AlertTriangle className="w-5 h-5 text-amber-400" />
                    ) : (
                      <XCircle className="w-5 h-5 text-red-400" />
                    )}
                  </div>
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <h3 className="text-sm font-semibold text-[#EDEAE3]">{check.name}</h3>
                      {typeof check.count === "number" && (
                        <span className="px-2 py-0.5 rounded-full bg-white/5 text-[10px] font-mono text-[#C5A46D]">
                          {check.count} items
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[#77777F] leading-relaxed max-w-2xl font-mono">
                      {check.details}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0 self-end sm:self-center font-mono text-xs">
                  <span className="text-[#77777F]">{check.latencyMs}ms</span>
                  <span
                    className={`px-2.5 py-1 rounded-full text-[10px] font-semibold uppercase tracking-wider ${
                      isPass
                        ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20"
                        : isWarn
                        ? "bg-amber-500/10 text-amber-400 border border-amber-500/20"
                        : "bg-red-500/10 text-red-400 border border-red-500/20"
                    }`}
                  >
                    {check.status}
                  </span>
                </div>
              </div>
            </article>
          );
        })}
      </section>

      {/* Production Deployment Guidance */}
      <section className="p-6 rounded-3xl bg-gradient-to-r from-[#17171B] to-[#141418] border border-white/8 space-y-3">
        <h3 className="font-cinzel text-base font-bold text-[#EDEAE3] flex items-center gap-2">
          <Server className="w-4 h-4 text-[#C5A46D]" />
          <span>Production Environment Invariant Policy</span>
        </h3>
        <p className="text-xs text-[#77777F] leading-relaxed">
          For Vercel production deployment, ensure that <code className="text-[#C5A46D]">TMDB_READ_ACCESS_TOKEN</code> (or <code className="text-[#C5A46D]">TMDB_API_KEY</code>) is populated in the Vercel Project Settings &gt; Environment Variables. Without these environment variables, TMDB live requests return empty and no fake mock data will ever be substituted.
        </p>
      </section>
    </main>
  );
}

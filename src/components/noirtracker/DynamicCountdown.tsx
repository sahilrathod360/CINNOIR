"use client";

import { useState, useEffect } from "react";
import { Clock, CheckCircle2, HelpCircle } from "lucide-react";

interface DynamicCountdownProps {
  targetDate?: string; // ISO date string e.g. "2026-10-02T00:00:00Z"
  compact?: boolean;
}

export default function DynamicCountdown({ targetDate, compact = false }: DynamicCountdownProps) {
  const [state, setState] = useState<{
    days: number;
    hours: number;
    minutes: number;
    seconds: number;
    isPast: boolean;
    isUnannounced: boolean;
  }>({
    days: 0,
    hours: 0,
    minutes: 0,
    seconds: 0,
    isPast: false,
    isUnannounced: false,
  });

  useEffect(() => {
    const calculateTime = () => {
      if (!targetDate || typeof targetDate !== "string" || targetDate.trim() === "" || targetDate.toLowerCase().includes("tba")) {
        setState({ days: 0, hours: 0, minutes: 0, seconds: 0, isPast: false, isUnannounced: true });
        return;
      }

      const target = new Date(targetDate).getTime();
      if (isNaN(target)) {
        setState({ days: 0, hours: 0, minutes: 0, seconds: 0, isPast: false, isUnannounced: true });
        return;
      }

      const now = Date.now();
      const diff = target - now;

      if (diff <= 0) {
        setState({ days: 0, hours: 0, minutes: 0, seconds: 0, isPast: true, isUnannounced: false });
        return;
      }

      const days = Math.floor(diff / (1000 * 60 * 60 * 24));
      const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
      const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
      const seconds = Math.floor((diff % (1000 * 60)) / 1000);

      setState({ days, hours, minutes, seconds, isPast: false, isUnannounced: false });
    };

    calculateTime();
    const interval = setInterval(calculateTime, 1000);
    return () => clearInterval(interval);
  }, [targetDate]);

  if (state.isUnannounced) {
    if (compact) {
      return (
        <span className="text-xs font-mono text-[#77777F] inline-flex items-center gap-1.5">
          <HelpCircle className="w-3.5 h-3.5 text-[#77777F]" />
          <span>Date not announced</span>
        </span>
      );
    }
    return (
      <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#17171B] border border-white/8 text-xs font-mono text-[#77777F]">
        <HelpCircle className="w-4 h-4 text-[#77777F]" />
        <span>Premiere date not announced</span>
      </div>
    );
  }

  if (state.isPast) {
    if (compact) {
      return (
        <span className="text-xs font-mono text-[#C5A46D] inline-flex items-center gap-1.5 font-medium">
          <CheckCircle2 className="w-3.5 h-3.5 text-[#C5A46D]" />
          <span>Released</span>
        </span>
      );
    }
    return (
      <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#C5A46D]/15 border border-[#C5A46D]/30 text-xs font-mono text-[#C5A46D]">
        <span className="w-2 h-2 rounded-full bg-[#C5A46D] animate-pulse" />
        <span className="font-semibold">Released / In Theaters & Streaming</span>
      </div>
    );
  }

  if (compact) {
    return (
      <span className="text-xs font-mono text-[#EDEAE3] flex items-center gap-1.5 font-medium">
        <Clock className="w-3.5 h-3.5 text-[#C5A46D]" />
        <strong className="text-[#C5A46D]">{state.days}d</strong> {state.hours}h {state.minutes}m
      </span>
    );
  }

  return (
    <div className="flex items-center gap-2 text-xs font-mono">
      <div className="p-2 rounded-lg bg-[#09090B] border border-white/8 text-center min-w-[50px]">
        <div className="font-cinzel text-base font-bold text-[#C5A46D]">{state.days}</div>
        <div className="text-[9px] uppercase tracking-wider text-[#77777F]">Days</div>
      </div>
      <span className="text-[#77777F] font-bold">:</span>
      <div className="p-2 rounded-lg bg-[#09090B] border border-white/8 text-center min-w-[50px]">
        <div className="font-cinzel text-base font-bold text-[#EDEAE3]">{state.hours}</div>
        <div className="text-[9px] uppercase tracking-wider text-[#77777F]">Hours</div>
      </div>
      <span className="text-[#77777F] font-bold">:</span>
      <div className="p-2 rounded-lg bg-[#09090B] border border-white/8 text-center min-w-[50px]">
        <div className="font-cinzel text-base font-bold text-[#EDEAE3]">{state.minutes}</div>
        <div className="text-[9px] uppercase tracking-wider text-[#77777F]">Mins</div>
      </div>
      <span className="text-[#77777F] font-bold hidden sm:inline">:</span>
      <div className="p-2 rounded-lg bg-[#09090B] border border-white/8 text-center min-w-[50px] hidden sm:block">
        <div className="font-cinzel text-base font-bold text-[#77777F]">{state.seconds}</div>
        <div className="text-[9px] uppercase tracking-wider text-[#77777F]">Secs</div>
      </div>
    </div>
  );
}

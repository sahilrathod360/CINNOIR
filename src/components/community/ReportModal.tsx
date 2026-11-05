"use client";

import { useState } from "react";
import { Flag, X, AlertCircle, CheckCircle2, ShieldAlert } from "lucide-react";
import { useCinnoirStore } from "@/store/useCinnoirStore";

interface ReportModalProps {
  targetType: "review" | "comment" | "list" | "profile";
  targetId: string;
  isOpen: boolean;
  onClose: () => void;
}

const REPORT_REASONS = [
  { id: "spoilers_unmarked", label: "Unmarked Spoilers", desc: "Reveals critical plot twists without spoiler tags" },
  { id: "harassment", label: "Harassment or Hostility", desc: "Targeted attacks, degradation, or malicious hostility" },
  { id: "hate_speech", label: "Hate Speech or Bigotry", desc: "Slurs, intolerance, or discrimination based on identity" },
  { id: "spam", label: "Spam or Promotion", desc: "Repetitive links, advertising, or promotional garbage" },
  { id: "misinformation", label: "Misinformation", desc: "Fabricated media metadata, release dates, or false rumors" },
  { id: "other", label: "Other Violation", desc: "Breach of community cinema curation guidelines" },
] as const;

export default function ReportModal({
  targetType,
  targetId,
  isOpen,
  onClose,
}: ReportModalProps) {
  const { currentUser, openAuth, showToast } = useCinnoirStore();
  const [selectedReason, setSelectedReason] = useState<string>("spoilers_unmarked");
  const [details, setDetails] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) {
      onClose();
      openAuth("signin");
      return;
    }

    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      const res = await fetch("/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetType,
          targetId,
          reason: selectedReason,
          details: details.trim() || undefined,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        setErrorMessage(data.error || "Failed to submit report. Please try again.");
      } else {
        setIsSubmitted(true);
        showToast("Report Submitted", "Our curators will review this item immediately.", "gold");
        setTimeout(() => {
          setIsSubmitted(false);
          onClose();
        }, 1600);
      }
    } catch {
      setErrorMessage("Network error occurred while submitting report.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-fade-in">
      <div className="absolute inset-0" onClick={onClose} />

      <div className="relative w-full max-w-md rounded-2xl bg-[#17171B] border border-white/10 p-6 shadow-2xl z-10 space-y-5">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-white/8">
          <div className="flex items-center gap-2 text-[#9C323D]">
            <ShieldAlert className="w-5 h-5 text-[#9C323D]" />
            <h3 className="font-cinzel text-base font-bold text-[#EDEAE3]">
              Flag For Moderation
            </h3>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-[#77777F] hover:text-[#EDEAE3] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {isSubmitted ? (
          <div className="py-8 text-center space-y-3">
            <CheckCircle2 className="w-10 h-10 text-[#C5A46D] mx-auto animate-bounce" />
            <h4 className="font-cinzel text-base font-semibold text-[#EDEAE3]">
              Thank You For Safeguarding Cinema
            </h4>
            <p className="text-xs text-[#77777F]">
              Your flag has entered the CINNOIR moderation queue. Repeated reports trigger automatic quarantine.
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            {errorMessage && (
              <div className="p-3 rounded-lg bg-[#9C323D]/15 border border-[#9C323D]/30 flex items-center gap-2 text-xs text-[#DFCA9F]">
                <AlertCircle className="w-4 h-4 text-[#9C323D] shrink-0" />
                <span>{errorMessage}</span>
              </div>
            )}

            <div className="space-y-2">
              <label className="text-[11px] font-semibold text-[#EDEAE3] tracking-wider uppercase block">
                Select Concern
              </label>
              <div className="space-y-1.5 max-h-52 overflow-y-auto pr-1">
                {REPORT_REASONS.map((reason) => (
                  <label
                    key={reason.id}
                    className={`flex items-start gap-3 p-2.5 rounded-xl border text-xs cursor-pointer transition-colors ${
                      selectedReason === reason.id
                        ? "bg-[#C5A46D]/10 border-[#C5A46D]/40 text-[#EDEAE3]"
                        : "bg-[#09090B]/50 border-white/5 text-[#77777F] hover:border-white/10"
                    }`}
                  >
                    <input
                      type="radio"
                      name="report_reason"
                      value={reason.id}
                      checked={selectedReason === reason.id}
                      onChange={(e) => setSelectedReason(e.target.value)}
                      className="mt-0.5 accent-[#C5A46D]"
                    />
                    <div>
                      <div className="font-medium text-[#EDEAE3]">{reason.label}</div>
                      <div className="text-[10px] text-[#77777F] mt-0.5">{reason.desc}</div>
                    </div>
                  </label>
                ))}
              </div>
            </div>

            {/* Optional Details */}
            <div className="space-y-1.5">
              <label className="text-[11px] font-semibold text-[#EDEAE3] tracking-wider uppercase block">
                Additional Context (Optional)
              </label>
              <textarea
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                maxLength={500}
                rows={2}
                placeholder="Specific timecodes or details to aid curator review..."
                className="w-full rounded-xl bg-[#09090B] border border-white/10 px-3 py-2 text-xs text-[#EDEAE3] placeholder-[#77777F] focus:outline-none focus:border-[#C5A46D] resize-none"
              />
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl text-xs font-medium text-[#77777F] hover:text-[#EDEAE3] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="px-5 py-2 rounded-xl bg-[#9C323D] hover:bg-[#B73B48] text-[#EDEAE3] text-xs font-semibold uppercase tracking-wider transition-all disabled:opacity-50 cursor-pointer"
              >
                {isSubmitting ? "Submitting..." : "Submit Report"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

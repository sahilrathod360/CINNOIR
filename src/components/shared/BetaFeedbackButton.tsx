"use client";

import { useState } from "react";
import { MessageSquarePlus, X, CheckCircle2 } from "lucide-react";

const CATEGORIES = [
  { id: "bug", label: "Bug / Broken Flow" },
  { id: "recommendation", label: "Inaccurate Recommendation" },
  { id: "metadata", label: "Incorrect Metadata" },
  { id: "performance", label: "Slow Performance" },
  { id: "auth", label: "Authentication / Email" },
  { id: "ui", label: "UI / Mobile Layout" },
  { id: "general", label: "General Feedback" },
] as const;

export default function BetaFeedbackButton() {
  const [open, setOpen] = useState(false);
  const [category, setCategory] = useState<(typeof CATEGORIES)[number]["id"]>("bug");
  const [summary, setSummary] = useState("");
  const [details, setDetails] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [refId, setRefId] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          category,
          summary,
          details,
          pagePath: typeof window !== "undefined" ? window.location.pathname : "/",
          viewport:
            typeof window !== "undefined"
              ? `${window.innerWidth}x${window.innerHeight}`
              : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not submit feedback");
      setRefId(data.referenceId || "LOGGED");
      setSummary("");
      setDetails("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not submit feedback");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setRefId(null);
          setError(null);
          setOpen(true);
        }}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] text-xs font-medium text-[#EDEAE3] transition-colors cursor-pointer"
      >
        <MessageSquarePlus className="w-3.5 h-3.5 text-[#C5A46D]" />
        <span>Beta Feedback</span>
      </button>

      {open && (
        <div
          className="fixed inset-0 z-[95] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Submit Closed Beta Feedback"
        >
          <div className="cinnoir-menu-in w-full max-w-md rounded-2xl bg-[#111318] border border-white/12 p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-[#F2EFE9]">Closed Beta Feedback</h3>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close feedback dialog"
                className="p-1.5 rounded-full text-[#969BA3] hover:text-white hover:bg-white/[0.06] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {refId ? (
              <div className="py-6 text-center space-y-3">
                <CheckCircle2 className="w-8 h-8 text-[#C5A46D] mx-auto" />
                <p className="text-sm text-[#F2EFE9] font-medium">Feedback received</p>
                <p className="text-xs text-[#969BA3]">Reference ID: <span className="font-mono text-[#EDEAE3]">{refId}</span></p>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="px-4 py-2 rounded-xl bg-[#F2EFE9] text-[#07080A] text-xs font-semibold cursor-pointer"
                >
                  Done
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-3">
                <div>
                  <label className="block text-[11px] uppercase tracking-wider text-[#969BA3] mb-1">
                    Category
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as (typeof CATEGORIES)[number]["id"])}
                    className="w-full rounded-xl bg-[#090B0E] border border-white/10 px-3 py-2 text-xs text-[#F2EFE9]"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] uppercase tracking-wider text-[#969BA3] mb-1">
                    Short Summary
                  </label>
                  <input
                    type="text"
                    required
                    minLength={4}
                    maxLength={160}
                    value={summary}
                    onChange={(e) => setSummary(e.target.value)}
                    placeholder="e.g. Intimate Drama showed unrelated title"
                    className="w-full rounded-xl bg-[#090B0E] border border-white/10 px-3 py-2 text-xs text-[#F2EFE9] placeholder:text-[#6B7280]"
                  />
                </div>

                <div>
                  <label className="block text-[11px] uppercase tracking-wider text-[#969BA3] mb-1">
                    Steps / Details (optional)
                  </label>
                  <textarea
                    rows={3}
                    maxLength={2000}
                    value={details}
                    onChange={(e) => setDetails(e.target.value)}
                    placeholder="What did you click, what happened, and what did you expect?"
                    className="w-full rounded-xl bg-[#090B0E] border border-white/10 px-3 py-2 text-xs text-[#F2EFE9] placeholder:text-[#6B7280]"
                  />
                </div>

                {error && <p className="text-xs text-[#E05260]">{error}</p>}

                <div className="flex justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setOpen(false)}
                    className="px-4 py-2 rounded-xl text-xs text-[#969BA3] hover:text-white cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="px-4 py-2 rounded-xl bg-[#F2EFE9] text-[#07080A] text-xs font-semibold cursor-pointer disabled:opacity-60"
                  >
                    {submitting ? "Sending..." : "Submit Feedback"}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </>
  );
}

"use client";

import { useState, useEffect, useRef } from "react";
import {
  Bold,
  Italic,
  Heading2,
  List,
  ListOrdered,
  Quote,
  Eye,
  Edit3,
  AlertTriangle,
  Send,
  Loader2,
  Trash2,
} from "lucide-react";
import InteractiveStarRating from "./InteractiveStarRating";

interface RichReviewEditorProps {
  mediaId: string;
  initialRating?: number;
  onSubmit: (payload: {
    title: string;
    text: string;
    rating: number;
    containsSpoilers: boolean;
  }) => Promise<void>;
  isSubmitting?: boolean;
}

/**
 * Safe, zero-HTML-injection markdown-lite renderer for CINNOIR reviews.
 */
export function SafeReviewMarkdown({ content }: { content: string }) {
  const lines = content.split("\n");

  const renderInline = (text: string) => {
    // Parse **bold** and *italic* safely into React nodes
    const parts = text.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g);
    return parts.map((part, idx) => {
      if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
        return (
          <strong key={idx} className="font-semibold text-[#EDEAE3]">
            {part.slice(2, -2)}
          </strong>
        );
      }
      if (part.startsWith("*") && part.endsWith("*") && part.length > 2) {
        return (
          <em key={idx} className="italic text-[#EDEAE3]/90">
            {part.slice(1, -1)}
          </em>
        );
      }
      return <span key={idx}>{part}</span>;
    });
  };

  return (
    <div className="space-y-2.5 text-sm text-[#EDEAE3]/85 leading-relaxed">
      {lines.map((line, i) => {
        const trimmed = line.trim();
        if (!trimmed) return <div key={i} className="h-1" />;

        if (trimmed.startsWith("### ")) {
          return (
            <h5 key={i} className="font-cinzel text-sm font-bold text-[#C5A46D] pt-1">
              {renderInline(trimmed.slice(4))}
            </h5>
          );
        }
        if (trimmed.startsWith("## ")) {
          return (
            <h4 key={i} className="font-cinzel text-base font-bold text-[#C5A46D] pt-1">
              {renderInline(trimmed.slice(3))}
            </h4>
          );
        }
        if (trimmed.startsWith("> ")) {
          return (
            <blockquote
              key={i}
              className="pl-3.5 border-l-2 border-[#C5A46D]/60 italic text-[#77777F] py-0.5"
            >
              {renderInline(trimmed.slice(2))}
            </blockquote>
          );
        }
        if (trimmed.startsWith("- ") || trimmed.startsWith("* ")) {
          return (
            <div key={i} className="flex items-start gap-2 pl-2">
              <span className="text-[#C5A46D] mt-1">•</span>
              <span>{renderInline(trimmed.slice(2))}</span>
            </div>
          );
        }
        const numMatch = trimmed.match(/^(\d+)\.\s+(.*)$/);
        if (numMatch) {
          return (
            <div key={i} className="flex items-start gap-2 pl-2">
              <span className="text-[#C5A46D] font-mono text-xs mt-0.5">{numMatch[1]}.</span>
              <span>{renderInline(numMatch[2])}</span>
            </div>
          );
        }

        return <p key={i}>{renderInline(line)}</p>;
      })}
    </div>
  );
}

export default function RichReviewEditor({
  mediaId,
  initialRating = 4,
  onSubmit,
  isSubmitting = false,
}: RichReviewEditorProps) {
  const draftKey = `cinnoir_review_draft_${mediaId}`;
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const [reviewTitle, setReviewTitle] = useState("");
  const [reviewText, setReviewText] = useState("");
  const [rating, setRating] = useState<number>(initialRating || 4);
  const [containsSpoilers, setContainsSpoilers] = useState(false);
  const [mode, setMode] = useState<"write" | "preview">("write");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Sync rating if updated externally
  useEffect(() => {
    if (initialRating <= 0) return;
    const idRaf = requestAnimationFrame(() => setRating(initialRating));
    return () => cancelAnimationFrame(idRaf);
  }, [initialRating]);

  // Restore saved draft safely
  useEffect(() => {
    const idRaf = requestAnimationFrame(() => {
      try {
        const saved = localStorage.getItem(draftKey);
        if (saved) {
          const parsed = JSON.parse(saved);
          if (parsed.title) setReviewTitle(parsed.title);
          if (parsed.text) setReviewText(parsed.text);
          if (typeof parsed.spoilers === "boolean") setContainsSpoilers(parsed.spoilers);
        }
      } catch {
        // Ignore storage errors
      }
    });
    return () => cancelAnimationFrame(idRaf);
  }, [draftKey]);

  // Autosave or clear draft
  useEffect(() => {
    try {
      if (!reviewTitle.trim() && !reviewText.trim()) {
        localStorage.removeItem(draftKey);
        return;
      }
      localStorage.setItem(
        draftKey,
        JSON.stringify({ title: reviewTitle, text: reviewText, spoilers: containsSpoilers })
      );
    } catch {
      // Ignore
    }
  }, [draftKey, reviewTitle, reviewText, containsSpoilers]);

  const applyFormat = (prefix: string, suffix = "", linePrefix = false) => {
    const el = textareaRef.current;
    if (!el) return;

    const start = el.selectionStart;
    const end = el.selectionEnd;
    const selected = reviewText.slice(start, end);

    let nextText = "";
    let cursorPos = start;

    if (linePrefix) {
      const before = reviewText.slice(0, start);
      const needsNewline = before.length > 0 && !before.endsWith("\n");
      const insertion = `${needsNewline ? "\n" : ""}${prefix}${selected || "Text"}`;
      nextText = before + insertion + reviewText.slice(end);
      cursorPos = before.length + insertion.length;
    } else {
      const wrapped = `${prefix}${selected || "text"}${suffix}`;
      nextText = reviewText.slice(0, start) + wrapped + reviewText.slice(end);
      cursorPos = start + wrapped.length;
    }

    setReviewText(nextText);
    setTimeout(() => {
      el.focus();
      el.setSelectionRange(cursorPos, cursorPos);
    }, 0);
  };

  const wordCount = reviewText.trim() ? reviewText.trim().split(/\s+/).length : 0;

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (reviewText.trim().length < 3) {
      setErrorMsg("Please write at least 3 characters for your critique.");
      return;
    }
    if (rating < 0.5) {
      setErrorMsg("Please select a star rating before publishing.");
      return;
    }

    try {
      await onSubmit({
        title: reviewTitle.trim(),
        text: reviewText.trim(),
        rating,
        containsSpoilers,
      });
      setReviewTitle("");
      setReviewText("");
      setContainsSpoilers(false);
      setMode("write");
      try {
        localStorage.removeItem(draftKey);
      } catch {
        // Ignore
      }
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to publish review.");
    }
  };

  const clearDraft = () => {
    setReviewTitle("");
    setReviewText("");
    setContainsSpoilers(false);
    try {
      localStorage.removeItem(draftKey);
    } catch {
      // Ignore
    }
  };

  return (
    <form
      onSubmit={handlePublish}
      className="p-5 sm:p-6 rounded-2xl bg-[#17171B] border border-white/10 space-y-5"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-white/5">
        <div>
          <h3 className="font-cinzel text-base sm:text-lg font-bold text-[#EDEAE3]">
            PUBLISH A CRITIQUE
          </h3>
          <p className="text-[11px] text-[#77777F]">
            Format your analysis with headings, quotes, and spoiler protection. Drafts autosave locally.
          </p>
        </div>

        <InteractiveStarRating
          value={rating}
          onChange={setRating}
          size="md"
          label="Critique Rating"
          disabled={isSubmitting}
        />
      </div>

      {/* Review Title */}
      <input
        type="text"
        value={reviewTitle}
        onChange={(e) => setReviewTitle(e.target.value)}
        placeholder="Headline for your review (optional)..."
        maxLength={120}
        className="w-full px-4 py-2.5 rounded-xl bg-[#09090B] border border-white/10 text-sm font-cinzel text-[#EDEAE3] placeholder-[#77777F] focus:outline-none focus:border-[#C5A46D]"
      />

      {/* Formatting Toolbar & Mode Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#09090B] border border-white/8">
        <div className="flex items-center gap-1 flex-wrap">
          <button
            type="button"
            onClick={() => applyFormat("**", "**")}
            title="Bold"
            className="p-2 rounded-lg text-[#77777F] hover:text-[#EDEAE3] hover:bg-white/5 cursor-pointer"
          >
            <Bold className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => applyFormat("*", "*")}
            title="Italic"
            className="p-2 rounded-lg text-[#77777F] hover:text-[#EDEAE3] hover:bg-white/5 cursor-pointer"
          >
            <Italic className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => applyFormat("## ", "", true)}
            title="Heading"
            className="p-2 rounded-lg text-[#77777F] hover:text-[#EDEAE3] hover:bg-white/5 cursor-pointer"
          >
            <Heading2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => applyFormat("> ", "", true)}
            title="Quote"
            className="p-2 rounded-lg text-[#77777F] hover:text-[#EDEAE3] hover:bg-white/5 cursor-pointer"
          >
            <Quote className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => applyFormat("- ", "", true)}
            title="Bulleted List"
            className="p-2 rounded-lg text-[#77777F] hover:text-[#EDEAE3] hover:bg-white/5 cursor-pointer"
          >
            <List className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => applyFormat("1. ", "", true)}
            title="Numbered List"
            className="p-2 rounded-lg text-[#77777F] hover:text-[#EDEAE3] hover:bg-white/5 cursor-pointer"
          >
            <ListOrdered className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="flex items-center gap-1 bg-[#17171B] p-1 rounded-lg border border-white/5">
          <button
            type="button"
            onClick={() => setMode("write")}
            className={`px-2.5 py-1 rounded-md text-[11px] font-medium flex items-center gap-1 cursor-pointer ${
              mode === "write" ? "bg-[#C5A46D] text-[#09090B]" : "text-[#77777F] hover:text-[#EDEAE3]"
            }`}
          >
            <Edit3 className="w-3 h-3" />
            <span>Write</span>
          </button>
          <button
            type="button"
            onClick={() => setMode("preview")}
            className={`px-2.5 py-1 rounded-md text-[11px] font-medium flex items-center gap-1 cursor-pointer ${
              mode === "preview" ? "bg-[#C5A46D] text-[#09090B]" : "text-[#77777F] hover:text-[#EDEAE3]"
            }`}
          >
            <Eye className="w-3 h-3" />
            <span>Preview</span>
          </button>
        </div>
      </div>

      {/* Writing / Preview Area */}
      {mode === "write" ? (
        <textarea
          ref={textareaRef}
          value={reviewText}
          onChange={(e) => setReviewText(e.target.value)}
          rows={6}
          maxLength={5000}
          placeholder="Write your cinema analysis... Use **bold**, *italic*, ## headings, > quotes, or - lists."
          className="w-full p-4 rounded-xl bg-[#09090B] border border-white/10 text-sm text-[#EDEAE3] placeholder-[#77777F] focus:outline-none focus:border-[#C5A46D] resize-y min-h-[150px] leading-relaxed"
        />
      ) : (
        <div className="p-4 rounded-xl bg-[#09090B] border border-white/10 min-h-[150px] space-y-3">
          {reviewTitle && (
            <h4 className="font-cinzel text-base font-bold text-[#EDEAE3] border-b border-white/5 pb-2">
              {reviewTitle}
            </h4>
          )}
          {reviewText.trim() ? (
            <SafeReviewMarkdown content={reviewText} />
          ) : (
            <p className="text-xs text-[#77777F] italic">Nothing written yet to preview.</p>
          )}
        </div>
      )}

      {errorMsg && (
        <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 text-xs">
          {errorMsg}
        </div>
      )}

      {/* Footer Options & Publish */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2">
        <div className="flex flex-wrap items-center gap-4">
          <label className="inline-flex items-center gap-2 text-xs text-[#EDEAE3] cursor-pointer select-none">
            <input
              type="checkbox"
              checked={containsSpoilers}
              onChange={(e) => setContainsSpoilers(e.target.checked)}
              className="w-4 h-4 accent-[#C5A46D] cursor-pointer"
            />
            <AlertTriangle className={`w-3.5 h-3.5 ${containsSpoilers ? "text-amber-400" : "text-[#77777F]"}`} />
            <span>Contains Major Spoilers</span>
          </label>

          <span className="text-[11px] font-mono text-[#77777F]">
            {wordCount} words • {reviewText.length}/5000 chars
          </span>

          {(reviewTitle || reviewText) && (
            <button
              type="button"
              onClick={clearDraft}
              className="text-[11px] text-[#77777F] hover:text-red-400 flex items-center gap-1 cursor-pointer"
            >
              <Trash2 className="w-3 h-3" />
              <span>Discard Draft</span>
            </button>
          )}
        </div>

        <button
          type="submit"
          disabled={isSubmitting || reviewText.trim().length < 3}
          className="px-6 py-2.5 rounded-xl bg-[#C5A46D] hover:bg-[#DFCA9F] text-[#09090B] font-semibold text-xs uppercase tracking-wider transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
        >
          {isSubmitting ? (
            <>
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              <span>Publishing...</span>
            </>
          ) : (
            <>
              <Send className="w-3.5 h-3.5" />
              <span>Publish Critique</span>
            </>
          )}
        </button>
      </div>
    </form>
  );
}

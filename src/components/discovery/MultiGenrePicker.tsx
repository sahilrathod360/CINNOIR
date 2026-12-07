"use client";

import { X, RotateCcw } from "lucide-react";
import { MOVIE_GENRES, TV_GENRES, GenreOption } from "@/services/mediaFilters";

const GENRE_COMBO_PRESETS: Array<{ label: string; ids: number[]; mediaType: "movie" | "tv" | "both" }> = [
  { label: "Thriller + Comedy + Romance", ids: [53, 35, 10749], mediaType: "movie" },
  { label: "Thriller + Action + Mystery", ids: [53, 28, 9648], mediaType: "movie" },
  { label: "Crime + Drama + Mystery", ids: [80, 18, 9648], mediaType: "both" },
  { label: "Horror + Thriller + Mystery", ids: [27, 53, 9648], mediaType: "movie" },
  { label: "Action + Crime + Thriller", ids: [28, 80, 53], mediaType: "movie" },
  { label: "Comedy + Romance + Drama", ids: [35, 10749, 18], mediaType: "both" },
];

interface MultiGenrePickerProps {
  mediaType: "movie" | "tv" | "all";
  selectedGenreIds: number[];
  onChange: (nextIds: number[]) => void;
  showPresets?: boolean;
  compact?: boolean;
}

export default function MultiGenrePicker({
  mediaType,
  selectedGenreIds,
  onChange,
  showPresets = true,
  compact = false,
}: MultiGenrePickerProps) {
  const availableGenres: GenreOption[] =
    mediaType === "tv"
      ? TV_GENRES
      : mediaType === "movie"
      ? MOVIE_GENRES
      : Array.from(new Map([...MOVIE_GENRES, ...TV_GENRES].map((g) => [g.id, g])).values());

  const toggleGenre = (id: number) => {
    if (selectedGenreIds.includes(id)) {
      onChange(selectedGenreIds.filter((g) => g !== id));
    } else {
      onChange([...selectedGenreIds, id]);
    }
  };

  const getGenreName = (id: number) =>
    availableGenres.find((g) => g.id === id)?.name ||
    MOVIE_GENRES.find((g) => g.id === id)?.name ||
    TV_GENRES.find((g) => g.id === id)?.name ||
    String(id);

  return (
    <div className="space-y-3">
      {/* Selected Active Chips + Clear */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-mono uppercase tracking-wider text-[#8E8E98] mr-1">
            Genres (AND match):
          </span>
          {selectedGenreIds.length === 0 ? (
            <span className="text-xs text-[#77777F]">All genres (select 1 or more to intersect)</span>
          ) : (
            selectedGenreIds.map((id) => (
              <button
                key={id}
                type="button"
                onClick={() => toggleGenre(id)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[var(--accent)] text-[var(--accent-fg)] text-xs font-semibold cursor-pointer hover:opacity-90 transition-opacity"
              >
                <span>{getGenreName(id)}</span>
                <X className="w-3 h-3" />
              </button>
            ))
          )}
        </div>

        {selectedGenreIds.length > 0 && (
          <button
            type="button"
            onClick={() => onChange([])}
            className="inline-flex items-center gap-1 text-xs text-[#8E8E98] hover:text-[#EDEAE3] cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" />
            <span>Clear genres</span>
          </button>
        )}
      </div>

      {/* Genre Toggle Pills */}
      <div className="flex flex-wrap gap-1.5">
        {availableGenres.map((g) => {
          const active = selectedGenreIds.includes(g.id);
          return (
            <button
              key={g.id}
              type="button"
              onClick={() => toggleGenre(g.id)}
              className={`px-2.5 py-1 rounded-md text-xs border transition-colors cursor-pointer ${
                active
                  ? "bg-[var(--accent)]/15 border-[var(--accent)] text-[var(--accent)] font-medium"
                  : "bg-[var(--bg-primary)]/70 border-white/10 text-[#A1A1AA] hover:text-[#EDEAE3] hover:border-white/25"
              }`}
            >
              {g.name}
            </button>
          );
        })}
      </div>

      {/* Quick Combination Presets */}
      {showPresets && !compact && (
        <div className="flex flex-wrap items-center gap-1.5 pt-1">
          <span className="text-[10px] font-mono uppercase tracking-wider text-[#77777F] mr-1">
            Combinations:
          </span>
          {GENRE_COMBO_PRESETS.filter(
            (p) => mediaType === "all" || p.mediaType === "both" || p.mediaType === mediaType
          ).map((preset) => {
            const isSelected =
              preset.ids.length === selectedGenreIds.length &&
              preset.ids.every((id) => selectedGenreIds.includes(id));
            return (
              <button
                key={preset.label}
                type="button"
                onClick={() => onChange(preset.ids)}
                className={`px-2.5 py-1 rounded-md text-[11px] border transition-colors cursor-pointer ${
                  isSelected
                    ? "bg-[var(--accent)]/15 border-[var(--accent)] text-[var(--accent)]"
                    : "bg-white/[0.03] border-white/8 text-[#8E8E98] hover:text-[#EDEAE3] hover:border-white/20"
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
